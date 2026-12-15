// Portfolio Growth Agent — product registry.
//
// Each product is scored on its archetype's scoreboard. Beacon URLs live in env
// vars (never committed) of the form BEACON_URL_<KEY-UPPERCASED>, e.g.
//   BEACON_URL_ARGUFIGHT=https://www.argufight.com
// The agent appends `/api/portfolio/stats` and sends the shared
// PORTFOLIO_BEACON_SECRET header. A product with no beacon URL set is still
// scored from Layer-1 (dashboard-centralized) data alone.
//
// `companyNameMatch` links a product to its Company row in the dashboard DB so
// Layer-1 financial/KPI data (PLStatement, KPI, BusinessProfile) can be merged
// in. Matching is case-insensitive substring against Company.name.

import type { Archetype } from './types';

export interface ProductConfig {
  key: string; // stable slug, matches beacon meta.projectKey
  displayName: string;
  archetype: Archetype;
  companyNameMatch: string; // links to Company.name (case-insensitive contains)
  beaconEnvKey: string; // env var holding this product's base URL
  beaconPath?: string; // override the default '/api/portfolio/stats' (e.g. Supabase Edge Functions)
  enabled: boolean; // false = skip entirely (e.g. truly dormant)
  note?: string;
  // ---- HQ ----
  /** released = in users' hands; workshop = being built, not launched; on-hold = parked on purpose */
  stage?: 'released' | 'workshop' | 'on-hold';
  kind?: string; // 'Consumer app', 'Creator SaaS', 'Unity game'
  what?: string; // one plain line
  site?: string | null; // URL the watchdog checks; null = nothing public to check
  siteEnv?: string; // env var that overrides `site`
  domain?: string | null; // registrable domain for renewal checks
  admin?: { label: string; url: string }[]; // deep links into the project's own admin
  credsKey?: string; // share one HQ_DB_<KEY> login across products (the Unity games)
  /** where new users land, for the 30-day daily series when the reader has none */
  signupSource?: { table: string; ts: string; filter?: string };
  unit?: string; // 'Signups', 'New players'
  repo?: string | null; // GitHub owner/name, null = not in git
  localPath?: string; // folder on Alain's PC, for reference
  targets?: { retention30?: number; signups7d?: number };
}

export const PRODUCTS: ProductConfig[] = [
  {
    key: 'argufight', displayName: 'ArguFight', archetype: 'consumer-viral', companyNameMatch: 'argu',
    beaconEnvKey: 'BEACON_URL_ARGUFIGHT', enabled: true,
    stage: 'released', kind: 'Consumer app', what: 'AI-judged debates, on the web and on phones',
    site: 'https://www.argufight.com', domain: 'argufight.com', repo: 'donkeyideas/Argufight',
    localPath: 'C:\\Users\\beltr\\argufight.v.2', unit: 'Signups', targets: { retention30: 0.1 },
    admin: [
      { label: 'Analyst report', url: 'https://www.argufight.com/admin/analyst' },
      { label: 'First session', url: 'https://www.argufight.com/admin/first-session' },
      { label: 'Funnels', url: 'https://www.argufight.com/admin/funnels' },
      { label: 'Weekly KPIs', url: 'https://www.argufight.com/admin/weekly-kpis' },
      { label: 'Revenue', url: 'https://www.argufight.com/admin/revenue' },
      { label: 'SEO', url: 'https://www.argufight.com/admin/seo' },
      { label: 'Health', url: 'https://www.argufight.com/admin/health' },
    ],
  },
  {
    key: 'goviral', displayName: 'Go Virall', archetype: 'b2b-saas', companyNameMatch: 'viral',
    beaconEnvKey: 'BEACON_URL_GOVIRAL', enabled: true,
    stage: 'released', kind: 'Creator SaaS', what: 'Social intelligence for creators',
    site: 'https://govirall.com', domain: 'govirall.com', repo: 'donkeyideas/go.virall',
    localPath: 'C:\\Users\\beltr\\go.viral.v4', unit: 'Signups',
    signupSource: { table: 'users', ts: 'created_at', filter: 'deleted_at=is.null' },
    admin: [{ label: 'Admin', url: 'https://govirall.com/admin' }],
  },
  {
    key: 'marble', displayName: 'Donkey Marble Racing', archetype: 'consumer-viral', companyNameMatch: 'marble',
    beaconEnvKey: 'BEACON_URL_MARBLE', enabled: true,
    stage: 'on-hold', kind: 'Mobile game', what: 'Marble racing with coin betting. On hold.',
    site: 'https://donkeyideas.com/games/marble-racing', domain: null, repo: 'donkeyideas/Donkey.Marble.Racing.Game',
    localPath: 'E:\\Donkey.Marble.Racing', unit: 'New players', credsKey: 'marble',
    admin: [{ label: 'Marble admin', url: 'https://marble-admin.vercel.app' }],
    note: 'Backend: Donkey Racing Supabase project.',
  },
  {
    key: 'bettape', displayName: 'Bet Tape', archetype: 'consumer-viral', companyNameMatch: 'bet tape',
    beaconEnvKey: 'BEACON_URL_BETTAPE', enabled: true,
    stage: 'workshop', kind: 'Consumer app', what: 'Bet tracker with auto-grading. Not launched yet. Repo: Betting Log',
    site: null, siteEnv: 'HQ_SITE_BETTAPE', domain: 'parlaycast.com', repo: null,
    localPath: 'C:\\Users\\beltr\\Betting Log', unit: 'Signups',
    note: 'Also called TicketWatch / Parlay Cast. Not in git yet.',
  },
  {
    key: 'topviso', displayName: 'Top Viso', archetype: 'b2b-saas', companyNameMatch: 'viso',
    beaconEnvKey: 'BEACON_URL_TOPVISO', enabled: true,
    stage: 'released', kind: 'B2B SaaS', what: 'App store optimization intelligence',
    site: 'https://topviso.com', domain: 'topviso.com', repo: 'donkeyideas/topviso',
    localPath: 'C:\\Users\\beltr\\ASO', unit: 'Signups', signupSource: { table: 'profiles', ts: 'created_at' },
  },
  {
    key: 'opticrank', displayName: 'OpticRank', archetype: 'b2b-saas', companyNameMatch: 'optic',
    beaconEnvKey: 'BEACON_URL_OPTICRANK', enabled: true,
    stage: 'released', kind: 'B2B SaaS', what: 'Search rank tracking',
    site: 'https://opticrank.com', domain: 'opticrank.com', repo: null,
    localPath: 'C:\\Users\\beltr\\OpticRank', unit: 'Signups', signupSource: { table: 'profiles', ts: 'created_at' },
    note: 'Local folder has no git remote.',
  },
  {
    key: 'julyu', displayName: 'Julyu', archetype: 'pre-launch', companyNameMatch: 'julyu',
    beaconEnvKey: 'BEACON_URL_JULYU', enabled: true,
    stage: 'released', kind: 'Consumer app', what: 'Grocery price comparison',
    site: 'https://julyu.com', domain: 'julyu.com', repo: 'donkeyideas/julyu',
    localPath: 'C:\\Users\\beltr\\Julyu', unit: 'Signups', signupSource: { table: 'users', ts: 'created_at' },
  },
  {
    key: 'basktball', displayName: 'Basktball', archetype: 'consumer-viral', companyNameMatch: 'bask',
    beaconEnvKey: 'BEACON_URL_BASKTBALL', enabled: true,
    stage: 'released', kind: 'Media', what: 'Basketball news and stat tools',
    site: 'https://basktball.com', domain: 'basktball.com', repo: 'donkeyideas/basktball',
    localPath: 'C:\\Users\\beltr\\Basktball', unit: 'Signups',
    signupSource: { table: 'User', ts: 'createdAt', filter: 'isBot=eq.false' },
  },
  {
    key: 'cfbsocial', displayName: 'CFB Social', archetype: 'consumer-viral', companyNameMatch: 'cfb',
    beaconEnvKey: 'BEACON_URL_CFBSOCIAL', enabled: true,
    stage: 'released', kind: 'Consumer app', what: 'College football social network',
    site: 'https://cfbsocial.com', domain: 'cfbsocial.com', repo: 'donkeyideas/CfbSocial',
    localPath: 'C:\\Users\\beltr\\cfbsocial', unit: 'Signups', signupSource: { table: 'profiles', ts: 'created_at' },
    note: 'Seasonal: peaks into football season.',
  },
  {
    key: 'jetdale', displayName: 'Jetdale', archetype: 'pre-launch', companyNameMatch: 'jetdale',
    beaconEnvKey: 'BEACON_URL_JETDALE', enabled: true,
    stage: 'released', kind: 'SaaS', what: 'AI project planning',
    site: 'https://jetdale.com', domain: 'jetdale.com', repo: 'donkeyideas/JetDale',
    localPath: 'C:\\Users\\beltr\\Jetdale', unit: 'Signups', signupSource: { table: 'profiles', ts: 'created_at' },
  },
  {
    key: 'buildwrk', displayName: 'Buildwrk', archetype: 'regulated-trust', companyNameMatch: 'build',
    beaconEnvKey: 'BEACON_URL_BUILDWRK', enabled: true,
    stage: 'released', kind: 'B2B SaaS', what: 'Construction ERP',
    site: 'https://buildwrk.com', domain: 'buildwrk.com', repo: 'donkeyideas/Construction',
    localPath: 'C:\\Users\\beltr\\Construction.erp', unit: 'New companies', signupSource: { table: 'companies', ts: 'created_at' },
  },
  {
    key: 'kamioi', displayName: 'Kamioi', archetype: 'regulated-trust', companyNameMatch: 'kamioi',
    beaconEnvKey: 'BEACON_URL_KAMIOI', beaconPath: '/functions/v1/portfolio-stats', enabled: true,
    stage: 'on-hold', kind: 'Fintech', what: 'Micro-investing. On hold.',
    site: 'https://kamioi.com', domain: 'kamioi.com', repo: 'donkeyideas/kamioi.v.1',
    localPath: 'C:\\Users\\beltr\\Kamioi', unit: 'Signups', signupSource: { table: 'users', ts: 'created_at' },
  },
  {
    key: 'hold-the-mountain', displayName: 'Hold the Mountain', archetype: 'pre-launch', companyNameMatch: 'mountain',
    beaconEnvKey: 'BEACON_URL_HOLD_THE_MOUNTAIN', enabled: true,
    stage: 'workshop', kind: 'Unity game', what: 'Build a bunker before the bomb drops',
    site: null, domain: null, repo: null, credsKey: 'games', unit: 'New players',
    localPath: 'E:\\Hold The Mountain.v.1', note: 'Not in git.',
  },
  {
    key: 'underworld-kings', displayName: 'Underworld Kings', archetype: 'pre-launch', companyNameMatch: 'underworld',
    beaconEnvKey: 'BEACON_URL_UNDERWORLD_KINGS', enabled: true,
    stage: 'workshop', kind: 'Unity game', what: 'Tycoon and turf clash. Working title Crown & Causeway',
    site: null, domain: null, repo: null, credsKey: 'games', unit: 'New players',
    localPath: 'E:\\Miami Game', note: 'Not in git.',
  },
  {
    key: 'keel-krush', displayName: 'Keel Krush', archetype: 'pre-launch', companyNameMatch: 'keel',
    beaconEnvKey: 'BEACON_URL_KEEL_KRUSH', enabled: true,
    stage: 'workshop', kind: 'Unity game', what: 'Ship builder with automatic battles',
    site: null, domain: null, repo: null, credsKey: 'games', unit: 'New players',
    localPath: 'E:\\Pirate Game', note: 'Not in git.',
  },
  {
    key: 'boom-battalion', displayName: 'Boom Battalion', archetype: 'pre-launch', companyNameMatch: 'boom',
    beaconEnvKey: 'BEACON_URL_BOOM_BATTALION', enabled: true,
    stage: 'workshop', kind: 'Unity game', what: 'Puzzle battler with tanks',
    site: 'https://donkeyideas.com/games/boom-battalion', domain: null, repo: null, credsKey: 'games', unit: 'New players',
    localPath: 'E:\\Boom Battalion', note: 'Not in git.',
  },
  {
    // In the June registry; not on Alain's December list. Kept, switched off.
    key: 'havana', displayName: 'Havana Cleaning', archetype: 'marketplace', companyNameMatch: 'havana',
    beaconEnvKey: 'BEACON_URL_HAVANA', enabled: false,
    stage: 'on-hold', kind: 'Marketplace', site: 'https://havanacleaning.com', domain: 'havanacleaning.com', repo: null,
  },
];

export const enabledProducts = () => PRODUCTS.filter((p) => p.enabled);
export const productByKey = (key: string) => PRODUCTS.find((p) => p.key === key);
export const siteFor = (p: ProductConfig): string | null => (p.siteEnv && process.env[p.siteEnv]) || p.site || null;


// What each product IS and how to judge it — so the agent doesn't misread an
// app-first product (Basktball) as failing just because website signups are low.
export type PrimaryMetric = 'installs' | 'revenue' | 'engagement' | 'bookings' | 'waitlist';
export interface ProductContext {
  thesis: string; // plain-English: what it is + what success looks like
  primaryMetric: PrimaryMetric; // the metric that actually defines this product's traction
  domain?: string; // website to deep-dive (https://...)
}

export const PRODUCT_CONTEXT: Record<string, ProductContext> = {
  argufight: { thesis: 'A debate platform (web + mobile). Success = signups, debates created/played, retention, and viral invites. Engagement-led, not revenue-led.', primaryMetric: 'engagement', domain: 'https://www.argufight.com' },
  opticrank: { thesis: 'A B2B SEO/rank-tracking SaaS. Success = paying organizations, MRR, activation (first project), low churn.', primaryMetric: 'revenue', domain: 'https://opticrank.com' },
  topviso: { thesis: 'A B2B ASO/SEO SaaS sharing OpticRank\'s audience. Success = paying orgs, MRR, activation.', primaryMetric: 'revenue', domain: 'https://topviso.com' },
  goviral: { thesis: 'A B2B creator/social-analytics SaaS. Success = paying creators, MRR, platforms connected, content posted.', primaryMetric: 'revenue', domain: 'https://govirall.com' },
  buildwrk: { thesis: 'A construction-ERP SaaS — regulated, sales-led, low-volume high-value. Success = paying construction firms, contracts, demos booked, projects created.', primaryMetric: 'revenue', domain: 'https://buildwrk.com' },
  havana: { thesis: 'A local cleaning-services marketplace. Success = completed bookings, booking revenue, repeat customers. Low ceiling, cash-generating.', primaryMetric: 'bookings', domain: 'https://havanacleaning.com' },
  basktball: { thesis: 'A consumer BASKETBALL stats/predictions MOBILE APP. Traction is driven by APP DOWNLOADS and in-app engagement, NOT website signups. No revenue model yet — judge it on installs + active users, never on web signups or revenue.', primaryMetric: 'installs', domain: 'https://basktball.com' },
  cfbsocial: { thesis: 'A college-football social app (web + mobile), strongly SEASONAL (peaks into football season ~August). Success = installs + engagement. No revenue model — off-season lulls are expected, not failure.', primaryMetric: 'installs', domain: 'https://cfbsocial.com' },
  jetdale: { thesis: 'A pre-launch AI project tool. Judge on waitlist / early instrumentation, not traction it cannot have yet.', primaryMetric: 'waitlist', domain: 'https://jetdale.com' },
  julyu: { thesis: 'A pre-launch grocery price-comparison app. Judge on waitlist / signup momentum.', primaryMetric: 'waitlist', domain: 'https://julyu.com' },
  kamioi: { thesis: 'An early regulated FINTECH (round-up investing). Success = funded accounts (first transaction), demos, trust milestones — low volume, high value. Dormancy is not death for an early fintech.', primaryMetric: 'revenue', domain: 'https://kamioi.com' },
  bettape: { thesis: 'A consumer bet-tracking app (web + iPhone + widgets) with automatic grading, not launched yet. Judge on readiness and whether the grader keeps settling bets, not on users.', primaryMetric: 'engagement' },
  'hold-the-mountain': { thesis: 'An unreleased Unity mobile game in release prep. Judge on build readiness and crash reports, never on players.', primaryMetric: 'installs' },
  'underworld-kings': { thesis: 'An unreleased Unity mobile game in active development. Judge on build readiness and crash reports.', primaryMetric: 'installs' },
  'keel-krush': { thesis: 'An unreleased Unity mobile game, on hold. Judge on build readiness and crash reports.', primaryMetric: 'installs' },
  'boom-battalion': { thesis: 'An unreleased Unity mobile game on TestFlight. Judge on build readiness and crash reports.', primaryMetric: 'installs' },
  marble: { thesis: 'A consumer marble-racing MOBILE GAME. Success = APP DOWNLOADS and retention/ad revenue, NOT website signups. Judge primarily on installs.', primaryMetric: 'installs' },
};

export const contextFor = (key: string): ProductContext | undefined => PRODUCT_CONTEXT[key];

export function beaconUrlFor(p: ProductConfig): string | null {
  const base = process.env[p.beaconEnvKey];
  if (!base) return null;
  return `${base.replace(/\/$/, '')}${p.beaconPath ?? '/api/portfolio/stats'}`;
}

export const BEACON_SECRET = () => process.env.PORTFOLIO_BEACON_SECRET || '';
export const BEACON_TIMEOUT_MS = 10_000;
