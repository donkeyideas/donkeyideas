// Minimal Claude API client for HQ: no SDK dependency, cost tracked per call.
//
// Spending is capped twice:
//   1. Here, in code: HQ_MONTHLY_BUDGET_USD (default $120) per billing cycle,
//      summed from the api_usage table. Over budget = no model calls; the
//      briefing still runs with code-written text.
//   2. In the Claude Console: a workspace spend limit (see the go-live checklist).
import { prisma } from '@donkey-ideas/database';

// List prices per million tokens, Dec 2026. Cache reads are ~5% of input.
const PRICES: { match: RegExp; input: number; output: number; cacheWrite: number; cacheRead: number }[] = [
  { match: /fable/i, input: 8, output: 40, cacheWrite: 10, cacheRead: 0.2 },
  { match: /opus/i, input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 },
  { match: /sonnet/i, input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  { match: /haiku/i, input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 },
];

export const HQ_MODEL = () => process.env.HQ_MODEL || 'claude-sonnet-5-5';
export const HQ_DEEP_MODEL = () => process.env.HQ_DEEP_MODEL || 'claude-opus-5-5';
export const HQ_BUDGET = () => Number(process.env.HQ_MONTHLY_BUDGET_USD || 120);
export const hasClaudeKey = () => !!process.env.ANTHROPIC_API_KEY;

export interface Usage { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number }

export function costOf(model: string, u: Usage): number {
  const p = PRICES.find((x) => x.match.test(model)) || PRICES[2];
  return (
    (u.input_tokens * p.input +
      u.output_tokens * p.output +
      (u.cache_creation_input_tokens || 0) * p.cacheWrite +
      (u.cache_read_input_tokens || 0) * p.cacheRead) /
    1_000_000
  );
}

/** Start of the current billing cycle. HQ_CYCLE_START_DAY = the day credits arrive. */
export function cycleStart(now = new Date()): Date {
  const day = Math.min(28, Math.max(1, Number(process.env.HQ_CYCLE_START_DAY || 1)));
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day));
  if (d > now) d.setUTCMonth(d.getUTCMonth() - 1);
  return d;
}

export async function spentThisCycle(): Promise<number> {
  const rows = await prisma.apiUsage.aggregate({
    where: { provider: 'anthropic', endpoint: { startsWith: 'hq-' }, createdAt: { gte: cycleStart() } },
    _sum: { cost: true },
  });
  return Number(rows._sum.cost || 0);
}

export async function withinBudget(expected = 1): Promise<boolean> {
  return (await spentThisCycle()) + expected <= HQ_BUDGET();
}

export type Block =
  | { type: 'text'; text: string; cache_control?: { type: 'ephemeral' } }
  | { type: 'tool_use'; id: string; name: string; input: any }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };

export interface Msg { role: 'user' | 'assistant'; content: string | Block[] }
export interface Tool { name: string; description: string; input_schema: Record<string, unknown> }

export interface CallResult { content: Block[]; usage: Usage; stop_reason: string; cost: number; model: string }

export async function callClaude(opts: {
  model: string;
  system: string | Block[];
  messages: Msg[];
  tools?: Tool[];
  toolChoice?: { type: 'auto' } | { type: 'tool'; name: string } | { type: 'any' };
  maxTokens?: number;
  userId: string;
  endpoint: string; // 'hq-briefing' | 'hq-ask' | 'hq-weekly'
}): Promise<CallResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('ANTHROPIC_API_KEY is not set');
  const body = JSON.stringify({
    model: opts.model,
    max_tokens: opts.maxTokens || 4000,
    system: opts.system,
    messages: opts.messages,
    ...(opts.tools ? { tools: opts.tools } : {}),
    ...(opts.toolChoice ? { tool_choice: opts.toolChoice } : {}),
  });
  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 150_000);
    let res: Response;
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: c.signal,
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body,
      });
    } catch (e: any) {
      lastErr = e?.name === 'AbortError' ? 'timed out' : String(e?.message || e);
      clearTimeout(t);
      continue;
    }
    clearTimeout(t);
    if (res.ok) {
      const j: any = await res.json();
      const usage: Usage = j.usage || { input_tokens: 0, output_tokens: 0 };
      const cost = costOf(opts.model, usage);
      await prisma.apiUsage
        .create({
          data: {
            userId: opts.userId,
            provider: 'anthropic',
            endpoint: opts.endpoint,
            model: opts.model,
            promptTokens: usage.input_tokens + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0),
            completionTokens: usage.output_tokens,
            totalTokens: usage.input_tokens + usage.output_tokens + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0),
            cost,
            statusCode: 200,
            metadata: { cacheWrite: usage.cache_creation_input_tokens || 0, cacheRead: usage.cache_read_input_tokens || 0 },
          },
        })
        .catch(() => {});
      return { content: j.content as Block[], usage, stop_reason: j.stop_reason, cost, model: opts.model };
    }
    lastErr = `HTTP ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`;
    if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) break; // not retryable
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1) ** 2));
  }
  await prisma.apiUsage
    .create({ data: { userId: opts.userId, provider: 'anthropic', endpoint: opts.endpoint, model: opts.model, cost: 0, statusCode: 500, error: lastErr.slice(0, 500) } })
    .catch(() => {});
  throw new Error(`Claude API: ${lastErr}`);
}
