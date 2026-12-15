// The brain: Claude writes the briefing's words; code owns every number.
//
// Input: projects and candidate items already computed by flags.ts, plus
// ArguFight's own analyst report. Output (forced tool call, JSON schema):
// wording per item, the three to rank first, a short line per project, and
// up to four portfolio-wide recommendations. Anything that references an id
// that was not in the input is dropped, so the model cannot invent an alert.
import { contextFor } from '@/lib/hq/sources/config';
import type { ReaderExtras } from '@/lib/hq/sources/types';
import { callClaude, type Tool, type Msg, type Block } from './claude';
import type { HqItem, HqProject, RunKind } from './types';

const SYSTEM = `You write the morning briefing for Alain Beltran, solo founder of Donkey Ideas, a venture studio with about sixteen products. He is a 20-year finance executive and very technical. He reads this before work.

Voice: direct, plain, colloquial, honest. Short sentences. No emojis, no exclamation marks, no hype, no filler, no apologies. Never flatter.

Hard rules:
1. Use only numbers that appear in the input. Never compute new figures except simple differences between two input numbers. Never estimate.
2. You may not invent alerts. Write words only for the item ids you are given, and rank only from those ids.
3. A product with no data ("data": "no-login") is a blind spot, not a failure. Never call it failing, never suggest cutting it.
4. Products in the workshop are judged on build readiness and errors, never on users or revenue.
5. Never recommend killing, selling or shutting down a product. Recommend what to look at, fix or decide.
6. An action says exactly what to do and where. Effort is a plain time estimate ("20 minutes", "an evening").
7. Rank the three items that most deserve his attention today: things broken for real users first, then money, then growth. Good news is never ranked.
8. Recommendations are portfolio-level (where to spend time this week), at most four, each backed by input numbers. Skip one rather than pad.`;

const TOOL: Tool = {
  name: 'write_briefing',
  description: 'Return the wording and ranking for today\'s briefing.',
  input_schema: {
    type: 'object',
    properties: {
      ranked: { type: 'array', items: { type: 'string' }, maxItems: 3, description: 'Up to three item ids, most important first. Broken or warning items only.' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string', description: 'Under 70 characters, sentence case, no trailing period.' },
            body: { type: 'string', description: '1 to 3 sentences: what is happening and why it matters.' },
            action: { type: 'string', description: 'What to do. Empty for good news.' },
            effort: { type: 'string', description: 'Plain time estimate. Empty for good news.' },
          },
          required: ['id', 'title', 'body'],
        },
      },
      projects: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            key: { type: 'string' },
            line: { type: 'string', description: 'Under 55 characters. The one-line read for the table.' },
            take: { type: 'string', description: '1 or 2 sentences for the project page.' },
          },
          required: ['key', 'line', 'take'],
        },
      },
      recommendations: {
        type: 'array',
        maxItems: 4,
        items: { type: 'object', properties: { title: { type: 'string' }, body: { type: 'string' } }, required: ['title', 'body'] },
      },
      weekly: {
        type: 'object',
        description: 'Sunday only: the week in review, 4 to 8 sentences.',
        properties: { title: { type: 'string' }, body: { type: 'string' } },
      },
    },
    required: ['ranked', 'items', 'projects', 'recommendations'],
  },
};

const round = (n: number | null | undefined, d = 1) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

export function briefingInput(projects: HqProject[], items: HqItem[], self: ReaderExtras['selfReport'] | null, doneYesterday: string[], kind: RunKind) {
  return {
    date: new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    kind,
    projects: projects.map((p) => ({
      key: p.key,
      name: p.name,
      stage: p.stage,
      data: p.data,
      what: contextFor(p.key)?.thesis || p.what,
      unit: p.unit,
      new7: p.new7,
      prev7: p.prev7,
      changePct: round(p.delta, 0),
      activeYesterday: p.active,
      monthlyActive: p.mau,
      paying: p.paying,
      revenue30d: p.revenue30d,
      retention: p.retention ? { ...p.retention, value: round(p.retention.value * 100, 1), unit: '%' } : null,
      commits14d: p.commits14d,
      health: p.health.filter((h) => h.state !== 'ok').map((h) => `${h.label}: ${h.detail}`),
      facts: p.facts.filter(([k]) => !/Last played/.test(k)),
      last30: kind === 'weekly' ? p.series : undefined,
    })),
    items: items.map((i) => ({ id: i.id, project: i.project, tone: i.tone, draftTitle: i.title, draftBody: i.body, facts: i.facts, source: i.source })),
    argufightOwnAnalyst: self ? { writtenAt: self.at, health: self.health, headline: self.headline, concerns: self.concerns, positives: self.positives, recommendations: self.recommendations } : null,
    markedDoneYesterday: doneYesterday,
  };
}

export interface BrainOut {
  ranked: string[];
  items: Map<string, { title: string; body: string; action?: string; effort?: string }>;
  projects: Map<string, { line: string; take: string }>;
  recommendations: { title: string; body: string }[];
  weekly: { title: string; body: string } | null;
  model: string;
  tokensIn: number;
  tokensOut: number;
  cost: number;
}

export async function writeBriefing(opts: { userId: string; model: string; kind: RunKind; input: ReturnType<typeof briefingInput> }): Promise<BrainOut> {
  // Sonnet 5.5 and Opus 5.5 reject forced tool use (tool_choice "tool"/"any"),
  // so the tool is offered with tool_choice "auto" and the prompt asks for it.
  // If the model answers in text anyway, it is asked once more to use the tool.
  const base = {
    model: opts.model,
    userId: opts.userId,
    endpoint: opts.kind === 'weekly' ? 'hq-weekly' : 'hq-briefing',
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }] as Block[],
    tools: [TOOL],
    toolChoice: { type: 'auto' as const },
    maxTokens: opts.kind === 'weekly' ? 16000 : 12000, // room for the model's own thinking
  };
  const messages: Msg[] = [{
    role: 'user',
    content: `Today's data as JSON. Reply only by calling the write_briefing tool, once, with the whole briefing. Do not reply in plain text.${opts.kind === 'weekly' ? ' It is Sunday: also fill "weekly".' : ''}\n\n${JSON.stringify(opts.input)}`,
  }];
  let res = await callClaude({ ...base, messages });
  let spent = { cost: res.cost, usage: { ...res.usage } };
  let call = res.content.find((b) => b.type === 'tool_use') as { input: any } | undefined;
  if (!call) {
    messages.push({ role: 'assistant', content: res.content }, { role: 'user', content: 'Call the write_briefing tool now with the full briefing. No text.' });
    res = await callClaude({ ...base, messages });
    spent = {
      cost: spent.cost + res.cost,
      usage: {
        input_tokens: spent.usage.input_tokens + res.usage.input_tokens,
        output_tokens: spent.usage.output_tokens + res.usage.output_tokens,
        cache_creation_input_tokens: (spent.usage.cache_creation_input_tokens || 0) + (res.usage.cache_creation_input_tokens || 0),
        cache_read_input_tokens: (spent.usage.cache_read_input_tokens || 0) + (res.usage.cache_read_input_tokens || 0),
      },
    };
    call = res.content.find((b) => b.type === 'tool_use') as { input: any } | undefined;
  }
  if (!call) throw new Error('model returned no briefing');
  const out = call.input || {};
  const known = new Set(opts.input.items.map((i) => i.id));
  const rankable = new Set(opts.input.items.filter((i) => i.tone !== 'good').map((i) => i.id));
  const keys = new Set(opts.input.projects.map((p) => p.key));
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  const items = new Map<string, { title: string; body: string; action?: string; effort?: string }>();
  for (const it of Array.isArray(out.items) ? out.items : []) {
    if (!known.has(it?.id)) continue;
    const title = str(it.title, 90);
    const body = str(it.body, 600);
    if (!title || !body) continue;
    items.set(it.id, { title, body, action: str(it.action, 300) || undefined, effort: str(it.effort, 40) || undefined });
  }
  const projects = new Map<string, { line: string; take: string }>();
  for (const p of Array.isArray(out.projects) ? out.projects : []) {
    if (!keys.has(p?.key)) continue;
    const line = str(p.line, 80);
    if (line) projects.set(p.key, { line, take: str(p.take, 400) || line });
  }
  const ranked = (Array.isArray(out.ranked) ? out.ranked : []).filter((id: string) => rankable.has(id)).slice(0, 3);
  const recommendations = (Array.isArray(out.recommendations) ? out.recommendations : [])
    .map((r: any) => ({ title: str(r?.title, 100), body: str(r?.body, 700) }))
    .filter((r: { title: string; body: string }) => r.title && r.body)
    .slice(0, 4);
  const weekly = out.weekly && str(out.weekly.body, 2000) ? { title: str(out.weekly.title, 100) || 'The week', body: str(out.weekly.body, 2000) } : null;

  return {
    ranked, items, projects, recommendations, weekly,
    model: res.model,
    tokensIn: spent.usage.input_tokens + (spent.usage.cache_creation_input_tokens || 0) + (spent.usage.cache_read_input_tokens || 0),
    tokensOut: spent.usage.output_tokens,
    cost: spent.cost,
  };
}
