-- HQ tables in the Donkey Ideas dashboard database (the Supabase project the
-- dashboard's DATABASE_URL points at). Run once in the SQL editor.
-- Matches packages/database/prisma/schema.prisma (PortfolioBriefing, HqItemState),
-- so `prisma db push` afterwards finds nothing to change. Safe to run again.

-- 1. Daily briefings. Created in June for the Portfolio Agent; created here
--    if that migration was never pushed.
CREATE TABLE IF NOT EXISTS "portfolio_briefings" (
  "id"               TEXT NOT NULL,
  "userId"           TEXT NOT NULL,
  "date"             DATE NOT NULL,
  "runAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "products"         JSONB NOT NULL,
  "headline"         TEXT NOT NULL,
  "narrative"        TEXT NOT NULL,
  "quietlyBroken"    JSONB NOT NULL,
  "zoneCounts"       JSONB NOT NULL,
  "beaconsReachable" INTEGER NOT NULL DEFAULT 0,
  "beaconsTotal"     INTEGER NOT NULL DEFAULT 0,
  "tokensUsed"       INTEGER,
  "cost"             DECIMAL(65,30) DEFAULT 0,
  "model"            TEXT NOT NULL DEFAULT 'deepseek-chat',
  "trigger"          TEXT NOT NULL DEFAULT 'manual',
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  CONSTRAINT "portfolio_briefings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "portfolio_briefings_userId_date_key" ON "portfolio_briefings"("userId", "date");
CREATE INDEX IF NOT EXISTS "portfolio_briefings_userId_runAt_idx" ON "portfolio_briefings"("userId", "runAt");
DO $$ BEGIN
  ALTER TABLE "portfolio_briefings" ADD CONSTRAINT "portfolio_briefings_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. New for HQ: the full report (items, project rows, feed, run log).
ALTER TABLE "portfolio_briefings" ADD COLUMN IF NOT EXISTS "report" JSONB;

-- 3. New for HQ: done / snoozed items.
CREATE TABLE IF NOT EXISTS "hq_item_states" (
  "id"        TEXT NOT NULL,
  "userId"    TEXT NOT NULL,
  "itemKey"   TEXT NOT NULL,
  "state"     TEXT NOT NULL,
  "until"     TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "hq_item_states_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "hq_item_states_userId_itemKey_key" ON "hq_item_states"("userId", "itemKey");
DO $$ BEGIN
  ALTER TABLE "hq_item_states" ADD CONSTRAINT "hq_item_states_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Check: both tables exist and the report column is there.
SELECT table_name, column_name FROM information_schema.columns
 WHERE table_name IN ('portfolio_briefings', 'hq_item_states') AND column_name IN ('report', 'itemKey');
