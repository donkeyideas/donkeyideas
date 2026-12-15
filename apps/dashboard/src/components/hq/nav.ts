// HQ navigation: every page of the dashboard, grouped by the job it does.
// Page names match the classic sidebar so nothing has to be relearned; only
// the grouping changes. The classic sidebar itself is untouched.

export interface NavLink { name: string; href: string; badge?: 'ranked' | 'messages' }
export interface NavSection { id: string; title: string; links: NavLink[]; defaultOpen: boolean }

export const BOARD_LINK: NavLink = { name: 'Project Board', href: '/app/hq/board' };

export const TODAY_LINKS: NavLink[] = [
  { name: 'Today', href: '/app/today' },
  { name: 'Briefing', href: '/app/hq/briefing', badge: 'ranked' },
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
    id: 'growth',
    title: 'Growth',
    defaultOpen: false,
    links: [
      { name: 'Analytics', href: '/app/consolidated-analytics' },
      { name: 'Analytics & Reports', href: '/app/analytics' },
      { name: 'App Stores', href: '/app/app-stores' },
      { name: 'SEO & GEO Analytics', href: '/app/seo-geo' },
      { name: 'User Management', href: '/app/users' },
    ],
  },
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
      { name: 'Engine room', href: '/app/hq/engine' },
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

/** Every page, for Ctrl K. */
export function allPages(): { name: string; href: string; group: string }[] {
  return [
    { ...BOARD_LINK, group: 'Board' },
    ...TODAY_LINKS.map((l) => ({ ...l, group: 'Today' })),
    ...MONEY.links.map((l) => ({ ...l, name: l.name === 'Overview' ? 'Money overview' : l.name, group: 'Money' })),
    ...LOWER_SECTIONS.flatMap((s) => s.links.map((l) => ({ ...l, group: s.title }))),
    ...COMPANY_GROUPS.flatMap((g) => g.links.map((l) => ({ ...l, group: 'Company' }))),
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
