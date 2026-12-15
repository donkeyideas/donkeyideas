import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@donkey-ideas/database';
import { hqOwner, denied } from '@/lib/hq/auth';

export const dynamic = 'force-dynamic';

const num = (v: unknown) => (v == null ? null : Number(v));
const DONE = /\b(done|complete|completed|shipped|closed|archive)\b/i;
const VERB: Record<string, string> = { create: 'Created', update: 'Updated', delete: 'Deleted', move: 'Moved', upload: 'Uploaded', invite: 'Invited', approve: 'Approved', calculate: 'Calculated' };

function activityText(a: { action: string; entityType: string; changes: unknown }) {
  const c = (a.changes || {}) as Record<string, any>;
  const title = c.title || c.name || c.filename || c.after?.title || c.after?.name || c.email || null;
  const verb = VERB[a.action] || a.action.charAt(0).toUpperCase() + a.action.slice(1);
  const what = a.entityType.replace(/_/g, ' ').toLowerCase();
  const move = a.action === 'move' && c.toColumn ? ` to ${c.toColumn}` : '';
  return `${verb} ${what}${title ? ` "${String(title).slice(0, 80)}"` : ''}${move}`;
}

// GET /api/hq/company/:id?month=YYYY-MM — everything the company Overview tab
// shows that the books endpoint doesn't: budget for the month, latest valuation,
// board, documents, team, investors, recent activity and the business profile.
// Read-only. The company must belong to the signed-in owner.
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await hqOwner(request);
  if (!user) return denied();
  const company = await prisma.company.findFirst({ where: { id: params.id, userId: user.id }, select: { id: true, name: true, tagline: true, description: true, status: true } });
  if (!company) return NextResponse.json({ error: { message: 'Company not found' } }, { status: 404 });

  const m = /^\d{4}-\d{2}$/.test(request.nextUrl.searchParams.get('month') || '') ? request.nextUrl.searchParams.get('month')! : new Date().toISOString().slice(0, 7);
  const monthStart = new Date(`${m}-01T00:00:00.000Z`);
  const monthEnd = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1) - 1);
  const id = company.id;

  const safe = async <T,>(f: () => Promise<T>, fallback: T): Promise<T> => { try { return await f(); } catch { return fallback; } };

  const [periods, valuation, boards, docCount, lastDoc, team, investors, activities, profile, decks] = await Promise.all([
    safe(() => prisma.budgetPeriod.findMany({ where: { companyId: id, type: { in: ['BUDGET', 'FORECAST'] }, startDate: { lte: monthEnd }, endDate: { gte: monthStart } }, select: { id: true, name: true, type: true, status: true } }), []),
    safe(() => prisma.valuation.findFirst({ where: { companyId: id }, orderBy: { createdAt: 'desc' }, select: { amount: true, score: true, method: true, createdAt: true } }), null),
    safe(() => prisma.board.findMany({ where: { companyId: id }, select: { id: true, columns: { select: { name: true, cards: { select: { id: true } } } } } }), []),
    safe(() => prisma.document.count({ where: { companyId: id } }), 0),
    safe(() => prisma.document.findFirst({ where: { companyId: id }, orderBy: { createdAt: 'desc' }, select: { filename: true, createdAt: true } }), null),
    safe(() => prisma.teamMember.findMany({ where: { companyId: id }, select: { status: true } }), []),
    safe(() => prisma.investorAccess.findMany({ where: { companyId: id }, select: { status: true, lastLogin: true } }), []),
    safe(() => prisma.activity.findMany({ where: { companyId: id }, orderBy: { createdAt: 'desc' }, take: 8, select: { action: true, entityType: true, changes: true, createdAt: true } }), []),
    safe(() => prisma.businessProfile.findUnique({ where: { companyId: id } }), null),
    safe(() => prisma.deck.count({ where: { companyId: id } }), 0),
  ]);

  // Budget for the month: an active budget first, then any budget, then a forecast.
  const rank = (p: { type: string; status: string }) => (p.type === 'BUDGET' ? 0 : 2) + (p.status === 'ACTIVE' ? 0 : 1);
  const period = periods.slice().sort((a, b) => rank(a) - rank(b))[0] || null;
  let budget: { period: string; type: string; income: number; expense: number } | null = null;
  if (period) {
    const lines = await safe(() => prisma.budgetLine.findMany({ where: { periodId: period.id, date: { gte: monthStart, lte: monthEnd } }, select: { amount: true, category: { select: { type: true } } } }), []);
    let income = 0, expense = 0;
    for (const l of lines) {
      const v = Math.abs(Number(l.amount) || 0);
      if (l.category?.type === 'INCOME') income += v; else if (l.category?.type === 'EXPENSE') expense += v;
    }
    budget = { period: period.name, type: period.type, income, expense };
  }

  // Board: cards outside a done column are open. HQ due dates count when the table exists.
  const cardIds: string[] = [];
  let open = 0, total = 0;
  for (const b of boards) for (const c of b.columns) {
    total += c.cards.length;
    if (!DONE.test(c.name)) { open += c.cards.length; cardIds.push(...c.cards.map((x) => x.id)); }
  }
  const now = Date.now();
  const metas = cardIds.length ? await safe(() => prisma.hqCardMeta.findMany({ where: { cardId: { in: cardIds } }, select: { dueAt: true, dueDone: true, archivedAt: true } }), []) : [];
  const archived = metas.filter((x) => x.archivedAt).length;
  const live = metas.filter((x) => !x.archivedAt && x.dueAt && !x.dueDone);
  const overdue = live.filter((x) => x.dueAt!.getTime() < now).length;
  const dueSoon = live.filter((x) => x.dueAt!.getTime() >= now && x.dueAt!.getTime() < now + 7 * 86_400_000).length;

  const P = profile as Record<string, any> | null;
  const PROFILE_FIELDS = ['projectStatus', 'mission', 'about', 'targetMarket', 'competitiveAdvantage', 'keyCompetitors', 'totalCustomers', 'monthlyRevenue', 'momGrowth', 'retentionRate', 'teamSize', 'totalFunding', 'keyAchievements'];
  const filled = P ? PROFILE_FIELDS.filter((k) => P[k] != null && String(P[k]).trim() !== '').length : 0;

  return NextResponse.json({
    company,
    month: m,
    budget,
    valuation: valuation ? { amount: num(valuation.amount), score: valuation.score, method: valuation.method, at: valuation.createdAt } : null,
    board: { boards: boards.length, total, open: Math.max(0, open - archived), dueSoon, overdue },
    documents: { count: docCount, last: lastDoc ? { name: lastDoc.filename, at: lastDoc.createdAt } : null },
    team: { active: team.filter((t) => t.status === 'active').length, pending: team.filter((t) => t.status === 'pending').length },
    investors: { count: investors.length, active: investors.filter((i) => i.status === 'active').length, lastLogin: investors.map((i) => i.lastLogin).filter(Boolean).sort().pop() || null },
    decks,
    activity: activities.map((a) => ({ at: a.createdAt, text: activityText(a) })),
    profile: P ? {
      stage: P.projectStatus || null,
      about: P.about || P.mission || null,
      targetMarket: P.targetMarket || null,
      customers: num(P.totalCustomers),
      teamSize: num(P.teamSize),
      funding: num(P.totalFunding),
      monthlyRevenue: num(P.monthlyRevenue),
      filled,
      of: PROFILE_FIELDS.length,
    } : null,
  });
}
