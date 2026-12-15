import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@donkey-ideas/database';
import { getUserByToken } from '@/lib/auth';
import { logActivity } from '@/lib/activity-logger';
import { loadBoard, boardFor, ownCard, ownColumn, LABEL_COLORS } from '@/lib/hq/board';

export const dynamic = 'force-dynamic';

// GET  /api/hq/board          the Donkey Ideas board with HQ extras
// POST /api/hq/board {op,...}  one change; returns the updated board
// Same owner check as the classic board routes (the company's userId).

async function currentUser() {
  const token = (await cookies()).get('auth-token')?.value;
  return token ? getUserByToken(token) : null;
}

const fail = (message: string, status = 400) => NextResponse.json({ error: { message } }, { status });

export async function GET() {
  const user = await currentUser();
  if (!user) return fail('Not authenticated', 401);
  try {
    const board = await loadBoard(user.id);
    if (!board) return fail('Create a company first: the board lives in your first company.', 404);
    return NextResponse.json(board);
  } catch (e: any) {
    return fail(e?.message || 'Failed to load the board', 500);
  }
}

const checklistItem = z.object({ id: z.string().min(1), text: z.string().max(500), done: z.boolean() });
const Op = z.discriminatedUnion('op', [
  z.object({ op: z.literal('list.create'), name: z.string().trim().min(1).max(120) }),
  z.object({ op: z.literal('list.update'), id: z.string(), name: z.string().trim().min(1).max(120).optional(), archived: z.boolean().optional() }),
  z.object({ op: z.literal('list.delete'), id: z.string() }),
  z.object({ op: z.literal('card.create'), listId: z.string(), title: z.string().trim().min(1).max(500), top: z.boolean().optional() }),
  z.object({
    op: z.literal('card.update'),
    id: z.string(),
    title: z.string().trim().min(1).max(500).optional(),
    description: z.string().max(20000).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    dueAt: z.string().datetime().nullable().optional(),
    dueDone: z.boolean().optional(),
    checklist: z.array(checklistItem).max(100).optional(),
    archived: z.boolean().optional(),
  }),
  z.object({ op: z.literal('card.delete'), id: z.string() }),
  z.object({
    op: z.literal('order'),
    lists: z.array(z.string()).optional(),
    cards: z.array(z.object({ listId: z.string(), cardIds: z.array(z.string()) })).optional(),
  }),
  z.object({ op: z.literal('label.set'), name: z.string().trim().min(1).max(40), color: z.enum(LABEL_COLORS) }),
]);

export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return fail('Not authenticated', 401);
  let body: z.infer<typeof Op>;
  try {
    body = Op.parse(await request.json());
  } catch (e: any) {
    return fail(e?.errors?.[0]?.message || 'Invalid request');
  }

  try {
    const board = await boardFor(user.id);
    if (!board) return fail('Create a company first: the board lives in your first company.', 404);
    const needsExtras = () => fail('Run the board SQL (docs/hq/sql/03-board.sql) to turn on due dates, checklists, archive and label colors.', 409);

    switch (body.op) {
      case 'list.create': {
        const last = await prisma.column.findFirst({ where: { boardId: board.id }, orderBy: { position: 'desc' } });
        const col = await prisma.column.create({ data: { boardId: board.id, name: body.name, position: (last?.position ?? -1) + 1 } });
        await logActivity(user.id, board.companyId, 'create', 'column', col.id, { name: col.name }).catch(() => {});
        break;
      }
      case 'list.update': {
        await ownColumn(user.id, body.id);
        if (body.name) await prisma.column.update({ where: { id: body.id }, data: { name: body.name } });
        if (body.archived !== undefined) {
          try {
            await prisma.hqColumnMeta.upsert({
              where: { columnId: body.id },
              create: { columnId: body.id, archivedAt: body.archived ? new Date() : null },
              update: { archivedAt: body.archived ? new Date() : null },
            });
          } catch { return needsExtras(); }
        }
        break;
      }
      case 'list.delete': {
        await ownColumn(user.id, body.id);
        const meta = await prisma.hqColumnMeta.findUnique({ where: { columnId: body.id } }).catch(() => null);
        const count = await prisma.card.count({ where: { columnId: body.id } });
        if (count > 0 && !meta?.archivedAt) return fail('Archive the list first. Lists with cards are deleted from the archive.');
        await prisma.column.delete({ where: { id: body.id } });
        await logActivity(user.id, board.companyId, 'delete', 'column', body.id).catch(() => {});
        break;
      }
      case 'card.create': {
        await ownColumn(user.id, body.listId);
        let position: number;
        if (body.top) {
          await prisma.card.updateMany({ where: { columnId: body.listId }, data: { position: { increment: 1 } } });
          position = 0;
        } else {
          const last = await prisma.card.findFirst({ where: { columnId: body.listId }, orderBy: { position: 'desc' } });
          position = (last?.position ?? -1) + 1;
        }
        const card = await prisma.card.create({ data: { columnId: body.listId, title: body.title, position, tags: [] } });
        await logActivity(user.id, board.companyId, 'create', 'card', card.id, { title: card.title }).catch(() => {});
        break;
      }
      case 'card.update': {
        const before = await ownCard(user.id, body.id);
        const core: Record<string, unknown> = {};
        if (body.title !== undefined) core.title = body.title;
        if (body.description !== undefined) core.description = body.description;
        if (body.tags !== undefined) core.tags = body.tags;
        if (Object.keys(core).length) await prisma.card.update({ where: { id: body.id }, data: core });
        const meta: Record<string, unknown> = {};
        if (body.dueAt !== undefined) meta.dueAt = body.dueAt ? new Date(body.dueAt) : null;
        if (body.dueDone !== undefined) meta.dueDone = body.dueDone;
        if (body.checklist !== undefined) meta.checklist = body.checklist;
        if (body.archived !== undefined) meta.archivedAt = body.archived ? new Date() : null;
        if (Object.keys(meta).length) {
          try {
            await prisma.hqCardMeta.upsert({ where: { cardId: body.id }, create: { cardId: body.id, ...meta }, update: meta });
          } catch { return needsExtras(); }
        }
        if (body.archived !== undefined) {
          await logActivity(user.id, board.companyId, body.archived ? 'archive' : 'restore', 'card', body.id, { title: before.title }).catch(() => {});
        } else if (body.title && body.title !== before.title) {
          await logActivity(user.id, board.companyId, 'update', 'card', body.id, { before: { title: before.title }, after: { title: body.title } }).catch(() => {});
        }
        break;
      }
      case 'card.delete': {
        const card = await ownCard(user.id, body.id);
        const meta = await prisma.hqCardMeta.findUnique({ where: { cardId: body.id } }).catch(() => null);
        if (!meta?.archivedAt) return fail('Archive the card first. Cards are deleted from the archive.');
        await prisma.card.delete({ where: { id: body.id } });
        await logActivity(user.id, board.companyId, 'delete', 'card', body.id, { title: card.title }).catch(() => {});
        break;
      }
      case 'order': {
        // Every id must belong to this board.
        const cols = await prisma.column.findMany({ where: { boardId: board.id }, select: { id: true } });
        const colIds = new Set(cols.map((c) => c.id));
        const cardIds = (body.cards || []).flatMap((g) => g.cardIds);
        const cards = cardIds.length ? await prisma.card.findMany({ where: { id: { in: cardIds } }, select: { id: true, columnId: true } }) : [];
        if ((body.lists || []).some((id) => !colIds.has(id)) || (body.cards || []).some((g) => !colIds.has(g.listId)) || cards.length !== new Set(cardIds).size || cards.some((c) => !colIds.has(c.columnId))) {
          return fail('That list or card is not on this board.', 404);
        }
        await prisma.$transaction([
          ...(body.lists || []).map((id, i) => prisma.column.update({ where: { id }, data: { position: i } })),
          ...(body.cards || []).flatMap((g) => g.cardIds.map((id, i) => prisma.card.update({ where: { id }, data: { columnId: g.listId, position: i } }))),
        ]);
        break;
      }
      case 'label.set': {
        try {
          await prisma.hqBoardLabel.upsert({
            where: { boardId_name: { boardId: board.id, name: body.name } },
            create: { boardId: board.id, name: body.name, color: body.color },
            update: { color: body.color },
          });
        } catch { return needsExtras(); }
        break;
      }
    }

    return NextResponse.json(await loadBoard(user.id));
  } catch (e: any) {
    return fail(e?.message || 'Failed to save', e?.status || 500);
  }
}
