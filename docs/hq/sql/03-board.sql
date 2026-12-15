-- HQ Project Board extras in the Donkey Ideas dashboard database
-- (Supabase project Donkey.Ideas.v.3). Run once in the SQL editor. Safe to run again.
--
-- Adds three small tables next to the board tables. The classic tables
-- (boards, columns, cards) are not changed, so the classic Project Board
-- keeps working exactly as before.

-- Due date, checklist and archive for each card.
CREATE TABLE IF NOT EXISTS "hq_card_meta" (
  "cardId"     TEXT NOT NULL,
  "dueAt"      TIMESTAMP(3),
  "dueDone"    BOOLEAN NOT NULL DEFAULT false,
  "checklist"  JSONB NOT NULL DEFAULT '[]',
  "archivedAt" TIMESTAMP(3),
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hq_card_meta_pkey" PRIMARY KEY ("cardId")
);
DO $$ BEGIN
  ALTER TABLE "hq_card_meta" ADD CONSTRAINT "hq_card_meta_cardId_fkey"
    FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Archive for lists.
CREATE TABLE IF NOT EXISTS "hq_column_meta" (
  "columnId"   TEXT NOT NULL,
  "archivedAt" TIMESTAMP(3),
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hq_column_meta_pkey" PRIMARY KEY ("columnId")
);
DO $$ BEGIN
  ALTER TABLE "hq_column_meta" ADD CONSTRAINT "hq_column_meta_columnId_fkey"
    FOREIGN KEY ("columnId") REFERENCES "columns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Label colors, per board.
CREATE TABLE IF NOT EXISTS "hq_board_labels" (
  "boardId" TEXT NOT NULL,
  "name"    TEXT NOT NULL,
  "color"   TEXT NOT NULL,
  CONSTRAINT "hq_board_labels_pkey" PRIMARY KEY ("boardId", "name")
);
DO $$ BEGIN
  ALTER TABLE "hq_board_labels" ADD CONSTRAINT "hq_board_labels_boardId_fkey"
    FOREIGN KEY ("boardId") REFERENCES "boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Check. Expected: 3.
SELECT count(*) AS board_tables FROM information_schema.tables
 WHERE table_schema = 'public' AND table_name IN ('hq_card_meta', 'hq_column_meta', 'hq_board_labels');
