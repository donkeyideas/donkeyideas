// HQ navigation: every page of the dashboard, grouped by the job it does.
// Page names match the classic sidebar so nothing has to be relearned; only
// the grouping changes. The classic sidebar itself is untouched.

export interface NavLink { name: string; href: string; badge?: 'ranked' | 'messages' }
export interface NavSection { id: string; title: string; links: NavLink[]; defaultOpen: boolean }

export const BOARD_LINK: NavLink = { name: 'Project Board', href: '/app/hq/board' };

export const TODAY_LINKS: NavLink[] = [
  { name: 'Today', href: '/app/today' },
  { name: 'Briefing', href: '/app/hq/briefing', badge: 'ranked' },
  { name: 'Engine room', href: '/app/hq/engine' },
  { name: 'Ask the agent', href: '/app/hq/ask' },
];

export const MONEY: NavSection = {
  id: 'money',
  title: 'Money',
  defaultOpen: true,
  links: [
    { name: 'Overview', href: '/app/hq/money' },
    { name: 'Financials', href: '/app/consolidated' },
    { name: 'Budget & Forecast', href: '/app/budget/consolidated' },
    { name: 'API Usage & Costs', href: '/app/api-usage' },
  ],
};

export const LOWER_SECTIONS: NavSection[] = [
  {
    id: 'content',
    title: 'Website & content',
    defaultOpen: false,
    links: [
      { name: 'Website Manager', href: '/app/website' },
      { name: 'Blog Manager', href: '/app/blog' },
      { name: 'Social Posts', href: '/app/social-posts' },
      { name: 'Contact Messages', href: '/app/messages', badge: 'messages' },
    ],
  },
  {
    id: 'tools',
    title: 'Tools',
    defaultOpen: false,
    links: [
      { name: 'AI Assistant', href: '/app/ai-assistant' },
      { name: 'Portfolio Agent', href: '/app/portfolio-agent' },
      { name: 'Classic dashboard', href: '/app/dashboard' },
      { name: 'Settings', href: '/app/settings' },
    ],
  },
];

// Pages that work on one company at a time (the Active Company).
export const COMPANY_GROUPS: { title: string; links: NavLink[] }[] = [
  {
    title: 'Financial',
    links: [
      { name: 'Financial Hub', href: '/app/financials' },
      { name: 'Budget & Forecast', href: '/app/budget' },
      { name: 'Valuation Engine', href: '/app/valuation' },
    ],
  },
  {
    title: 'Operations',
    links: [
      { name: 'Business Profile', href: '/app/business-profile' },
      { name: 'Google Analytics', href: '/app/google-analytics' },
      { name: 'App Stores', href: '/app/app-stores-detail' },
      { name: 'Whitepaper', href: '/app/whitepaper' },
      { name: 'Project Board', href: '/app/projects' },
      { name: 'Document Library', href: '/app/documents' },
      { name: 'AI Deck Builder', href: '/app/deck-builder' },
    ],
  },
  {
    title: 'Team & Access',
    links: [
      { name: 'Team Management', href: '/app/team' },
      { name: 'Investor Portal', href: '/app/investor-portal' },
      { name: 'Activity Logs', href: '/app/activity' },
    ],
  },
];

export const COMPANY_LINKS = COMPANY_GROUPS.flatMap((g) => g.links);

/** The one company page: these tabs, in this order, split into groups by a thin line. */
export const COMPANY_HOME = '/app/hq/company';
export const COMPANY_TABS: { name: string; href: string; group: number; page: string }[] = [
  { name: 'Overview', href: COMPANY_HOME, group: 0, page: 'Company overview' },
  { name: 'Financials', href: '/app/financials', group: 1, page: 'Financial Hub' },
  { name: 'Budget', href: '/app/budget', group: 1, page: 'Budget & Forecast' },
  { name: 'Valuation', href: '/app/valuation', group: 1, page: 'Valuation Engine' },
  { name: 'Profile', href: '/app/business-profile', group: 2, page: 'Business Profile' },
  { name: 'Analytics', href: '/app/google-analytics', group: 2, page: 'Google Analytics' },
  { name: 'App Stores', href: '/app/app-stores-detail', group: 2, page: 'App Stores' },
  { name: 'Board', href: '/app/projects', group: 3, page: 'Project Board' },
  { name: 'Documents', href: '/app/documents', group: 3, page: 'Document Library' },
  { name: 'Whitepaper', href: '/app/whitepaper', group: 3, page: 'Whitepaper' },
  { name: 'Deck', href: '/app/deck-builder', group: 3, page: 'AI Deck Builder' },
  { name: 'Team', href: '/app/team', group: 4, page: 'Team Management' },
  { name: 'Investors', href: '/app/investor-portal', group: 4, page: 'Investor Portal' },
  { name: 'Activity', href: '/app/activity', group: 4, page: 'Activity Logs' },
];

/** Which company tab a path belongs to, if any. Budget's sub-pages count; the portfolio budget does not. */
export function companyTabFor(pathname: string) {
  return COMPANY_TABS.find((t) => pathname === t.href || (t.href !== COMPANY_HOME && pathname.startsWith(t.href + '/') && !pathname.startsWith('/app/budget/consolidated'))) || null;
}
export const isCompanyPath = (pathname: string) => companyTabFor(pathname) !== null;

/** The one Growth page: visitors, users, downloads and search for every project. */
export const GROWTH_HOME = '/app/hq/growth';
export const GROWTH_TABS: { name: string; href: string; group: number; page: string; note?: string }[] = [
  { name: 'Overview', href: GROWTH_HOME, group: 0, page: 'Growth overview' },
  { name: 'Web traffic', href: '/app/consolidated-analytics', group: 1, page: 'Web traffic' },
  { name: 'Users', href: '/app/hq/growth/users', group: 1, page: 'Users' },
  { name: 'App Stores', href: '/app/app-stores', group: 1, page: 'App Stores, all apps' },
  { name: 'Search', href: '/app/seo-geo', group: 2, page: 'Search, SEO and GEO', note: 'Search covers donkeyideas.com only. The other sites are not in Search Console yet.' },
];
export const growthTabFor = (pathname: string) => GROWTH_TABS.find((t) => pathname === t.href) || null;
export const isGrowthPath = (pathname: string) => growthTabFor(pathname) !== null;

/** Old pages that HQ replaced. Classic keeps them. */
export const HQ_REDIRECTS: Record<string, string> = {
  '/app/analytics': GROWTH_HOME, // Analytics & Reports: its totals live in Money
  '/app/users': '/app/hq/growth/users', // User Management: now the Users tab
  '/app/play-store': '/app/app-stores-detail', // old Play Store page: now the company App Stores tab
};

/** Every page, for Ctrl K. */
export function allPages(): { name: string; href: string; group: string }[] {
  return [
    { ...BOARD_LINK, group: 'Board' },
    ...TODAY_LINKS.map((l) => ({ ...l, group: 'Today' })),
    ...MONEY.links.map((l) => ({ ...l, name: l.name === 'Overview' ? 'Money overview' : l.name, group: 'Money' })),
    ...LOWER_SECTIONS.flatMap((s) => s.links.map((l) => ({ ...l, group: s.title }))),
    { name: 'Growth', href: GROWTH_HOME, group: 'Growth' },
    ...GROWTH_TABS.filter((t) => t.href !== GROWTH_HOME).map((t) => ({ name: t.page, href: t.href, group: 'Growth' })),
    { name: 'Companies', href: COMPANY_HOME, group: 'Companies' },
    ...COMPANY_TABS.filter((t) => t.href !== COMPANY_HOME).map((t) => ({ name: t.page, href: t.href, group: 'Companies' })),
  ];
}

/** Does this dashboard Company belong to this project? */
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export function companyFor<T extends { name: string }>(companies: T[], match: string | undefined, projectName: string): T | null {
  const p = squash(projectName);
  const m = squash(match || projectName);
  return companies.find((c) => squash(c.name) === p)
    || companies.find((c) => squash(c.name).includes(p) || (squash(c.name).length >= 4 && p.includes(squash(c.name))))
    || (m ? companies.find((c) => squash(c.name).includes(m)) : undefined)
    || null;
}
