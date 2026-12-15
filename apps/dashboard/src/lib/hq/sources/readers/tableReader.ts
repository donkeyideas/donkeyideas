// One table-reading interface, two backends.
//
// The June readers were written against Supabase's REST API with a
// service-role key (SupabaseReader). HQ now prefers a read-only Postgres login
// per product (see docs/hq/sql/readonly-role.sql). PgTableReader answers the
// exact same calls, including the PostgREST-style filter strings the readers
// already use ("created_at=gte.<iso>&deleted_at=is.null"), by translating
// them into parameterized SQL. Readers call tableReader(creds) and never care
// which backend they got.
//
// Every query runs inside a READ ONLY transaction with a statement timeout,
// so even a mis-scoped login cannot write through HQ.

import { Client } from 'pg';
import { SupabaseReader } from './supabaseRest';
import type { ProductCredentials } from './index';

export interface TableReader {
  count(table: string, query?: string): Promise<number>;
  distinctCount(table: string, column: string, query?: string, cap?: number): Promise<number>;
  sum(table: string, column: string, query?: string, cap?: number): Promise<number>;
  distinctValues(table: string, column: string, query?: string, cap?: number): Promise<Set<string>>;
  /** Rows per UTC day for the last `days` complete days, oldest first. */
  daily(table: string, tsColumn: string, days: number, query?: string): Promise<number[]>;
  /** Plain rows: `select` is a comma list of columns; query may hold order=col.asc|desc. */
  rows(table: string, select: string, query?: string, cap?: number): Promise<Record<string, unknown>[]>;
  /** Raw read-only SQL. Only the Postgres backend has it. */
  sql?(text: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
  close?(): Promise<void>;
}

/** Pull `order=col.dir` out of a filter string. */
export function splitOrder(query: string): { query: string; order: string | null } {
  const parts = (query || '').split('&').filter(Boolean);
  const o = parts.find((p) => p.startsWith('order='));
  const rest = parts.filter((p) => !p.startsWith('order=')).join('&');
  if (!o) return { query: rest, order: null };
  const [col, dir] = o.slice(6).split('.');
  return { query: rest, order: `${q(col)} ${dir === 'desc' ? 'DESC' : 'ASC'}` };
}

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const q = (ident: string): string => {
  if (!IDENT.test(ident)) throw new Error(`unsafe identifier: ${ident}`);
  return `"${ident}"`;
};

/** Translate a PostgREST filter string into a SQL WHERE clause + params. */
export function filterToSql(query: string, startIndex = 1): { where: string; params: unknown[] } {
  const parts = (query || '').split('&').map((s) => s.trim()).filter(Boolean);
  const clauses: string[] = [];
  const params: unknown[] = [];
  let i = startIndex;
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq < 1) throw new Error(`bad filter: ${part}`);
    const col = part.slice(0, eq);
    let expr = decodeURIComponent(part.slice(eq + 1));
    if (col === 'select' || col === 'limit' || col === 'order') continue;
    let negate = false;
    if (expr.startsWith('not.')) { negate = true; expr = expr.slice(4); }
    const dot = expr.indexOf('.');
    if (dot < 1) throw new Error(`bad filter op: ${part}`);
    const op = expr.slice(0, dot);
    const val = expr.slice(dot + 1);
    const c = q(col);
    let clause: string;
    switch (op) {
      case 'eq': clause = `${c} = $${i++}`; params.push(val); break;
      case 'neq': clause = `${c} <> $${i++}`; params.push(val); break;
      case 'gt': clause = `${c} > $${i++}`; params.push(val); break;
      case 'gte': clause = `${c} >= $${i++}`; params.push(val); break;
      case 'lt': clause = `${c} < $${i++}`; params.push(val); break;
      case 'lte': clause = `${c} <= $${i++}`; params.push(val); break;
      case 'is': {
        const v = val.toLowerCase();
        if (v === 'null') clause = `${c} IS NULL`;
        else if (v === 'true') clause = `${c} IS TRUE`;
        else if (v === 'false') clause = `${c} IS FALSE`;
        else throw new Error(`bad is. value: ${val}`);
        break;
      }
      case 'in': {
        const inner = val.replace(/^\(/, '').replace(/\)$/, '');
        const list = inner.split(',').map((s) => s.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean);
        if (!list.length) { clause = 'FALSE'; break; }
        clause = `${c}::text = ANY($${i++}::text[])`;
        params.push(list);
        break;
      }
      default:
        throw new Error(`unsupported filter op: ${op}`);
    }
    clauses.push(negate ? `NOT (${clause})` : clause);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

/** Read-only Postgres backend. One connection per reader run. */
export class PgTableReader implements TableReader {
  private client: Client | null = null;
  private ready: Promise<void> | null = null;
  constructor(private conn: string) {}

  private async open(): Promise<Client> {
    if (!this.client) {
      this.client = new Client({
        connectionString: this.conn,
        ssl: /localhost|127\.0\.0\.1/.test(this.conn) ? undefined : { rejectUnauthorized: false },
        // No statement_timeout startup parameter: transaction poolers
        // (pgbouncer, Supavisor on 6543) reject it. Set per transaction below.
        query_timeout: 20_000,
        connectionTimeoutMillis: 10_000,
      });
      this.ready = this.client.connect().then(() => undefined);
    }
    await this.ready;
    return this.client;
  }

  private queue: Promise<unknown> = Promise.resolve();

  /** Run one read-only statement. Statements on one connection run one at a
   *  time (readers fire several with Promise.all), each in its own READ ONLY
   *  transaction. Exposed for readers that need custom SQL. */
  sql(text: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
    const run = this.queue.then(() => this.runOne(text, params));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async runOne(text: string, params: unknown[]): Promise<Record<string, unknown>[]> {
    const c = await this.open();
    // Each statement in its own read-only transaction (works through Supabase's
    // transaction pooler, which resets session state between transactions).
    await c.query('BEGIN READ ONLY');
    try {
      await c.query("SET LOCAL statement_timeout = '15s'");
      const res = await c.query(text, params);
      await c.query('COMMIT');
      return res.rows as Record<string, unknown>[];
    } catch (e) {
      await c.query('ROLLBACK').catch(() => {});
      throw e;
    }
  }

  async count(table: string, query = ''): Promise<number> {
    const { where, params } = filterToSql(query);
    const rows = await this.sql(`SELECT count(*)::bigint AS n FROM ${q(table)} ${where}`, params);
    return Number(rows[0]?.n ?? 0);
  }

  async distinctCount(table: string, column: string, query = ''): Promise<number> {
    const { where, params } = filterToSql(query);
    const rows = await this.sql(`SELECT count(DISTINCT ${q(column)})::bigint AS n FROM ${q(table)} ${where}`, params);
    return Number(rows[0]?.n ?? 0);
  }

  async sum(table: string, column: string, query = ''): Promise<number> {
    const { where, params } = filterToSql(query);
    const rows = await this.sql(`SELECT coalesce(sum(${q(column)}), 0)::float8 AS n FROM ${q(table)} ${where}`, params);
    return Number(rows[0]?.n ?? 0);
  }

  async distinctValues(table: string, column: string, query = '', cap = 50_000): Promise<Set<string>> {
    const { where, params } = filterToSql(query);
    const rows = await this.sql(
      `SELECT DISTINCT ${q(column)}::text AS v FROM ${q(table)} ${where} ${where ? 'AND' : 'WHERE'} ${q(column)} IS NOT NULL LIMIT ${Math.max(1, Math.floor(cap))}`,
      params,
    );
    return new Set(rows.map((r) => String(r.v)));
  }

  async daily(table: string, tsColumn: string, days: number, query = ''): Promise<number[]> {
    const { where, params } = filterToSql(query, 2);
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - days);
    const end = new Date();
    end.setUTCHours(0, 0, 0, 0);
    const window = `${q(tsColumn)} >= $1::timestamptz AND ${q(tsColumn)} < '${end.toISOString()}'::timestamptz`;
    const rows = await this.sql(
      `SELECT to_char(date_trunc('day', ${q(tsColumn)} AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS d, count(*)::bigint AS n
         FROM ${q(table)} ${where ? `${where} AND ${window}` : `WHERE ${window}`}
        GROUP BY 1`,
      [start.toISOString(), ...params],
    );
    return bucketDays(rows.map((r) => [String(r.d), Number(r.n)]), start, days);
  }

  async rows(table: string, select: string, query = '', cap = 50_000): Promise<Record<string, unknown>[]> {
    const split = splitOrder(query);
    const { where, params } = filterToSql(split.query);
    const cols = select === '*' ? '*' : select.split(',').map((s) => q(s.trim())).join(', ');
    return this.sql(
      `SELECT ${cols} FROM ${q(table)} ${where} ${split.order ? `ORDER BY ${split.order}` : ''} LIMIT ${Math.max(1, Math.floor(cap))}`,
      params,
    );
  }

  async close(): Promise<void> {
    const c = this.client;
    this.client = null;
    if (c) await c.end().catch(() => {});
  }
}

/** Lay [day, count] pairs onto a fixed, zero-filled window of `days` days. */
export function bucketDays(pairs: [string, number][], start: Date, days: number): number[] {
  const out = new Array(days).fill(0);
  const m = new Map(pairs);
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    out[i] = m.get(d) ?? 0;
  }
  return out;
}

/** Pick the backend for a product's credentials. */
export function tableReader(creds: ProductCredentials): TableReader {
  if (creds.type === 'postgres' && creds.connectionString) return new PgTableReader(creds.connectionString);
  if (creds.type === 'supabase' && creds.url && creds.key) return new SupabaseReader(creds.url, creds.key);
  throw new Error('no usable credentials');
}

/** Close a reader if it holds a connection. Safe to call on any backend. */
export async function closeReader(r: TableReader): Promise<void> {
  if (r.close) await r.close();
}
