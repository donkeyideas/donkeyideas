import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@donkey-ideas/game-database';

// Always read fresh from the DB. Without this, Next.js statically caches this
// GET at build time, so admin economy changes (daily coin cap, bet tiers,
// rewards, feature flags, etc.) never reach the app until the next redeploy.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(_request: NextRequest) {
  try {
    const configs = await prisma.gameConfig.findMany();

    const grouped = configs.reduce(
      (acc, c) => {
        if (!acc[c.group]) acc[c.group] = {};
        acc[c.group][c.key] = c.value;
        return acc;
      },
      {} as Record<string, Record<string, string>>,
    );

    return NextResponse.json({ config: grouped });
  } catch (error: any) {
    console.error('Game config error:', error);
    return NextResponse.json(
      { error: { message: error.message || 'Failed to fetch config' } },
      { status: 500 },
    );
  }
}
