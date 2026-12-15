// HQ is owner-only: every route goes through the admin allowlist (ADMIN_EMAILS).
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@donkey-ideas/database';
import { getTokenFromRequest, requireAdmin } from '@/lib/auth';

export async function hqOwner(request: NextRequest) {
  const cookieStore = await cookies();
  const token = getTokenFromRequest(request, cookieStore.get('auth-token')?.value);
  if (!token) return null;
  return requireAdmin(token);
}

export const denied = () => NextResponse.json({ error: { message: 'Not allowed' } }, { status: 403 });

/** The owner the scheduled runs act for (no session on a cron call). */
export async function cronOwner() {
  const email =
    process.env.PORTFOLIO_OWNER_EMAIL ||
    process.env.WIDGET_OWNER_EMAIL ||
    (process.env.ADMIN_EMAILS || '').split(',')[0]?.trim() ||
    'info@donkeyideas.com';
  return prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
}
