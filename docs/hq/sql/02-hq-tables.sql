-- HQ tables in the Donkey Ideas dashboard database (Supabase project
-- Donkey.Ideas.v.3, the one the dashboard's DATABASE_URL points at).
-- Run once in the SQL editor. Safe to run again.
--
-- HQ keeps everything in its own two tables and never writes to your existing
-- tables (finances, companies, the June Portfolio Agent's portfolio_briefings).
--
-- This version also undoes the first version of this file: it moves the
-- "report" column back out of portfolio_briefings, and removes the read-only
-- login hq_reader from this database (it belongs in product databases only).

-- 1. Done / snoozed items.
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

-- 2. One saved HQ report per day.
CREATE TABLE IF NOT EXISTS "hq_reports" (
  "id"         TEXT NOT NULL,
  "userId"     TEXT NOT NULL,
  "date"       DATE NOT NULL,
  "runAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "kind"       TEXT NOT NULL DEFAULT 'manual',
  "model"      TEXT,
  "tokensUsed" INTEGER,
  "cost"       DECIMAL(65,30) DEFAULT 0,
  "report"     JSONB NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL,
  CONSTRAINT "hq_reports_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "hq_reports_userId_date_key" ON "hq_reports"("userId", "date");
CREATE INDEX IF NOT EXISTS "hq_reports_userId_runAt_idx" ON "hq_reports"("userId", "runAt");
DO $$ BEGIN
  ALTER TABLE "hq_reports" ADD CONSTRAINT "hq_reports_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Put portfolio_briefings back as it was. If the first HQ version already
--    ran, its reports move to hq_reports, and days that only HQ wrote are
--    removed so the Portfolio Agent page shows only its own runs again.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'portfolio_briefings' AND column_name = 'report') THEN
    EXECUTE $q$
      INSERT INTO "hq_reports" ("id", "userId", "date", "runAt", "kind", "model", "tokensUsed", "cost", "report", "createdAt", "updatedAt")
      SELECT "id", "userId", "date", "runAt",
             CASE WHEN "trigger" IN ('morning', 'refresh', 'weekly') THEN "trigger" ELSE 'manual' END,
             CASE WHEN "model" LIKE 'claude%' THEN "model" END,
             "tokensUsed", "cost", "report", "createdAt", CURRENT_TIMESTAMP
        FROM "portfolio_briefings" WHERE "report" IS NOT NULL
      ON CONFLICT DO NOTHING
    $q$;
    EXECUTE $q$
      DELETE FROM "portfolio_briefings"
       WHERE "report" IS NOT NULL AND ("model" = 'none' OR "model" LIKE 'claude%')
    $q$;
    ALTER TABLE "portfolio_briefings" DROP COLUMN "report";
  END IF;
END $$;

-- 4. Remove the read-only login from this database, if it was created here.
DO $$ DECLARE r record; BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hq_reader') THEN
    FOR r IN SELECT schemaname, tablename FROM pg_policies WHERE policyname = 'hq_reader_select' LOOP
      EXECUTE format('DROP POLICY hq_reader_select ON %I.%I', r.schemaname, r.tablename);
    END LOOP;
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE SELECT ON TABLES FROM hq_reader';
    EXECUTE 'REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM hq_reader';
    EXECUTE 'REVOKE USAGE ON SCHEMA public FROM hq_reader';
    EXECUTE format('REVOKE CONNECT ON DATABASE %I FROM hq_reader', current_database());
    EXECUTE 'DROP ROLE hq_reader';
  END IF;
END $$;

-- Check. Expected: hq_tables 2, report_column_left 0, hq_reader_here 0.
SELECT
  (SELECT count(*) FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN ('hq_reports', 'hq_item_states')) AS hq_tables,
  (SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'portfolio_briefings' AND column_name = 'report') AS report_column_left,
  (SELECT count(*) FROM pg_roles WHERE rolname = 'hq_reader') AS hq_reader_here,
  (SELECT count(*) FROM "hq_reports") AS hq_reports_saved;
