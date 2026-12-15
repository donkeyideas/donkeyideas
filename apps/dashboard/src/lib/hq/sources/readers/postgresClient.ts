// Postgres reader for products that expose only a connection string (no Supabase
// API key). Every query runs in its own READ ONLY transaction with a 15 s
// timeout (PgTableReader), so even a full-access connection string cannot
// write through HQ. Works through transaction poolers.
import { PgTableReader } from './tableReader';

export async function pgRead<T>(
  conn: string,
  fn: (q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>) => Promise<T>,
): Promise<T> {
  const db = new PgTableReader(conn);
  try {
    return await fn((sql, params = []) => db.sql(sql, params));
  } finally {
    await db.close().catch(() => {});
  }
}

export function isoDaysAgo(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}
