// Standalone Prisma client for the Donkey Marble Racing game database.
// Import this (instead of @donkey-ideas/database) from marble-admin and the
// game API routes once they're repointed at the game DB.
//
//   import { prisma } from '@donkey-ideas/game-database';
//
// Connects via GAME_DATABASE_URL. Singleton to avoid exhausting serverless
// connections across hot-reloaded/warm lambdas.

import { PrismaClient } from './generated/client';

const globalForGamePrisma = globalThis as unknown as {
  gamePrisma?: PrismaClient;
};

export const prisma =
  globalForGamePrisma.gamePrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForGamePrisma.gamePrisma = prisma;
}

export * from './generated/client';
