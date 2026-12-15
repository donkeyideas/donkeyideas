// HQ Project Board: the Donkey Ideas board (the same lists and cards the
// classic Project Board shows), plus what Trello has and the classic board
// lacks: due dates, checklists, archive and label colors. Those live in three
// HQ tables (hq_card_meta, hq_column_meta, hq_board_labels); the classic
// tables (boards, columns, cards) keep their exact shape.
import { prisma } from '@donkey-ideas/database';

export interface ChecklistItem { id: string; text: string; done: boolean }
export interface BoardCard {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  tags: string[];
  position: number;
  createdAt: string;
  dueAt: string | null;
  dueDone: boolean;
  checklist: ChecklistItem[];
  archivedAt: string | null;
}
export interface BoardList { id: string; name: string; position: number; archivedAt: string | null; cards: BoardCard[] }
export interface BoardLabel { name: string; color: string }
export interface BoardPayload {
  board: { id: string; name: string; companyId: string };
  lists: BoardList[];
  archivedLists: BoardList[];
  archivedCards: BoardCard[];
  labels: BoardLabel[];
  features: boolean; // false until the board SQL has been run
}

export const LABEL_COLORS = ['terra', 'ochre', 'sage', 'blue', 'plum', 'slate'] as const;

export function parseTags(raw: unknown): string[] {
  let v = raw;
  if (typeof v === 'string') {
    try { v = JSON.parse(v); } catch { return v ? [String(v)] : []; }
  }
  return Array.isArray(v) ? v.map(String).filter(Boolean) : [];
}

function parseChecklist(raw: unknown): ChecklistItem[] {
  const v = typeof raw === 'string' ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : raw;
  return Array.isArray(v)
    ? v.filter((x) => x && typeof x === 'object').map((x: any) => ({ id: String(x.id || Math.random().toString(36).slice(2)), text: String(x.text || ''), done: !!x.done }))
    : [];
}

/** The owner's Donkey Ideas board: same lookup as the classic consolidated board. */
export async function boardFor(userId: string) {
  const companies = await prisma.company.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, select: { id: true } });
  if (!companies.length) return null;
  const existing = await prisma.board.findFirst({ where: { companyId: companies[0].id, name: 'Donkey Ideas Board' } });
  return existing ?? prisma.board.create({ data: { companyId: companies[0].id, name: 'Donkey Ideas Board' } });
}

export async function loadBoard(userId: string): Promise<BoardPayload | null> {
  const board = await boardFor(userId);
  if (!board) return null;
  const columns = await prisma.column.findMany({
    where: { boardId: board.id },
    orderBy: { position: 'asc' },
    include: { cards: { orderBy: { position: 'asc' } } },
  });

  let features = true;
  let cardMeta = new Map<string, { dueAt: Date | null; dueDone: boolean; checklist: unknown; archivedAt: Date | null }>();
  let colMeta = new Map<string, { archivedAt: Date | null }>();
  let labels: BoardLabel[] = [];
  try {
    const cardIds = columns.flatMap((c) => c.cards.map((x) => x.id));
    const [cm, lm, lb] = await Promise.all([
      cardIds.length ? prisma.hqCardMeta.findMany({ where: { cardId: { in: cardIds } } }) : Promise.resolve([]),
      prisma.hqColumnMeta.findMany({ where: { columnId: { in: columns.map((c) => c.id) } } }),
      prisma.hqBoardLabel.findMany({ where: { boardId: board.id }, orderBy: { name: 'asc' } }),
    ]);
    cardMeta = new Map(cm.map((m) => [m.cardId, m]));
    colMeta = new Map(lm.map((m) => [m.columnId, m]));
    labels = lb.map((l) => ({ name: l.name, color: l.color }));
  } catch {
    features = false; // board SQL not run yet
  }

  const toCard = (listId: string, c: (typeof columns)[number]['cards'][number]): BoardCard => {
    const m = cardMeta.get(c.id);
    return {
      id: c.id,
      listId,
      title: c.title,
      description: c.description,
      tags: parseTags(c.tags),
      position: c.position,
      createdAt: c.createdAt.toISOString(),
      dueAt: m?.dueAt ? m.dueAt.toISOString() : null,
      dueDone: !!m?.dueDone,
      checklist: parseChecklist(m?.checklist),
      archivedAt: m?.archivedAt ? m.archivedAt.toISOString() : null,
    };
  };

  const lists: BoardList[] = [];
  const archivedLists: BoardList[] = [];
  const archivedCards: BoardCard[] = [];
  for (const col of columns) {
    const all = col.cards.map((c) => toCard(col.id, c));
    const list: BoardList = { id: col.id, name: col.name, position: col.position, archivedAt: colMeta.get(col.id)?.archivedAt?.toISOString() ?? null, cards: all.filter((c) => !c.archivedAt) };
    archivedCards.push(...all.filter((c) => c.archivedAt));
    (list.archivedAt ? archivedLists : lists).push(list);
  }
  archivedCards.sort((a, b) => (b.archivedAt! > a.archivedAt! ? 1 : -1));
  return { board: { id: board.id, name: board.name, companyId: board.companyId }, lists, archivedLists, archivedCards, labels, features };
}

/** Throws unless the column belongs to this user's board. */
export async function ownColumn(userId: string, columnId: string) {
  const col = await prisma.column.findFirst({ where: { id: columnId }, include: { board: { include: { company: true } } } });
  if (!col || col.board.company.userId !== userId) throw Object.assign(new Error('List not found'), { status: 404 });
  return col;
}

export async function ownCard(userId: string, cardId: string) {
  const card = await prisma.card.findFirst({ where: { id: cardId }, include: { column: { include: { board: { include: { company: true } } } } } });
  if (!card || card.column.board.company.userId !== userId) throw Object.assign(new Error('Card not found'), { status: 404 });
  return card;
}
