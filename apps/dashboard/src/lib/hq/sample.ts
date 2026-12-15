// Sample report: shown before the first real run, or with HQ_SAMPLE_DATA=1.
// Every number here is invented and the UI says so on every screen.
import { PRODUCTS } from '@/lib/hq/sources/config';
import { headlineFor } from './run';
import type { HqReport, HqProject, HqItem } from './types';

const S: Record<string, number[]> = {
  argufight: [27, 31, 34, 29, 25, 28, 26, 24, 30, 33, 27, 22, 25, 19, 21, 26, 28, 24, 23, 25, 22, 24, 26, 24, 21, 19, 20, 18, 20, 19],
  goviral: [12, 14, 11, 15, 13, 16, 18, 15, 17, 19, 16, 18, 20, 14, 17, 21, 22, 19, 21, 24, 23, 25, 25, 26, 28, 27, 31, 30, 32, 34],
  marble: [7, 6, 8, 9, 6, 5, 7, 6, 5, 8, 9, 6, 5, 6, 7, 8, 6, 5, 6, 7, 5, 6, 6, 6, 5, 6, 4, 5, 6, 6],
  bettape: [2, 1, 3, 2, 4, 2, 3, 5, 3, 4, 6, 4, 5, 3, 6, 5, 7, 4, 6, 5, 8, 6, 7, 5, 9, 7, 8, 6, 9, 8],
  topviso: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  basktball: [1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1],
  opticrank: [0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0],
  cfbsocial: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1],
  jetdale: [0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};
const zero = () => new Array(30).fill(0);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

const ROW: Record<string, Partial<HqProject>> = {
  argufight: { active: 23, revenue30d: 118, line: 'Signups steady. Retention is the fire.', take: 'Signups hold at about 20 a day, but almost nobody comes back. The first debate is where they leave.', retention: { label: 'Back after 30 days', value: 0.004, target: 0.1 }, commits14d: 9 },
  goviral: { active: 61, revenue30d: 0, paying: 0, line: 'Record signups. Nobody paying yet.', take: 'Best signup week so far and no paying customers. Find out where people stop before changing price.', commits14d: 37 },
  marble: { active: 14, revenue30d: 61, line: 'On hold. Still earning a little.', take: 'On hold and still earning from ads and the season pass.', commits14d: 0 },
  bettape: { active: 19, revenue30d: null, paying: 4, line: 'Growing quietly. Grader stuck since 2 AM.', take: 'Signups are up week over week. Six tickets have been open more than 36 hours, so the grader needs a look.' },
  topviso: { active: 1, line: 'Rank tracking down four nights.', take: 'Nothing new from users, and the nightly rank job has failed four nights running.' },
  julyu: { active: 0, line: 'Database paused. Search errors.', take: 'Supabase paused the database after a week with no activity. The home page loads, search fails.' },
  basktball: { active: 9, line: 'Quietly up with the season.', take: 'Search visits are up with the season and nothing is broken.' },
  opticrank: { active: 1, line: 'Quiet. Nothing broken.', take: 'Two signups this week. Nothing broken.' },
  cfbsocial: { active: 4, line: 'Quiet. Nothing broken.', take: 'Three new users this week. Nothing broken.' },
  jetdale: { active: 0, line: 'No signups in 21 days.', take: 'No signups in 21 days. Nothing broken.' },
  buildwrk: { active: 0, line: 'Quiet. Two demo logins this week.', take: 'Two demo accounts logged in. Nothing broken.' },
  kamioi: { active: 0, line: 'On hold. Domain renews January 9.', take: 'On hold. The only date that matters is the domain renewal.' },
  'hold-the-mountain': { line: 'Release prep. No Android build yet.', take: 'Release prep: iPhone build on TestFlight, Android not started.' },
  'underworld-kings': { line: 'Where most of this fortnight went.', take: 'Most of the last two weeks went here. One tester so far.' },
  'keel-krush': { line: 'On hold since Saturday.', take: 'On hold. Two testers on the last build.' },
  'boom-battalion': { line: 'On TestFlight, 3 testers.', take: 'Three testers this week and no new errors.' },
};

export function sampleReport(): HqReport {
  const projects: HqProject[] = PRODUCTS.filter((p) => p.enabled).map((p) => {
    const series = S[p.key] ?? (p.stage === 'workshop' ? null : zero());
    const new7 = series ? sum(series.slice(-7)) : null;
    const prev7 = series ? sum(series.slice(-14, -7)) : null;
    const r = ROW[p.key] || {};
    const status: HqProject['status'] = ['goviral', 'argufight', 'topviso', 'bettape'].includes(p.key) ? 'needs' : ['julyu', 'marble', 'kamioi'].includes(p.key) ? 'watch' : p.stage === 'workshop' ? 'building' : p.key === 'basktball' ? 'healthy' : 'quiet';
    return {
      key: p.key, name: p.displayName, companyMatch: p.companyNameMatch, kind: p.kind || '', what: p.what || '', stage: p.stage || 'released',
      group: p.stage === 'workshop' ? 'workshop' : ['argufight', 'goviral', 'marble'].includes(p.key) ? 'live' : 'quiet',
      status, line: r.line || '', take: r.take || r.line || '', unit: p.unit || 'Signups',
      new7, prev7, delta: new7 != null && prev7 && Math.max(new7, prev7) >= 10 ? ((new7 - prev7) / prev7) * 100 : null,
      series, seriesEndsOn: '2026-12-13', active: r.active ?? (p.stage === 'workshop' ? 1 : 0), mau: null,
      paying: r.paying ?? null, revenue30d: r.revenue30d ?? 0, retention: r.retention ?? null,
      commits14d: r.commits14d ?? null, lastCommit: null,
      health: [], facts: [], admin: p.admin || [], site: p.site || null, repo: p.repo || null, data: 'live', notes: [],
    };
  });
  const items: HqItem[] = [
    { id: 'goviral:no-payers', project: 'goviral', tone: 'warning', rank: 1, severity: 50, title: '623 signups in 28 days and nobody paying', body: 'Best signup month so far and no paying customers. Upgrade prompts and limit hits are not tracked, so you cannot yet see where people stop.', facts: [['Signups, 28 days', '623'], ['Paying', '0']], action: 'Ship tracking on the upgrade prompt and the free limits, then read two weeks of data before touching price.', effort: 'An evening' },
    { id: 'argufight:retention', project: 'argufight', tone: 'warning', rank: 2, severity: 55, title: '30-day retention is 0.4% against a 10% target', body: '71% of new signups never finish a first debate, and almost nobody who skips it comes back.', facts: [['Back after 30 days', '0.4%'], ['Target', '10%'], ['First debate done', '29%']], action: 'Fix the first debate before spending on acquisition.', effort: "This week's main job", link: 'https://www.argufight.com/admin/first-session' },
    { id: 'topviso:cron', project: 'topviso', tone: 'broken', rank: 3, severity: 80, title: 'Rank tracking has not run since December 9', body: 'The nightly worker timed out four nights in a row. Customer charts are stuck on Wednesday.', facts: [['Failed runs', '4']], action: 'Restart the worker and clear the backlog.', effort: '20 minutes' },
    { id: 'bettape:grader', project: 'bettape', tone: 'broken', severity: 90, title: 'Bet grader: 6 tickets open more than 36 hours', body: 'Open tickets stopped settling around 2 AM. The pg_cron job may have stopped calling the grade function.', facts: [['Stuck tickets', '6']], action: 'Check the ticketwatch-grade cron job in Supabase and the grade function logs.', effort: '15 minutes' },
    { id: 'julyu:database', project: 'julyu', tone: 'broken', severity: 95, title: 'Database paused by Supabase', body: 'Paused after a week without activity. The home page loads, search returns an error.', facts: [], action: 'Resume it, or park Julyu behind a static page.', effort: '5 minutes' },
    { id: 'portfolio:no-git', project: 'portfolio', tone: 'warning', severity: 40, title: '5 projects are not in git', body: 'Bet Tape and the four Unity games have no version history and no copy off this machine.', facts: [['Not in git', '5']], action: 'Create a private GitHub repo for each and push.', effort: '20 minutes each' },
    { id: 'kamioi:domain', project: 'kamioi', tone: 'warning', severity: 30, title: 'Domain: renews in 27 days (2027-01-09)', body: 'Kamioi is on hold and the domain renews January 9.', facts: [['Days', '27']], action: 'Decide whether to keep paying for it.', effort: '2 minutes' },
    { id: 'goviral:record-day', project: 'goviral', tone: 'good', severity: 9, title: 'Best day in 30: 34 signups yesterday', body: 'Yesterday beat the previous best of 32.', facts: [['Yesterday', '34']] },
    { id: 'bettape:signups-up', project: 'bettape', tone: 'good', severity: 10, title: 'Signups up 47% on the week', body: 'Bet Tape grew from 34 to 50 signups week over week with no marketing.', facts: [['Signups, 7 days', '50']] },
  ];
  const rankedN = items.filter((i) => i.rank).length;
  return {
    version: 1,
    sample: true,
    date: '2026-12-14',
    runAt: new Date().toISOString(),
    kind: 'morning',
    headline: headlineFor(rankedN),
    items,
    recommendations: [
      { title: 'Put an hour on ArguFight before the next game build', body: 'Most commits in the last two weeks went to games with no players yet. ArguFight carries the retention problem that decides whether it is fundable.' },
      { title: 'Park the idle projects on purpose', body: 'Julyu, Jetdale and Kamioi had no signups in 21 days. A parked page with a waitlist never breaks and stops showing up here.' },
    ],
    weekly: null,
    projects,
    totals: { new7: sum(projects.map((p) => p.new7 || 0)), prev7: sum(projects.map((p) => p.prev7 || 0)), active: sum(projects.map((p) => p.active || 0)), revenue30d: 179, sitesUp: 10, sitesChecked: 11 },
    feed: [
      { project: 'topviso', at: new Date(Date.now() - 4 * 3_600_000).toISOString(), kind: 'failure', tone: 'bad', text: 'Rank-tracking worker timed out for the fourth night.' },
      { project: 'bettape', at: new Date(Date.now() - 6 * 3_600_000).toISOString(), kind: 'failure', tone: 'bad', text: 'Grader stopped settling tickets.' },
      { project: 'underworld-kings', at: new Date(Date.now() - 9 * 3_600_000).toISOString(), kind: 'build', tone: 'neutral', text: 'New build played by a tester.' },
      { project: 'goviral', at: new Date(Date.now() - 11 * 3_600_000).toISOString(), kind: 'milestone', tone: 'good', text: '34 signups by end of day, a record.' },
      { project: 'argufight', at: new Date(Date.now() - 12 * 3_600_000).toISOString(), kind: 'payment', tone: 'good', text: 'A returning buyer bought coins again.' },
    ],
    coverage: { projects: projects.length, withData: projects.length, sources: 57, missing: [] },
    run: { model: 'claude-sonnet-5-5', ai: 'used', tokensIn: 96400, tokensOut: 11800, cost: 0.31, durationMs: 161000, steps: [{ name: 'Collect', ms: 38000, detail: 'Sample data' }], notes: ['Sample data: nothing here is real.'] },
  };
}
