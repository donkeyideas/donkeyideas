-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "totpSecret" TEXT,
    "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_players" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "playerName" TEXT NOT NULL,
    "email" TEXT,
    "platform" TEXT NOT NULL DEFAULT 'unknown',
    "appVersion" TEXT,
    "deviceModel" TEXT,
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "coins" INTEGER NOT NULL DEFAULT 1000,
    "totalSpent" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "totalRaces" INTEGER NOT NULL DEFAULT 0,
    "totalWins" INTEGER NOT NULL DEFAULT 0,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "bestStreak" INTEGER NOT NULL DEFAULT 0,
    "dailyStreak" INTEGER NOT NULL DEFAULT 1,
    "passLevel" INTEGER NOT NULL DEFAULT 1,
    "passXp" INTEGER NOT NULL DEFAULT 0,
    "passTier" TEXT NOT NULL DEFAULT 'free',
    "status" TEXT NOT NULL DEFAULT 'active',
    "banReason" TEXT,
    "bannedAt" TIMESTAMP(3),
    "bannedBy" TEXT,
    "flagReason" TEXT,
    "lastActiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pushToken" TEXT,
    "pushTokenPlatform" TEXT,
    "pushTokenUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_player_sessions" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_player_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_app_sessions" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "durationSecs" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_app_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_race_records" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "courseTheme" TEXT NOT NULL,
    "gameMode" TEXT NOT NULL,
    "finishOrder" JSONB NOT NULL,
    "playerPickId" TEXT,
    "betAmount" INTEGER NOT NULL DEFAULT 0,
    "payout" INTEGER NOT NULL DEFAULT 0,
    "playerPlacement" INTEGER NOT NULL DEFAULT 0,
    "won" BOOLEAN NOT NULL DEFAULT false,
    "winnerTime" DECIMAL(65,30),
    "modeContext" JSONB,
    "racedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_race_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_bet_records" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "marbleId" TEXT NOT NULL,
    "betAmount" INTEGER NOT NULL,
    "odds" DECIMAL(65,30) NOT NULL,
    "payout" INTEGER NOT NULL DEFAULT 0,
    "won" BOOLEAN NOT NULL DEFAULT false,
    "placement" INTEGER NOT NULL DEFAULT 0,
    "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_bet_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_coin_transactions" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "balance" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "adminId" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_coin_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_purchases" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "priceUsd" DECIMAL(65,30) NOT NULL,
    "coinsGranted" INTEGER NOT NULL DEFAULT 0,
    "platform" TEXT NOT NULL,
    "storeTransactionId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "refundedAt" TIMESTAMP(3),
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_player_season_progress" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "seasonNumber" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "franchiseMarbleId" TEXT,
    "racesCompleted" INTEGER NOT NULL DEFAULT 0,
    "betsPlaced" INTEGER NOT NULL DEFAULT 0,
    "betsWon" INTEGER NOT NULL DEFAULT 0,
    "coinsWagered" INTEGER NOT NULL DEFAULT 0,
    "coinsPaid" INTEGER NOT NULL DEFAULT 0,
    "playoffReached" BOOLEAN NOT NULL DEFAULT false,
    "playoffSeed" INTEGER,
    "playoffResult" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_player_season_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_config" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "game_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_kpi_entries" (
    "id" TEXT NOT NULL,
    "weekOf" TIMESTAMP(3) NOT NULL,
    "dau" INTEGER NOT NULL,
    "d1Retention" DOUBLE PRECISION NOT NULL,
    "d7Retention" DOUBLE PRECISION NOT NULL,
    "d30Retention" DOUBLE PRECISION NOT NULL,
    "sessionsPerDau" DOUBLE PRECISION NOT NULL,
    "avgSessionSecs" INTEGER NOT NULL,
    "arpdau" DOUBLE PRECISION NOT NULL,
    "rating" DOUBLE PRECISION NOT NULL,
    "crashRate" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_kpi_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" TEXT NOT NULL,
    "ticketNumber" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "playerName" TEXT NOT NULL,
    "playerEmail" TEXT,
    "platform" TEXT NOT NULL DEFAULT 'unknown',
    "subject" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'low',
    "status" TEXT NOT NULL DEFAULT 'open',
    "assignedTo" TEXT,
    "resolution" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_messages" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "authorType" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aso_keywords" (
    "id" TEXT NOT NULL,
    "store" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "rank" INTEGER,
    "volume" TEXT,
    "difficulty" INTEGER NOT NULL DEFAULT 0,
    "kei" INTEGER NOT NULL DEFAULT 0,
    "topCompetitor" TEXT,
    "relevance" INTEGER NOT NULL DEFAULT 0,
    "intent" TEXT NOT NULL DEFAULT 'informational',
    "delta7d" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aso_keywords_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aso_store_snapshots" (
    "id" TEXT NOT NULL,
    "store" TEXT NOT NULL,
    "rating" DECIMAL(65,30),
    "reviews" INTEGER NOT NULL DEFAULT 0,
    "installs" TEXT,
    "version" TEXT,
    "lastUpdated" TEXT,
    "genre" TEXT,
    "developer" TEXT,
    "rawData" JSONB,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aso_store_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_announcements" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'info',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "targetSegment" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generated_decks" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "shareToken" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "html" TEXT NOT NULL,
    "dataSnapshot" JSONB NOT NULL,
    "generatedBy" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generated_decks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_announcement_deliveries" (
    "id" TEXT NOT NULL,
    "announcementId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'expo',
    "token" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "providerMessageId" TEXT,
    "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" TIMESTAMP(3),

    CONSTRAINT "game_announcement_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_promos" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "multiplier" DECIMAL(65,30) NOT NULL DEFAULT 1.0,
    "config" JSONB,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_promos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_admob_daily_metrics" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "platform" TEXT NOT NULL,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "earningsUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "ecpmUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "matchRate" DOUBLE PRECISION,
    "showRate" DOUBLE PRECISION,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_admob_daily_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_messages" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'info',
    "coinsAttached" INTEGER NOT NULL DEFAULT 0,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_ab_tests" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "variants" JSONB NOT NULL,
    "targetMetric" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "trafficPct" INTEGER NOT NULL DEFAULT 100,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "results" JSONB,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_ab_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_ab_test_assignments" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_ab_test_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_tournament_schedules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "entryFee" INTEGER NOT NULL DEFAULT 0,
    "prizePool" INTEGER NOT NULL DEFAULT 0,
    "marbleIds" JSONB,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "recurring" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_tournament_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_api_logs" (
    "id" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL,
    "responseTime" INTEGER NOT NULL,
    "error" TEXT,
    "playerId" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_api_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE UNIQUE INDEX "game_players_deviceId_key" ON "game_players"("deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "game_players_email_key" ON "game_players"("email");

-- CreateIndex
CREATE INDEX "game_players_status_idx" ON "game_players"("status");

-- CreateIndex
CREATE INDEX "game_players_lastActiveAt_idx" ON "game_players"("lastActiveAt");

-- CreateIndex
CREATE INDEX "game_players_createdAt_idx" ON "game_players"("createdAt");

-- CreateIndex
CREATE INDEX "game_players_coins_idx" ON "game_players"("coins");

-- CreateIndex
CREATE INDEX "game_players_pushToken_idx" ON "game_players"("pushToken");

-- CreateIndex
CREATE INDEX "game_players_country_idx" ON "game_players"("country");

-- CreateIndex
CREATE UNIQUE INDEX "game_player_sessions_token_key" ON "game_player_sessions"("token");

-- CreateIndex
CREATE INDEX "game_player_sessions_playerId_idx" ON "game_player_sessions"("playerId");

-- CreateIndex
CREATE INDEX "game_app_sessions_playerId_createdAt_idx" ON "game_app_sessions"("playerId", "createdAt");

-- CreateIndex
CREATE INDEX "game_app_sessions_createdAt_idx" ON "game_app_sessions"("createdAt");

-- CreateIndex
CREATE INDEX "game_race_records_playerId_racedAt_idx" ON "game_race_records"("playerId", "racedAt");

-- CreateIndex
CREATE INDEX "game_race_records_racedAt_idx" ON "game_race_records"("racedAt");

-- CreateIndex
CREATE INDEX "game_race_records_gameMode_idx" ON "game_race_records"("gameMode");

-- CreateIndex
CREATE INDEX "game_race_records_courseId_idx" ON "game_race_records"("courseId");

-- CreateIndex
CREATE INDEX "game_bet_records_playerId_placedAt_idx" ON "game_bet_records"("playerId", "placedAt");

-- CreateIndex
CREATE INDEX "game_bet_records_marbleId_idx" ON "game_bet_records"("marbleId");

-- CreateIndex
CREATE INDEX "game_bet_records_placedAt_idx" ON "game_bet_records"("placedAt");

-- CreateIndex
CREATE UNIQUE INDEX "game_coin_transactions_idempotencyKey_key" ON "game_coin_transactions"("idempotencyKey");

-- CreateIndex
CREATE INDEX "game_coin_transactions_playerId_createdAt_idx" ON "game_coin_transactions"("playerId", "createdAt");

-- CreateIndex
CREATE INDEX "game_coin_transactions_type_createdAt_idx" ON "game_coin_transactions"("type", "createdAt");

-- CreateIndex
CREATE INDEX "game_coin_transactions_createdAt_idx" ON "game_coin_transactions"("createdAt");

-- CreateIndex
CREATE INDEX "game_purchases_playerId_purchasedAt_idx" ON "game_purchases"("playerId", "purchasedAt");

-- CreateIndex
CREATE INDEX "game_purchases_purchasedAt_idx" ON "game_purchases"("purchasedAt");

-- CreateIndex
CREATE INDEX "game_purchases_status_idx" ON "game_purchases"("status");

-- CreateIndex
CREATE UNIQUE INDEX "game_purchases_storeTransactionId_key" ON "game_purchases"("storeTransactionId");

-- CreateIndex
CREATE INDEX "game_player_season_progress_seasonNumber_idx" ON "game_player_season_progress"("seasonNumber");

-- CreateIndex
CREATE UNIQUE INDEX "game_player_season_progress_playerId_seasonNumber_key" ON "game_player_season_progress"("playerId", "seasonNumber");

-- CreateIndex
CREATE UNIQUE INDEX "game_config_key_key" ON "game_config"("key");

-- CreateIndex
CREATE UNIQUE INDEX "game_kpi_entries_weekOf_key" ON "game_kpi_entries"("weekOf");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_ticketNumber_key" ON "support_tickets"("ticketNumber");

-- CreateIndex
CREATE INDEX "support_tickets_playerId_idx" ON "support_tickets"("playerId");

-- CreateIndex
CREATE INDEX "support_tickets_status_idx" ON "support_tickets"("status");

-- CreateIndex
CREATE INDEX "support_tickets_priority_idx" ON "support_tickets"("priority");

-- CreateIndex
CREATE INDEX "support_tickets_createdAt_idx" ON "support_tickets"("createdAt");

-- CreateIndex
CREATE INDEX "ticket_messages_ticketId_idx" ON "ticket_messages"("ticketId");

-- CreateIndex
CREATE INDEX "aso_keywords_store_idx" ON "aso_keywords"("store");

-- CreateIndex
CREATE UNIQUE INDEX "aso_keywords_store_keyword_key" ON "aso_keywords"("store", "keyword");

-- CreateIndex
CREATE INDEX "aso_store_snapshots_store_fetchedAt_idx" ON "aso_store_snapshots"("store", "fetchedAt");

-- CreateIndex
CREATE INDEX "game_announcements_active_startDate_endDate_idx" ON "game_announcements"("active", "startDate", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "generated_decks_shareToken_key" ON "generated_decks"("shareToken");

-- CreateIndex
CREATE INDEX "generated_decks_type_generatedAt_idx" ON "generated_decks"("type", "generatedAt" DESC);

-- CreateIndex
CREATE INDEX "game_announcement_deliveries_announcementId_platform_status_idx" ON "game_announcement_deliveries"("announcementId", "platform", "status");

-- CreateIndex
CREATE INDEX "game_announcement_deliveries_playerId_idx" ON "game_announcement_deliveries"("playerId");

-- CreateIndex
CREATE INDEX "game_announcement_deliveries_attemptedAt_idx" ON "game_announcement_deliveries"("attemptedAt");

-- CreateIndex
CREATE INDEX "game_promos_active_startDate_endDate_idx" ON "game_promos"("active", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "game_admob_daily_metrics_date_idx" ON "game_admob_daily_metrics"("date");

-- CreateIndex
CREATE UNIQUE INDEX "game_admob_daily_metrics_date_platform_key" ON "game_admob_daily_metrics"("date", "platform");

-- CreateIndex
CREATE INDEX "game_messages_playerId_read_idx" ON "game_messages"("playerId", "read");

-- CreateIndex
CREATE INDEX "game_ab_test_assignments_playerId_idx" ON "game_ab_test_assignments"("playerId");

-- CreateIndex
CREATE UNIQUE INDEX "game_ab_test_assignments_testId_playerId_key" ON "game_ab_test_assignments"("testId", "playerId");

-- CreateIndex
CREATE INDEX "game_tournament_schedules_active_startDate_idx" ON "game_tournament_schedules"("active", "startDate");

-- CreateIndex
CREATE INDEX "game_api_logs_createdAt_idx" ON "game_api_logs"("createdAt");

-- CreateIndex
CREATE INDEX "game_api_logs_statusCode_createdAt_idx" ON "game_api_logs"("statusCode", "createdAt");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_player_sessions" ADD CONSTRAINT "game_player_sessions_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_app_sessions" ADD CONSTRAINT "game_app_sessions_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_race_records" ADD CONSTRAINT "game_race_records_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_bet_records" ADD CONSTRAINT "game_bet_records_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_coin_transactions" ADD CONSTRAINT "game_coin_transactions_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_purchases" ADD CONSTRAINT "game_purchases_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_player_season_progress" ADD CONSTRAINT "game_player_season_progress_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_messages" ADD CONSTRAINT "ticket_messages_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_announcement_deliveries" ADD CONSTRAINT "game_announcement_deliveries_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "game_announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_announcement_deliveries" ADD CONSTRAINT "game_announcement_deliveries_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_messages" ADD CONSTRAINT "game_messages_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "game_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_ab_test_assignments" ADD CONSTRAINT "game_ab_test_assignments_testId_fkey" FOREIGN KEY ("testId") REFERENCES "game_ab_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

