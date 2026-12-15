// ArguFight reader — consumer-viral (Supabase Postgres, snake_case schema).
// Connects via connection string. Active = users with a recent last_login_date;
// AI/bot users excluded via is_ai. Activation = created a debate.
import type { ProductReader, ReaderResult, ProductCredentials } from './index';
import type { UniversalMetrics, ReaderExtras } from '../types';
import { bucketDays } from './tableReader';
import { pgRead, isoDaysAgo } from './postgresClient';

const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const num = (v: unknown) => (v == null ? 0 : Number(v));
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const NOTAI = `(is_ai IS NOT TRUE)`;

export const argufightReader: ProductReader = async (creds: ProductCredentials): Promise<ReaderResult> => {
  const errors: string[] = [];
  const u: Partial<UniversalMetrics> = {};
  const a: Record<string, unknown> = {};
  const x: ReaderExtras = { health: [], events: [], facts: [] };
  const d1 = isoDaysAgo(1), d7 = isoDaysAgo(7), d28 = isoDaysAgo(28), d56 = isoDaysAgo(56);

  try {
    await pgRead(creds.connectionString!, async (q) => {
      const one = async (sql: string, params: unknown[] = []) => num((await q(sql, params))[0]?.n);

      // signups (exclude AI users)
      const s7 = await one(`SELECT count(*) n FROM "users" WHERE ${NOTAI} AND "created_at">=$1`, [d7]);
      const s28 = await one(`SELECT count(*) n FROM "users" WHERE ${NOTAI} AND "created_at">=$1`, [d28]);
      const sPrev = await one(`SELECT count(*) n FROM "users" WHERE ${NOTAI} AND "created_at">=$1 AND "created_at"<$2`, [d56, d28]);
      u.signups7d = s7; u.signups28d = s28;
      u.signupsTrendPct = sPrev ? r1(((s28 - sPrev) / sPrev) * 100) : null;
      u.funnelSampleSize = s28;

      // active = distinct users with a login session in window (last_login_date is unused)
      const dau = await one(`SELECT count(DISTINCT "user_id") n FROM "sessions" WHERE "created_at">=$1`, [d1]);
      const wau = await one(`SELECT count(DISTINCT "user_id") n FROM "sessions" WHERE "created_at">=$1`, [d7]);
      const mau = await one(`SELECT count(DISTINCT "user_id") n FROM "sessions" WHERE "created_at">=$1`, [d28]);
      u.dau = dau; u.wau = wau; u.mau = mau;
      u.stickiness = mau ? r3(dau / mau) : null;

      // retention proxy: last-28d signups who have a session in last 7d
      if (s28) {
        const ret = await one(
          `SELECT count(DISTINCT u.id) n FROM "users" u JOIN "sessions" s ON s."user_id"=u.id
           WHERE ${NOTAI} AND u."created_at">=$1 AND s."created_at">=$2`,
          [d28, d7],
        );
        u.retentionProxy = r3(ret / s28);
      }

      // paying = ACTIVE subscriptions on a non-free tier (most "ACTIVE" rows are FREE)
      u.payingUsers = await one(`SELECT count(DISTINCT "user_id") n FROM "user_subscriptions" WHERE status='ACTIVE' AND upper(tier)<>'FREE'`);
      u.mrr = null; // tier→price map not available

      // funnel: signup → created a debate within 28d cohort
      if (s28) {
        const activated = await one(
          `SELECT count(DISTINCT u.id) n FROM "users" u
           WHERE ${NOTAI} AND u."created_at">=$1
             AND EXISTS (SELECT 1 FROM "debates" d WHERE d."challenger_id"=u.id)`,
          [d28],
        );
        u.criticalStep = 'signup→first_debate';
        u.criticalConversion = r3(activated / s28);
      }

      // viral signal: users referred in last 28d
      const referred = await one(`SELECT count(*) n FROM "users" WHERE "referred_at">=$1`, [d28]).catch(() => 0);
      a.referrals28d = referred;
      a.inviteRate = s28 ? r3(referred / s28) : null;
      a.appStoreRating = null;
      a.ratingTrend = null;
      a.seasonalPeak = null;

      // sessions per active user (7d)
      const sess7 = await one(`SELECT count(*) n FROM "sessions" WHERE "created_at">=$1`, [d7]).catch(() => 0);
      a.sessionsPerUser = wau ? r1(sess7 / wau) : null;
      x.activeYesterday = dau;

      // ---- HQ extras ----
      // Daily signups, last 30 complete UTC days.
      try {
        const start = isoDaysAgo(30), end = isoDaysAgo(0);
        const rows = await q(
          `SELECT to_char(date_trunc('day', "created_at" AT TIME ZONE 'UTC'), 'YYYY-MM-DD') d, count(*) n
             FROM "users" WHERE ${NOTAI} AND "created_at">=$1 AND "created_at"<$2 GROUP BY 1`,
          [start, end],
        );
        x.daily = { label: 'Signups', values: bucketDays(rows.map((r) => [String(r.d), num(r.n)]), new Date(start), 30), endsOn: d1.slice(0, 10) };
      } catch (e) { errors.push(`daily: ${msg(e)}`); }

      // Coin sales at package list price, same rule as lib/coins/coin-revenue.ts.
      try {
        const rev = await q(
          `SELECT coalesce(sum(CASE metadata->>'packageId'
                    WHEN 'starter' THEN 4.99 WHEN 'small' THEN 9.99 WHEN 'medium' THEN 19.99
                    WHEN 'large' THEN 49.99 WHEN 'xl' THEN 99.99 WHEN 'mega' THEN 199.99
                    ELSE coalesce((metadata->>'amountTotalCents')::numeric / 100, 0) END), 0) usd,
                  count(*) n, count(DISTINCT "user_id") buyers
             FROM "coin_transactions" WHERE type='COIN_PURCHASE' AND "created_at">=$1`,
          [isoDaysAgo(30)],
        );
        x.revenue30d = Math.round(Number(rev[0]?.usd || 0) * 100) / 100;
        u.revenue28d = x.revenue30d;
        x.facts!.push(['Coin sales, 30 days', `$${x.revenue30d.toFixed(2)} from ${num(rev[0]?.buyers)} buyer${num(rev[0]?.buyers) === 1 ? '' : 's'}`]);
      } catch (e) { errors.push(`revenue: ${msg(e)}`); }

      // Scheduled jobs: failed runs in the last 24 h, from its own cron log.
      try {
        const fails = await q(
          `SELECT "cron_name" name, count(*) n, min("started_at") first
             FROM "cron_run_logs" WHERE ok = false AND "started_at" >= now() - interval '24 hours'
            GROUP BY 1 ORDER BY 2 DESC`,
        );
        const total = fails.reduce((s, r) => s + num(r.n), 0);
        x.health!.push({
          key: 'cron',
          label: 'Scheduled jobs',
          state: total === 0 ? 'ok' : total >= 5 ? 'bad' : 'warn',
          detail: total === 0 ? 'No failed runs in 24 hours' : `${total} failed run${total === 1 ? '' : 's'} in 24 hours: ${fails.slice(0, 3).map((r) => r.name).join(', ')}`,
          since: fails[0]?.first ? new Date(String(fails[0].first)).toISOString() : null,
          value: total,
        });
      } catch (e) { errors.push(`cron log: ${msg(e)}`); }

      // Probes (every 5 minutes) that failed in the last hour.
      try {
        const bad = await q(
          `SELECT "probe_name" name, count(*) n FROM "system_probe_runs"
            WHERE "ran_at" >= now() - interval '1 hour' AND lower(status) NOT IN ('ok','pass','passed','healthy','success')
            GROUP BY 1`,
        );
        x.health!.push({
          key: 'probes',
          label: 'Probes',
          state: bad.length === 0 ? 'ok' : 'bad',
          detail: bad.length === 0 ? 'All passing in the last hour' : `Failing: ${bad.map((r) => r.name).join(', ')}`,
          value: bad.length,
        });
      } catch (e) { errors.push(`probes: ${msg(e)}`); }

      // Data invariants with violations nobody has acknowledged (last 24 h).
      try {
        const inv = await q(
          `SELECT "invariant_name" name, max("violation_count") n FROM "invariant_violations"
            WHERE acknowledged = false AND "ran_at" >= now() - interval '24 hours' AND "violation_count" > 0
            GROUP BY 1`,
        );
        x.health!.push({
          key: 'invariants',
          label: 'Data checks',
          state: inv.length === 0 ? 'ok' : 'warn',
          detail: inv.length === 0 ? 'No open violations' : `${inv.length} open: ${inv.slice(0, 3).map((r) => r.name).join(', ')}`,
          value: inv.length,
        });
      } catch (e) { errors.push(`invariants: ${msg(e)}`); }

      // 30-day retention exactly as the admin's funding metrics read it: the
      // newest weekly snapshot at least 37 days old (stored as a percent).
      try {
        const kr = await q(
          `SELECT "d30_retention" v, "week_of" w FROM "weekly_kpi_snapshots"
            WHERE "d30_retention" >= 0 AND "week_of" <= now() - interval '37 days'
            ORDER BY "week_of" DESC LIMIT 1`,
        );
        if (kr[0]) u.retentionD30 = Math.round(Number(kr[0].v) * 10) / 1000; // percent -> fraction
      } catch (e) { errors.push(`d30: ${msg(e)}`); }

      // Its own AI analyst's latest report (written daily at 05:45 UTC).
      try {
        const rep = await q(`SELECT created_at, health, report FROM analyst_reports ORDER BY created_at DESC LIMIT 1`);
        const r = rep[0];
        if (r) {
          const body = (typeof r.report === 'string' ? JSON.parse(r.report) : r.report) as Record<string, unknown>;
          const arr = (k: string) => (Array.isArray(body?.[k]) ? (body[k] as unknown[]).map(String).slice(0, 6) : []);
          x.selfReport = {
            at: new Date(String(r.created_at)).toISOString(),
            health: String(r.health),
            headline: String(body?.headline ?? ''),
            concerns: arr('concerns'),
            positives: arr('positives'),
            recommendations: arr('recommendations'),
          };
        }
      } catch { /* analyst table is optional */ }
    });
  } catch (e) {
    errors.push(`argufight: ${msg(e)}`);
  }

  return {
    universal: u,
    archetype: a,
    definitions: {
      activeUser: 'Distinct users with a session in the window.',
      signup: 'users row by created_at, is_ai not true.',
      payingUsers: 'user_subscriptions with status=ACTIVE.',
      criticalStep: 'signup (last 28d) → created ≥1 debate as challenger.',
    },
    status: errors.length >= 3 ? 'error' : 'live',
    errors,
    extras: x,
  };
};
