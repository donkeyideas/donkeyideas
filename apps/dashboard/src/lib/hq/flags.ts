// Flags: turn numbers and health checks into HQ items and project rows.
// Everything here is deterministic. The model (brain.ts) may rewrite the
// wording of an item and choose which three to rank first; it may not add
// items, change numbers, or drop anything.
import type { ProjectMetrics, HealthCheck, UniversalMetrics } from '@/lib/hq/sources/types';
import { productByKey, siteFor, type ProductConfig } from '@/lib/hq/sources/config';
import { credsEnvName } from '@/lib/hq/sources/readers';
import type { Watch } from './watchdog';
import type { HqItem, HqKpi, HqProject, ProjectGroup, ProjectStatus } from './types';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const pctTxt = (v: number) => `${(v * 100).toFixed(v < 0.01 ? 1 : 0)}%`;
const fmt = (n: number) => n.toLocaleString('en-US');

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const share = (v: number) => `${(v * 100).toFixed(Math.abs(v) < 0.1 && v !== 0 ? 1 : 0)}%`;
const dollars = (v: number) => (Math.abs(v) >= 100 ? `$${Math.round(v).toLocaleString('en-US')}` : `$${v.toFixed(2)}`);

const FIRST_STEP: Record<string, string> = {
  first_debate: 'Started a first debate',
  connect_platform_account: 'Connected a social account',
  first_keyword_tracked: 'Tracked a first keyword',
  first_project: 'Created a first project',
  first_prediction: 'Made a first prediction',
  first_post: 'Wrote a first post',
};
function firstStepLabel(step: string | null | undefined): string {
  const last = (step || '').split(/→|->/).pop()?.trim() || '';
  return FIRST_STEP[last] || (last ? `Reached ${last.replace(/_/g, ' ')}` : 'Reached the first key step');
}

/** Archetype numbers the readers measure, in the order they are worth showing. */
const SIGNALS: [key: string, label: string, kind: 'count' | 'share' | 'money' | 'one' | 'days' | 'pctnum'][] = [
  ['sessionsPerUser', 'Sessions per weekly user', 'one'],
  ['trialToPaidRate', 'Trial to paid', 'share'],
  ['netChurnRate', 'Cancelled, 28 days', 'share'],
  ['referrals28d', 'Referrals, 28 days', 'count'],
  ['inviteRate', 'Signups who invited someone', 'share'],
  ['appStoreRating', 'Store rating', 'one'],
  ['organicTraffic28d', 'Search visits, 28 days', 'count'],
  ['avgKeywordRank', 'Average keyword rank', 'one'],
  ['waitlistSize', 'Waitlist', 'count'],
  ['waitlist', 'Waitlist', 'count'],
  ['waitlistGrowthPct7d', 'Waitlist growth, 7 days', 'pctnum'],
  ['landingConversionRate', 'Landing page conversion', 'share'],
  ['pipelineValue', 'Pipeline', 'money'],
  ['avgDealValue', 'Average deal', 'money'],
  ['salesCycleDays', 'Sales cycle', 'days'],
  ['demosBooked28d', 'Demos booked, 28 days', 'count'],
  ['applicationsBooked28d', 'Applications, 28 days', 'count'],
  ['activations28d', 'Activations, 28 days', 'count'],
  ['designPartnerConversations', 'Design-partner talks', 'count'],
  ['bookings28d', 'Bookings, 28 days', 'count'],
  ['avgBookingValue', 'Average booking', 'money'],
  ['repeatBookingRate', 'Repeat bookings', 'share'],
  ['ticketsLogged7d', 'Tickets logged, 7 days', 'count'],
];

/** Numbers a reader measured that the project page's top tiles don't already show. */
export function moreKpis(u: Partial<UniversalMetrics>, a: Record<string, unknown>, unit: string, retentionShown: 'd30' | 'proxy' | null): HqKpi[] {
  const out: HqKpi[] = [];
  const seen = new Set<string>();
  const add = (k: HqKpi) => { if (!seen.has(k.label)) { seen.add(k.label); out.push(k); } };
  if (isNum(u.criticalConversion)) add({ label: firstStepLabel(u.criticalStep), value: share(u.criticalConversion), sub: isNum(u.funnelSampleSize) ? `Of ${fmt(u.funnelSampleSize)} signups in 28 days` : 'Of signups in 28 days' });
  if (isNum(u.signups28d)) add({ label: `${unit}, 28 days`, value: fmt(u.signups28d), sub: `About ${fmt(Math.round((u.signups28d / 28) * 10) / 10)} a day` });
  if (isNum(u.wau)) add({ label: 'Active this week', value: fmt(u.wau), sub: isNum(u.mau) && u.mau > 0 ? `${share(u.wau / u.mau)} of the 28-day users` : undefined });
  if (isNum(u.stickiness)) add({ label: 'Stickiness', value: share(u.stickiness), sub: 'Active yesterday against 28 days' });
  if (isNum(u.retentionD1)) add({ label: 'Back the next day', value: share(u.retentionD1) });
  if (isNum(u.retentionD7)) add({ label: 'Back after 7 days', value: share(u.retentionD7) });
  if (retentionShown === 'd30' && isNum(u.retentionProxy)) add({ label: '28-day signups active this week', value: share(u.retentionProxy) });
  if (isNum(u.mrr)) add({ label: 'Monthly recurring', value: dollars(u.mrr), sub: isNum(u.payingUsers) ? `${fmt(u.payingUsers)} paying` : undefined });
  if (isNum(u.arpu)) add({ label: 'Revenue per active user', value: dollars(u.arpu), sub: '28 days' });
  if (isNum(u.revenueTrendPct)) add({ label: 'Revenue trend', value: `${u.revenueTrendPct > 0 ? '+' : ''}${Math.round(u.revenueTrendPct)}%`, sub: 'Against the 28 days before', tone: u.revenueTrendPct < 0 ? 'down' : u.revenueTrendPct > 0 ? 'up' : undefined });
  if (isNum(u.installs28d) && u.installs28d !== u.signups28d) add({ label: 'Installs, 28 days', value: fmt(u.installs28d) });
  if (isNum(u.organicShare)) add({ label: 'Organic share', value: share(u.organicShare), sub: 'Of visits' });
  if (isNum(u.paidShare)) add({ label: 'Paid share', value: share(u.paidShare), sub: 'Of visits' });
  if (isNum(u.funnelErrorRate)) add({ label: 'Errors in the signup flow', value: share(u.funnelErrorRate), tone: u.funnelErrorRate > 0.05 ? 'down' : undefined });
  for (const [key, label, kind] of SIGNALS) {
    const v = a[key];
    if (!isNum(v)) continue;
    const value = kind === 'count' ? fmt(Math.round(v)) : kind === 'share' ? share(v) : kind === 'money' ? dollars(v) : kind === 'days' ? `${Math.round(v)} days` : kind === 'pctnum' ? `${v > 0 ? '+' : ''}${Math.round(v)}%` : v.toFixed(1);
    add({ label, value });
  }
  if (typeof a.targetLaunchDate === 'string' && a.targetLaunchDate) add({ label: 'Target launch', value: a.targetLaunchDate.slice(0, 10) });
  return out;
}

/** Week-over-week change, only when there is enough to mean something. */
export function weekDelta(series: number[] | null): { new7: number | null; prev7: number | null; delta: number | null } {
  if (!series || series.length < 14) return { new7: null, prev7: null, delta: null };
  const new7 = sum(series.slice(-7));
  const prev7 = sum(series.slice(-14, -7));
  const delta = Math.max(new7, prev7) >= 10 && prev7 > 0 ? ((new7 - prev7) / prev7) * 100 : null;
  return { new7, prev7, delta };
}

function dataState(m: ProjectMetrics): HqProject['data'] {
  if (m.source === 'reader' || m.source === 'merged') return m.status === 'error' ? 'error' : 'live';
  if (m.notes.some((n) => /No database login configured/.test(n))) return 'no-login';
  if (m.notes.some((n) => /reader failed/i.test(n))) return 'error';
  // Products with no reader at all (none today) would fall back to GA4.
  return m.source === 'unreachable' ? 'error' : 'no-login';
}

const CONN_ERR = /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|timeout|Tenant or user not found|password authentication failed|terminating connection|Connection terminated|getaddrinfo|self-signed|no pg_hba/i;

/** Health checks for one product: the reader's, the watchdog's, and the database's. */
export function healthFor(m: ProjectMetrics, w: Watch | undefined): HealthCheck[] {
  const out: HealthCheck[] = [...(w?.health || [])];
  const fromReader = m.extras?.health || [];
  for (const h of fromReader) if (!out.some((o) => o.key === h.key)) out.push(h);
  const connNote = m.notes.find((n) => CONN_ERR.test(n));
  if (connNote && !out.some((o) => o.key === 'database')) {
    out.push({ key: 'database', label: 'Database', state: 'bad', detail: /Tenant or user not found|ENOTFOUND|getaddrinfo/i.test(connNote) ? 'Not reachable; it may be paused or deleted' : 'HQ could not connect' });
  } else if (m.source === 'reader' || m.source === 'merged') {
    if (!out.some((o) => o.key === 'database')) out.push({ key: 'database', label: 'Database', state: m.status === 'error' ? 'warn' : 'ok', detail: m.status === 'error' ? 'Answered, but several reads failed' : 'Answered' });
  }
  return out;
}

export interface Built {
  projects: HqProject[];
  items: HqItem[];
}

export function build(metrics: ProjectMetrics[], watch: Map<string, Watch>): Built {
  const items: HqItem[] = [];
  const projects: HqProject[] = [];
  const noGit: string[] = [];

  for (const m of metrics) {
    const cfg = productByKey(m.projectKey);
    if (!cfg) continue;
    const w = watch.get(m.projectKey);
    const x = m.extras || {};
    const series = x.daily?.values ?? null;
    const wd = weekDelta(series);
    const u = m.universal;
    const new7 = wd.new7 ?? u.signups7d ?? null;
    const health = healthFor(m, w);
    if (health.some((h) => h.key === 'git')) noGit.push(cfg.displayName);
    const active = x.activeYesterday ?? u.dau ?? null;
    const revenue30d = x.revenue30d ?? null;
    const stage = cfg.stage || 'released';
    const data = dataState(m);

    // ---- items from health checks ----
    for (const h of health) {
      if (h.state !== 'bad' && h.state !== 'warn') continue;
      if (h.key === 'git') continue; // rolled into one portfolio item below
      const tone = h.state === 'bad' ? 'broken' : 'warning';
      const base = h.key === 'site' ? 100 : h.key === 'database' ? 95 : h.key === 'grader' ? 90 : h.key === 'deploy' ? 85 : h.key === 'cron' ? 80 : h.key === 'probes' ? 80 : h.key === 'domain' ? 70 : 60;
      items.push({
        id: `${cfg.key}:${h.key}`,
        project: cfg.key,
        tone,
        title: `${h.label}: ${h.detail}`,
        body: '',
        facts: h.value != null ? [[h.label, String(h.value)]] : [],
        severity: base - (tone === 'warning' ? 40 : 0) + (stage === 'released' ? 5 : 0),
        source: h.key === 'site' || h.key === 'domain' ? 'Watchdog' : h.key === 'deploy' ? 'GitHub deployments' : `${cfg.displayName} database`,
        link: h.key === 'site' ? siteFor(cfg) || undefined : cfg.admin?.[0]?.url,
      });
    }

    // ---- items from numbers (released products with live data only) ----
    if (data === 'live' && stage !== 'workshop') {
      if (wd.delta != null && wd.delta <= -30) {
        items.push({
          id: `${cfg.key}:signups-down`, project: cfg.key, tone: 'warning',
          title: `${cfg.unit || 'Signups'} down ${Math.round(-wd.delta)}% on the week`,
          body: '', facts: [[`${cfg.unit || 'Signups'}, 7 days`, fmt(wd.new7!)], ['Week before', fmt(wd.prev7!)]],
          severity: 45, source: `${cfg.displayName} database`,
        });
      }
      if (wd.delta != null && wd.delta >= 30) {
        items.push({
          id: `${cfg.key}:signups-up`, project: cfg.key, tone: 'good',
          title: `${cfg.unit || 'Signups'} up ${Math.round(wd.delta)}% on the week`,
          body: '', facts: [[`${cfg.unit || 'Signups'}, 7 days`, fmt(wd.new7!)], ['Week before', fmt(wd.prev7!)]],
          severity: 10, source: `${cfg.displayName} database`,
        });
      }
      if (series && series.length >= 30) {
        const last = series[series.length - 1];
        const prevMax = Math.max(...series.slice(0, -1));
        if (last >= 5 && last > prevMax) {
          items.push({
            id: `${cfg.key}:record-day`, project: cfg.key, tone: 'good',
            title: `Best day in 30: ${fmt(last)} ${(cfg.unit || 'signups').toLowerCase()} yesterday`,
            body: '', facts: [['Yesterday', fmt(last)], ['Previous best', fmt(prevMax)]], severity: 9,
          });
        }
      }
      const target = cfg.targets?.retention30;
      const ret = u.retentionD30 ?? null;
      if (target != null && ret != null && ret < target) {
        items.push({
          id: `${cfg.key}:retention`, project: cfg.key, tone: 'warning',
          title: `30-day retention is ${pctTxt(ret)} against a ${pctTxt(target)} target`,
          body: '', facts: [['Back after 30 days', pctTxt(ret)], ['Target', pctTxt(target)]].concat(
            u.criticalConversion != null ? [['Signup to first core action', pctTxt(u.criticalConversion)]] : [],
          ) as [string, string][],
          severity: 55, source: `${cfg.displayName} weekly KPI snapshots`, link: cfg.admin?.find((a) => /first session|kpi/i.test(a.label))?.url,
        });
      }
      if (cfg.archetype === 'b2b-saas' && (u.signups28d ?? 0) >= 30 && u.payingUsers === 0) {
        items.push({
          id: `${cfg.key}:no-payers`, project: cfg.key, tone: 'warning',
          title: `${fmt(u.signups28d!)} signups in 28 days and nobody paying`,
          body: '', facts: [['Signups, 28 days', fmt(u.signups28d!)], ['Paying', '0']],
          severity: 50, source: `${cfg.displayName} database`,
        });
      }
    }

    // ---- the project row ----
    const hasBad = health.some((h) => h.state === 'bad');
    const hasWarn = health.some((h) => h.state === 'warn' && h.key !== 'git') || items.some((i) => i.project === cfg.key && i.tone === 'warning');
    const busy = (active ?? 0) >= 5 || (revenue30d ?? 0) > 0 || (new7 ?? 0) >= 10;
    const group: ProjectGroup = stage === 'workshop' ? 'workshop' : busy ? 'live' : 'quiet';
    const status: ProjectStatus = hasBad || items.some((i) => i.project === cfg.key && i.tone === 'broken')
      ? 'needs'
      : hasWarn ? 'watch'
      : stage === 'workshop' ? 'building'
      : busy || (new7 ?? 0) > 0 ? 'healthy' : 'quiet';

    projects.push({
      key: cfg.key,
      name: cfg.displayName,
      companyMatch: cfg.companyNameMatch,
      kind: cfg.kind || '',
      what: cfg.what || '',
      stage,
      group,
      status,
      line: '',
      take: '',
      unit: x.daily?.label || cfg.unit || 'Signups',
      new7,
      prev7: wd.prev7,
      delta: wd.delta,
      series,
      seriesEndsOn: x.daily?.endsOn ?? null,
      active,
      mau: u.mau ?? null,
      paying: u.payingUsers ?? null,
      revenue30d,
      retention: u.retentionD30 != null
        ? { label: 'Back after 30 days', value: u.retentionD30, target: cfg.targets?.retention30 }
        : u.retentionProxy != null ? { label: '28-day signups active this week', value: u.retentionProxy } : null,
      commits14d: w?.commits14d ?? null,
      lastCommit: w?.lastCommit ?? null,
      health,
      facts: x.facts || [],
      more: moreKpis(u, m.archetypeSignals || {}, x.daily?.label || cfg.unit || 'Signups', u.retentionD30 != null ? 'd30' : u.retentionProxy != null ? 'proxy' : null),
      admin: cfg.admin || [],
      site: siteFor(cfg),
      repo: cfg.repo || null,
      data,
      notes: m.notes.filter((n) => !/No matching company/.test(n)),
    });
  }

  if (noGit.length) {
    items.push({
      id: 'portfolio:no-git', project: 'portfolio', tone: 'warning',
      title: `${noGit.length} project${noGit.length === 1 ? ' is' : 's are'} not in git`,
      body: `${noGit.join(', ')} have no version history and no copy off this machine. A dead drive loses them.`,
      facts: [['Not in git', String(noGit.length)]],
      action: 'Create a private GitHub repo for each and push. Unity needs a .gitignore for Library/ and Temp/.',
      effort: '20 minutes each',
      severity: 40,
      source: 'Project folders',
    });
  }

  // Fill code-written default wording; the brain may replace it.
  for (const it of items) if (!it.body) it.body = defaultBody(it, projects.find((p) => p.key === it.project));
  for (const p of projects) {
    p.line = defaultLine(p, items.filter((i) => i.project === p.key));
    p.take = p.line;
  }
  items.sort((a, b) => b.severity - a.severity);
  return { projects, items };
}

function defaultBody(it: HqItem, p: HqProject | undefined): string {
  if (it.tone === 'good') return it.title + '.';
  const where = p ? `${p.name}: ` : '';
  return `${where}${it.title}.`;
}

function defaultLine(p: HqProject, its: HqItem[]): string {
  const worst = its.filter((i) => i.tone !== 'good').sort((a, b) => b.severity - a.severity)[0];
  if (worst) return worst.title + '.';
  if (p.stage === 'workshop') return p.commits14d ? `${p.commits14d} commits in 14 days.` : 'In the workshop.';
  if (p.data === 'no-login') return 'No data yet: database login not set.';
  if (p.new7 == null) return 'No numbers this run.';
  if (p.new7 === 0) return 'Quiet. Nothing broken.';
  return `${fmt(p.new7)} ${p.unit.toLowerCase()} this week. Nothing broken.`;
}

/** Which env var each product without data needs, for the Engine room. */
export function missingLogins(projects: HqProject[]): { project: string; env: string }[] {
  return projects
    .filter((p) => p.data === 'no-login')
    .map((p) => ({ project: p.name, env: credsEnvName(p.key, productByKey(p.key)?.credsKey) }));
}
