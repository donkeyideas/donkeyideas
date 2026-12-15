// Unity games reader. All games share the "Donkey Games" Supabase project:
//   players(game, first_seen, last_seen, sessions, platform, version)
//   reports(game, kind error|player, status new|seen|fixed|ignored, received_at, repeats)
// One reader per game id (boom-battalion, keel-krush, hold-the-mountain,
// underworld-kings). Before launch these are mostly you on TestFlight, so the
// reader reports players and crashes, and the registry marks them pre-launch.
import type { ProductReader, ReaderResult, ProductCredentials } from './index';
import type { UniversalMetrics, ReaderExtras } from '../types';
import { isoDaysAgo } from './supabaseRest';
import { tableReader, closeReader } from './tableReader';

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function gameReader(gameId: string): ProductReader {
  return async (creds: ProductCredentials): Promise<ReaderResult> => {
    const errors: string[] = [];
    const u: Partial<UniversalMetrics> = {};
    const x: ReaderExtras = { health: [], events: [], facts: [] };
    const db = tableReader(creds);
    const G = `game=eq.${gameId}`;
    const d0 = isoDaysAgo(0), d1 = isoDaysAgo(1), d7 = isoDaysAgo(7), d28 = isoDaysAgo(28);

    try {
      const [n7, n28, all] = await Promise.all([
        db.count('players', `${G}&first_seen=gte.${d7}&first_seen=lt.${d0}`),
        db.count('players', `${G}&first_seen=gte.${d28}&first_seen=lt.${d0}`),
        db.count('players', G),
      ]);
      u.installs28d = n28;
      u.signups7d = n7;
      u.signups28d = n28;
      x.daily = { label: 'New players', values: await db.daily('players', 'first_seen', 30, G), endsOn: d1.slice(0, 10) };
      x.facts!.push(['Players ever', String(all)]);
    } catch (e) { errors.push(`players: ${msg(e)}`); }

    try {
      const [dau, wau, mau] = await Promise.all([
        db.count('players', `${G}&last_seen=gte.${d1}`),
        db.count('players', `${G}&last_seen=gte.${d7}`),
        db.count('players', `${G}&last_seen=gte.${d28}`),
      ]);
      u.dau = dau; u.wau = wau; u.mau = mau;
      u.stickiness = mau ? r3(dau / mau) : null;
      x.activeYesterday = dau;
      const last = await db.rows('players', 'last_seen,version', `${G}&order=last_seen.desc`, 1);
      if (last[0]) {
        x.facts!.push(['Last played', new Date(String(last[0].last_seen)).toISOString()]);
        if (last[0].version) x.facts!.push(['Latest version seen', String(last[0].version)]);
      }
    } catch (e) { errors.push(`active: ${msg(e)}`); }

    try {
      const [newErrors, newPlayerReports] = await Promise.all([
        db.count('reports', `${G}&kind=eq.error&status=eq.new`),
        db.count('reports', `${G}&kind=eq.player&status=eq.new`),
      ]);
      x.health!.push({
        key: 'game-errors',
        label: 'Errors caught in the game',
        state: newErrors >= 5 ? 'bad' : newErrors > 0 ? 'warn' : 'ok',
        detail: newErrors ? `${newErrors} new, not looked at yet` : 'None new',
        value: newErrors,
      });
      if (newPlayerReports) {
        x.health!.push({
          key: 'player-reports',
          label: 'Player reports',
          state: 'warn',
          detail: `${newPlayerReports} new from Settings`,
          value: newPlayerReports,
        });
      }
    } catch (e) { errors.push(`reports: ${msg(e)}`); }

    // Pre-launch: no revenue system wired to the backend yet.
    u.mrr = 0; u.revenue28d = 0; u.payingUsers = 0;

    await closeReader(db);
    return {
      universal: u,
      archetype: {},
      definitions: {
        signup: 'players.first_seen (one row per install per game).',
        activeUser: 'players.last_seen within the window.',
        errors: "reports with kind = 'error' and status = 'new'.",
      },
      status: errors.length >= 2 ? 'error' : 'pre-launch',
      errors,
      extras: x,
    };
  };
}
