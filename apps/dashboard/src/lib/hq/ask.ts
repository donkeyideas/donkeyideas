// Ask the agent: Claude answers from today's report and, when it needs more,
// runs read-only SQL against a product database through its HQ_DB_ login.
// Guards: only products with a read-only Postgres login are queryable, one
// SELECT/WITH statement at a time, wrapped in a READ ONLY transaction with a
// 15 s timeout and a 200-row cap, at most 6 tool rounds per question.
import { productByKey, enabledProducts } from '@/lib/hq/sources/config';
import { PgTableReader } from '@/lib/hq/sources/readers/tableReader';
import { callClaude, HQ_MODEL, withinBudget, type Msg, type Tool, type Block } from './claude';
import type { HqReport } from './types';

const roUrl = (key: string) => {
  const cfg = productByKey(key);
  if (!cfg) return null;
  return process.env[`HQ_DB_${(cfg.credsKey || cfg.key).toUpperCase().replace(/[^A-Z0-9]/g, '_')}`] || null;
};

export function queryableProducts(): string[] {
  return enabledProducts().filter((p) => roUrl(p.key)).map((p) => p.key);
}

export function checkSql(sql: string): string | null {
  const s = sql.trim().replace(/;\s*$/, '');
  if (!/^(select|with)\b/i.test(s)) return 'Only SELECT or WITH queries are allowed.';
  if (s.includes(';')) return 'One statement at a time.';
  if (/\b(insert|update|delete|merge|alter|drop|create|truncate|grant|revoke|copy|call|do|vacuum|analyze|refresh|lock|set|reset|listen|notify|prepare|execute|pg_sleep|pg_read|lo_import|dblink)\b/i.test(s)) {
    return 'That query uses a keyword HQ does not allow.';
  }
  if (s.length > 4000) return 'Query too long.';
  return null;
}

const TOOLS: Tool[] = [
  {
    name: 'list_columns',
    description: 'List tables and columns in a product database (public schema).',
    input_schema: { type: 'object', properties: { project: { type: 'string' }, table_like: { type: 'string', description: 'Optional substring filter on table name.' } }, required: ['project'] },
  },
  {
    name: 'query',
    description: 'Run one read-only SELECT on a product database. Max 200 rows returned. Quote mixed-case identifiers ("createdAt").',
    input_schema: { type: 'object', properties: { project: { type: 'string' }, sql: { type: 'string' } }, required: ['project', 'sql'] },
  },
];

function compactReport(r: HqReport | null) {
  if (!r) return null;
  return {
    date: r.date,
    writtenAt: r.runAt,
    items: r.items.map((i) => ({ id: i.id, project: i.project, tone: i.tone, title: i.title, facts: i.facts })),
    projects: r.projects.map((p) => ({
      key: p.key, name: p.name, stage: p.stage, data: p.data, unit: p.unit, new7: p.new7, prev7: p.prev7,
      active: p.active, mau: p.mau, paying: p.paying, revenue30d: p.revenue30d,
      retention: p.retention, commits14d: p.commits14d, health: p.health.map((h) => `${h.label} ${h.state}: ${h.detail}`), facts: p.facts, more: (p.more || []).map((k) => `${k.label}: ${k.value}`), last30: p.series,
    })),
  };
}

export interface AskResult {
  answer: string;
  queries: { project: string; sql: string; rows: number; error?: string }[];
  cost: number;
  model: string;
}

export async function ask(opts: { userId: string; question: string; report: HqReport | null }): Promise<AskResult> {
  if (!(await withinBudget(0.2))) {
    return { answer: 'The monthly HQ budget is used up, so I cannot answer with the model until the cycle resets. The numbers on Today are still current.', queries: [], cost: 0, model: '' };
  }
  const model = HQ_MODEL();
  const can = queryableProducts();
  const system: Block[] = [
    {
      type: 'text',
      text: `You answer Alain's questions about his portfolio. Be direct and short: lead with the answer, then the numbers behind it. Plain sentences, no emojis, no headings. Use only numbers from the report below or from queries you run; say plainly when something cannot be known from the data. Queryable product databases: ${can.length ? can.join(', ') : 'none yet (logins not configured)'}. Product keys: ${enabledProducts().map((p) => `${p.key} = ${p.displayName}`).join(', ')}.\n\nToday's report:\n${JSON.stringify(compactReport(opts.report))}`,
      cache_control: { type: 'ephemeral' },
    },
  ];
  const messages: Msg[] = [{ role: 'user', content: opts.question.slice(0, 2000) }];
  const queries: AskResult['queries'] = [];
  let cost = 0;
  const readers = new Map<string, PgTableReader>();
  const reader = (key: string) => {
    const url = roUrl(key);
    if (!url) return null;
    if (!readers.has(key)) readers.set(key, new PgTableReader(url));
    return readers.get(key)!;
  };

  try {
    for (let round = 0; round < 7; round++) {
      const res = await callClaude({ model, userId: opts.userId, endpoint: 'hq-ask', system, messages, tools: can.length ? TOOLS : undefined, maxTokens: 1500 });
      cost += res.cost;
      const uses = res.content.filter((b) => b.type === 'tool_use') as Extract<Block, { type: 'tool_use' }>[];
      if (!uses.length || res.stop_reason !== 'tool_use' || round === 6) {
        const text = res.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n').trim();
        return { answer: text || 'No answer.', queries, cost, model };
      }
      messages.push({ role: 'assistant', content: res.content });
      const results: Block[] = [];
      for (const u of uses) {
        const project = String(u.input?.project || '');
        const db = reader(project);
        if (!db) {
          results.push({ type: 'tool_result', tool_use_id: u.id, content: `No read-only login for "${project}". Queryable: ${can.join(', ') || 'none'}.`, is_error: true });
          continue;
        }
        try {
          if (u.name === 'list_columns') {
            const like = String(u.input?.table_like || '');
            const rows = await db.sql!(
              `SELECT table_name, string_agg(column_name || ' ' || data_type, ', ' ORDER BY ordinal_position) AS columns
                 FROM information_schema.columns WHERE table_schema = 'public' AND table_name ILIKE $1
                GROUP BY table_name ORDER BY table_name LIMIT 80`,
              [`%${like}%`],
            );
            results.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(rows).slice(0, 12000) });
          } else if (u.name === 'query') {
            const sql = String(u.input?.sql || '');
            const bad = checkSql(sql);
            if (bad) {
              queries.push({ project, sql, rows: 0, error: bad });
              results.push({ type: 'tool_result', tool_use_id: u.id, content: bad, is_error: true });
              continue;
            }
            const rows = await db.sql!(`SELECT * FROM (${sql.trim().replace(/;\s*$/, '')}) AS hq_q LIMIT 200`);
            queries.push({ project, sql, rows: rows.length });
            results.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(rows, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)).slice(0, 12000) });
          } else {
            results.push({ type: 'tool_result', tool_use_id: u.id, content: 'Unknown tool.', is_error: true });
          }
        } catch (e: any) {
          const err = String(e?.message || e).slice(0, 300);
          if (u.name === 'query') queries.push({ project, sql: String(u.input?.sql || ''), rows: 0, error: err });
          results.push({ type: 'tool_result', tool_use_id: u.id, content: `Query failed: ${err}`, is_error: true });
        }
      }
      messages.push({ role: 'user', content: results });
    }
    return { answer: 'I ran out of steps before finishing. Try a narrower question.', queries, cost, model };
  } finally {
    for (const r of readers.values()) await r.close();
  }
}
