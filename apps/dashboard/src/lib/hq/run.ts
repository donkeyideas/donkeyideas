// HQ run: collect -> watchdog -> flags -> brain -> save -> email.
// One row per owner per New York day in portfolio_briefings; later runs the
// same day (refreshes, manual runs) update it. The old Portfolio Agent page
// keeps working: the June fields are still filled from the same metrics.
import { prisma } from '@donkey-ideas/database';
import { collectMetrics } from '@/lib/portfolio/collect';
import { scoreProject, detectQuietlyBroken, countZones, rankProjects } from '@/lib/portfolio/score';
import { watchAll } from './watchdog';
import { build, missingLogins } from './flags';
import { briefingInput, writeBriefing } from './brain';
import { hasClaudeKey, withinBudget, HQ_MODEL, HQ_DEEP_MODEL } from './claude';
import { getStates, nyDate } from './state';
import { sendHqEmail } from './email';
import type { HqReport, HqItem, RunKind, HqRunStep, HqFeedEvent } from './types';

const HEAD = ['Nothing needs', 'One thing needs', 'Two things need', 'Three things need'];

export function headlineFor(count: number) {
  return { count, line1: `${HEAD[Math.min(3, count)]} you today.`, line2: count ? 'Everything else can wait.' : 'Go build.' };
}

export async function latestReport(userId: string): Promise<{ report: HqReport; id: string } | null> {
  const rows = await prisma.portfolioBriefing.findMany({ where: { userId }, orderBy: { runAt: 'desc' }, take: 7 }).catch(() => []);
  const row = rows.find((r) => r.report);
  if (!row) return null;
  return { report: row.report as unknown as HqReport, id: row.id };
}

export async function runHq(opts: { userId: string; ownerEmail: string; kind: RunKind; email?: boolean }): Promise<HqReport> {
  const t0 = Date.now();
  const steps: HqRunStep[] = [];
  const notes: string[] = [];
  const step = async <T>(name: string, fn: () => Promise<T>, detail: (r: T) => string): Promise<T> => {
    const s = Date.now();
    const r = await fn();
    steps.push({ name, ms: Date.now() - s, detail: detail(r) });
    return r;
  };

  // 1+2. Collect product data and run the watchdog side by side.
  const [collected, watch] = await Promise.all([
    step('Collect', () => collectMetrics(opts.userId), (r) => `${r.metrics.length} projects, ${r.beaconsReachable} of ${r.beaconsTotal} databases answered`),
    step('Watch', () => watchAll(), (r) => `${r.size} projects checked`),
  ]);

  // 3. Flags: deterministic items and project rows.
  const built = await step('Compare', async () => build(collected.metrics, watch), (r) => `${r.items.filter((i) => i.tone !== 'good').length} exceptions, ${r.items.filter((i) => i.tone === 'good').length} good`);
  const { projects } = built;
  let items: HqItem[] = built.items;

  // Done items that are still being raised come back, flagged.
  const states = await getStates(opts.userId);
  const today = nyDate();
  for (const it of items) {
    const s = states.find((x) => x.itemKey === it.id);
    if (s?.state === 'done' && nyDate(new Date(s.updatedAt)) !== today) it.reopened = true;
  }
  const doneYesterday = states.filter((s) => s.state === 'done').map((s) => s.itemKey);

  // 4. Brain. Refreshes only call the model when the exceptions changed.
  const prev = await latestReport(opts.userId);
  const exceptionIds = items.filter((i) => i.tone !== 'good').map((i) => i.id).sort().join('|');
  const prevIds = prev?.report.items.filter((i) => i.tone !== 'good').map((i) => i.id).sort().join('|');
  const model = opts.kind === 'weekly' ? HQ_DEEP_MODEL() : HQ_MODEL();
  let ai: HqReport['run']['ai'] = 'used';
  let tokensIn = 0, tokensOut = 0, cost = 0;
  let recommendations: HqReport['recommendations'] = [];
  let weekly: HqReport['weekly'] = null;
  let ranked: string[] = [];
  const self = collected.metrics.find((m) => m.extras?.selfReport)?.extras?.selfReport ?? null;

  if (!hasClaudeKey()) ai = 'skipped-no-key';
  else if (opts.kind === 'refresh' && prev && prevIds === exceptionIds) ai = 'skipped-no-change';
  else if (!(await withinBudget(opts.kind === 'weekly' ? 3 : 1))) ai = 'skipped-budget';

  if (ai === 'used') {
    try {
      const out = await step('Write', () => writeBriefing({ userId: opts.userId, model, kind: opts.kind, input: briefingInput(projects, items, self, doneYesterday, opts.kind) }), (r) => `${r.items.size} items worded, ${r.ranked.length} ranked, $${r.cost.toFixed(3)}`);
      for (const it of items) {
        const w = out.items.get(it.id);
        if (w) Object.assign(it, { title: w.title, body: w.body, action: w.action ?? it.action, effort: w.effort ?? it.effort });
      }
      for (const p of projects) {
        const w = out.projects.get(p.key);
        if (w) { p.line = w.line; p.take = w.take; }
      }
      ranked = out.ranked;
      recommendations = out.recommendations;
      weekly = out.weekly;
      tokensIn = out.tokensIn; tokensOut = out.tokensOut; cost = out.cost;
    } catch (e: any) {
      ai = 'failed';
      notes.push(`Claude call failed: ${String(e?.message || e).slice(0, 200)}. Code-written text used.`);
    }
  }
  if (ai === 'skipped-no-change' && prev) {
    // Same exceptions as earlier today: keep the earlier wording, update numbers.
    for (const it of items) {
      const old = prev.report.items.find((o) => o.id === it.id);
      if (old) Object.assign(it, { title: old.title, body: old.body, action: old.action, effort: old.effort });
    }
    for (const p of projects) {
      const old = prev.report.projects.find((o) => o.key === p.key);
      if (old) { p.line = old.line; p.take = old.take; }
    }
    ranked = prev.report.items.filter((i) => i.rank).sort((a, b) => a.rank! - b.rank!).map((i) => i.id).filter((id) => items.some((i) => i.id === id));
    recommendations = prev.report.recommendations;
    weekly = prev.report.weekly ?? null;
  }
  if (ai === 'skipped-no-key') notes.push('ANTHROPIC_API_KEY not set: code-written text used.');
  if (ai === 'skipped-budget') notes.push('Monthly HQ budget reached: code-written text used until the cycle resets.');

  // Fallback ranking: worst first.
  if (!ranked.length) ranked = items.filter((i) => i.tone !== 'good').sort((a, b) => b.severity - a.severity).slice(0, 3).map((i) => i.id);
  ranked.forEach((id, n) => { const it = items.find((i) => i.id === id); if (it) it.rank = n + 1; });
  items = items.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || b.severity - a.severity);

  // 5. Feed: what happened, newest first.
  const feed: HqFeedEvent[] = [];
  for (const p of projects) {
    for (const h of p.health) {
      if (h.key === 'deploy' && h.since) feed.push({ project: p.key, at: h.since, kind: 'deploy', tone: h.state === 'bad' ? 'bad' : 'neutral', text: `Deploy ${h.state === 'bad' ? 'failed' : 'passed'}.` });
      else if ((h.state === 'bad' || h.state === 'warn') && h.since) feed.push({ project: p.key, at: h.since, kind: 'failure', tone: h.state === 'bad' ? 'bad' : 'warn', text: `${h.label}: ${h.detail}.` });
    }
    if (p.lastCommit) feed.push({ project: p.key, at: p.lastCommit, kind: 'build', tone: 'neutral', text: `Last commit${p.commits14d ? `, ${p.commits14d} in 14 days` : ''}.` });
  }
  for (const m of collected.metrics) for (const e of m.extras?.events || []) feed.push({ ...e, project: m.projectKey });
  feed.sort((a, b) => (a.at < b.at ? 1 : -1));

  const rankedOpen = items.filter((i) => i.rank).length;
  const sitesChecked = [...watch.values()].filter((w) => w.siteChecked).length;
  const report: HqReport = {
    version: 1,
    date: today,
    runAt: new Date().toISOString(),
    kind: opts.kind,
    headline: headlineFor(rankedOpen),
    items,
    recommendations,
    weekly,
    projects,
    totals: {
      new7: projects.reduce((s, p) => s + (p.new7 || 0), 0),
      prev7: projects.reduce((s, p) => s + (p.prev7 || 0), 0),
      active: projects.reduce((s, p) => s + (p.active || 0), 0),
      revenue30d: Math.round(projects.reduce((s, p) => s + (p.revenue30d || 0), 0) * 100) / 100,
      sitesUp: [...watch.values()].filter((w) => w.siteChecked && w.siteUp).length,
      sitesChecked,
    },
    feed: feed.slice(0, 40),
    coverage: {
      projects: projects.length,
      withData: projects.filter((p) => p.data === 'live').length,
      sources: projects.reduce((s, p) => s + (p.data === 'live' ? 1 : 0) + p.health.filter((h) => h.state !== 'unknown').length, 0),
      missing: missingLogins(projects),
    },
    run: { model: ai === 'used' ? model : null, ai, tokensIn, tokensOut, cost, durationMs: Date.now() - t0, steps, notes },
  };

  // 6. Deliver, then save (and keep the June fields filled for the old page).
  if (opts.email) {
    const s0 = Date.now();
    const sent = await sendHqEmail(report, opts.ownerEmail).catch(() => false);
    steps.push({ name: 'Deliver', ms: Date.now() - s0, detail: sent ? 'Email sent' : 'Email not sent (SendGrid not configured)' });
  }
  report.run.durationMs = Date.now() - t0;
  const scored = rankProjects(collected.metrics.map(scoreProject));
  const dateOnly = new Date(`${today}T00:00:00Z`);
  const data = {
    runAt: new Date(),
    products: scored as any,
    headline: `${report.headline.line1} ${report.headline.line2}`,
    narrative: recommendations.map((r) => `${r.title}. ${r.body}`).join('\n\n') || items.slice(0, 3).map((i) => i.title).join('. '),
    quietlyBroken: detectQuietlyBroken(scored) as any,
    zoneCounts: countZones(scored) as any,
    beaconsReachable: collected.beaconsReachable,
    beaconsTotal: collected.beaconsTotal,
    tokensUsed: tokensIn + tokensOut,
    cost,
    model: report.run.model || 'none',
    trigger: opts.kind,
    report: report as any,
  };
  await prisma.portfolioBriefing.upsert({
    where: { userId_date: { userId: opts.userId, date: dateOnly } },
    create: { userId: opts.userId, date: dateOnly, ...data },
    update: data,
  });

  return report;
}
