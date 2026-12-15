// Donkey Marble Racing reader. Backend is the "Donkey Racing" Supabase project
// (Prisma-managed, camelCase columns, timestamps without time zone in UTC):
// game_players(createdAt, lastActiveAt, status), game_app_sessions,
// game_purchases(priceUsd, status, refundedAt, purchasedAt),
// game_admob_daily_metrics(date, earningsUsd, syncedAt).
import type { ProductReader, ReaderResult, ProductCredentials } from './index';
import type { UniversalMetrics, ReaderExtras } from '../types';
import { isoDaysAgo } from './supabaseRest';
import { tableReader, closeReader } from './tableReader';

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const marbleReader: ProductReader = async (creds: ProductCredentials): Promise<ReaderResult> => {
  const errors: string[] = [];
  const u: Partial<UniversalMetrics> = {};
  const a: Record<string, unknown> = {};
  const x: ReaderExtras = { health: [], events: [], facts: [] };
  const db = tableReader(creds);
  const d0 = isoDaysAgo(0), d1 = isoDaysAgo(1), d7 = isoDaysAgo(7), d14 = isoDaysAgo(14), d28 = isoDaysAgo(28), d30 = isoDaysAgo(30);

  try {
    const [n7, nPrev7, n28] = await Promise.all([
      db.count('game_players', `createdAt=gte.${d7}&createdAt=lt.${d0}`),
      db.count('game_players', `createdAt=gte.${d14}&createdAt=lt.${d7}`),
      db.count('game_players', `createdAt=gte.${d28}&createdAt=lt.${d0}`),
    ]);
    u.installs28d = n28;
    u.signups7d = n7;
    u.signups28d = n28;
    u.signupsTrendPct = nPrev7 ? r1(((n7 - nPrev7) / nPrev7) * 100) : null;
    x.daily = { label: 'New players', values: await db.daily('game_players', 'createdAt', 30), endsOn: d1.slice(0, 10) };
  } catch (e) { errors.push(`players: ${msg(e)}`); }

  try {
    const [dau, wau, mau] = await Promise.all([
      db.count('game_players', `lastActiveAt=gte.${d1}`),
      db.count('game_players', `lastActiveAt=gte.${d7}`),
      db.count('game_players', `lastActiveAt=gte.${d28}`),
    ]);
    u.dau = dau; u.wau = wau; u.mau = mau;
    u.stickiness = mau ? r3(dau / mau) : null;
    x.activeYesterday = dau;
    if (u.signups28d) {
      const back = await db.count('game_players', `createdAt=gte.${d28}&lastActiveAt=gte.${d7}`);
      u.retentionProxy = r3(back / u.signups28d);
    }
  } catch (e) { errors.push(`active: ${msg(e)}`); }

  try {
    const [iap, ads] = await Promise.all([
      db.sum('game_purchases', 'priceUsd', `purchasedAt=gte.${d30}&refundedAt=is.null`),
      db.sum('game_admob_daily_metrics', 'earningsUsd', `date=gte.${d30.slice(0, 10)}`),
    ]);
    u.revenue28d = r2(iap + ads);
    x.revenue30d = r2(iap + ads);
    u.payingUsers = await db.distinctCount('game_purchases', 'playerId', `refundedAt=is.null`);
    x.facts!.push(['In-app, 30 days', `$${r2(iap).toFixed(2)}`], ['Ads, 30 days', `$${r2(ads).toFixed(2)}`]);
  } catch (e) { errors.push(`revenue: ${msg(e)}`); }

  try {
    const last = await db.rows('game_admob_daily_metrics', 'syncedAt', 'order=syncedAt.desc', 1);
    const at = last[0]?.syncedAt ? new Date(String(last[0].syncedAt)) : null;
    const hours = at ? (Date.now() - at.getTime()) / 3_600_000 : null;
    x.health!.push({
      key: 'admob-sync',
      label: 'Ad revenue sync',
      state: hours == null ? 'unknown' : hours > 60 ? 'warn' : 'ok',
      detail: hours == null ? 'Never synced'
        : hours < 48 ? `Last synced ${Math.round(hours)} h ago`
        : `Last synced ${at!.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' })}, ${Math.round(hours / 24)} days ago`,
      since: at ? at.toISOString() : null,
    });
  } catch (e) { errors.push(`admob: ${msg(e)}`); }

  await closeReader(db);
  return {
    universal: u,
    archetype: a,
    definitions: {
      signup: 'game_players.createdAt (one row per install).',
      activeUser: 'game_players.lastActiveAt within the window.',
      revenue: 'game_purchases.priceUsd not refunded + AdMob earningsUsd, last 30 days.',
    },
    status: errors.length >= 3 ? 'error' : 'live',
    errors,
    extras: x,
  };
};
