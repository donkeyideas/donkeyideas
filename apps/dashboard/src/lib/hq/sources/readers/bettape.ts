// Bet Tape reader (the "Betting Log" repo, TicketWatch / Parlay Cast).
// Supabase: profiles(plan free|pro, status, role, created_at, last_seen),
// tickets(placed epoch ms, result null = open, settled_at epoch ms),
// picks(res null = open, settled_at), waitlist(email, created_at).
// A pg_cron job calls the `grade` Edge Function every 5 minutes; if it stops,
// open tickets stop settling. That is the health check that matters here.
// Admin accounts (role = admin) are excluded from every user count.
import type { ProductReader, ReaderResult, ProductCredentials } from './index';
import type { UniversalMetrics, HealthCheck, ReaderExtras } from '../types';
import { isoDaysAgo } from './supabaseRest';
import { tableReader, closeReader } from './tableReader';

const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const NOT_ADMIN = 'role=neq.admin';

export const bettapeReader: ProductReader = async (creds: ProductCredentials): Promise<ReaderResult> => {
  const errors: string[] = [];
  const u: Partial<UniversalMetrics> = {};
  const a: Record<string, unknown> = {};
  const x: ReaderExtras = { health: [], events: [], facts: [] };
  const db = tableReader(creds);
  const d0 = isoDaysAgo(0), d1 = isoDaysAgo(1), d7 = isoDaysAgo(7), d14 = isoDaysAgo(14), d28 = isoDaysAgo(28);

  try {
    const [s7, sPrev7, s28] = await Promise.all([
      db.count('profiles', `created_at=gte.${d7}&created_at=lt.${d0}&${NOT_ADMIN}`),
      db.count('profiles', `created_at=gte.${d14}&created_at=lt.${d7}&${NOT_ADMIN}`),
      db.count('profiles', `created_at=gte.${d28}&created_at=lt.${d0}&${NOT_ADMIN}`),
    ]);
    u.signups7d = s7;
    u.signups28d = s28;
    u.signupsTrendPct = sPrev7 ? r1(((s7 - sPrev7) / sPrev7) * 100) : null;
    const values = await db.daily('profiles', 'created_at', 30, NOT_ADMIN);
    x.daily = { label: 'Signups', values, endsOn: d1.slice(0, 10) };
  } catch (e) { errors.push(`signups: ${msg(e)}`); }

  try {
    const [dau, wau, mau] = await Promise.all([
      db.count('profiles', `last_seen=gte.${d1}&${NOT_ADMIN}`),
      db.count('profiles', `last_seen=gte.${d7}&${NOT_ADMIN}`),
      db.count('profiles', `last_seen=gte.${d28}&${NOT_ADMIN}`),
    ]);
    u.dau = dau; u.wau = wau; u.mau = mau;
    u.stickiness = mau ? r3(dau / mau) : null;
    x.activeYesterday = dau;
  } catch (e) { errors.push(`active: ${msg(e)}`); }

  try {
    u.payingUsers = await db.count('profiles', `plan=eq.pro&status=eq.active&${NOT_ADMIN}`);
    u.mrr = null; // plan prices live in the store listings, not the database
    const total = await db.count('profiles', NOT_ADMIN);
    const wait = await db.count('waitlist');
    x.facts!.push(['Accounts', String(total)], ['Pro', String(u.payingUsers)], ['Waitlist', String(wait)]);
    a.waitlist = wait;
  } catch (e) { errors.push(`plans: ${msg(e)}`); }

  // Grader health needs epoch-ms arithmetic, so it only runs on the Postgres backend.
  if (db.sql) {
    try {
      const rows = await db.sql(`
        SELECT
          (SELECT max(settled_at) FROM tickets) AS last_ticket,
          (SELECT max(settled_at) FROM picks)   AS last_pick,
          (SELECT count(*) FROM tickets WHERE result IS NULL AND placed < (extract(epoch FROM now()) * 1000 - 36 * 3600 * 1000)) AS stale_open,
          (SELECT count(*) FROM tickets WHERE placed >= (extract(epoch FROM now()) * 1000 - 7 * 86400 * 1000)) AS logged7`);
      const r = rows[0] || {};
      const last = Math.max(Number(r.last_ticket || 0), Number(r.last_pick || 0));
      const staleOpen = Number(r.stale_open || 0);
      const hoursSince = last ? (Date.now() - last) / 3_600_000 : null;
      const g: HealthCheck = {
        key: 'grader',
        label: 'Bet grader',
        state: staleOpen > 0 && (hoursSince == null || hoursSince > 12) ? 'bad' : staleOpen > 0 ? 'warn' : 'ok',
        detail:
          staleOpen > 0
            ? `${staleOpen} ticket${staleOpen === 1 ? '' : 's'} open more than 36 hours; last grade ${hoursSince == null ? 'never' : `${Math.round(hoursSince)} h ago`}`
            : `Nothing stuck. Last grade ${hoursSince == null ? 'not recorded' : `${Math.round(hoursSince)} h ago`}`,
        value: staleOpen,
      };
      x.health!.push(g);
      a.ticketsLogged7d = Number(r.logged7 || 0);
      x.facts!.push(['Tickets logged, 7 days', String(a.ticketsLogged7d)]);
    } catch (e) { errors.push(`grader: ${msg(e)}`); }
  }

  await closeReader(db);
  return {
    universal: u,
    archetype: a,
    definitions: {
      signup: 'profiles.created_at, admin accounts excluded.',
      activeUser: 'profiles.last_seen within the window.',
      payingUsers: "profiles with plan = 'pro' and status = 'active'.",
      grader: 'Open tickets older than 36 hours with no grade in the last 12 hours = stuck grader.',
    },
    status: errors.length >= 3 ? 'error' : 'live',
    errors,
    extras: x,
  };
};
