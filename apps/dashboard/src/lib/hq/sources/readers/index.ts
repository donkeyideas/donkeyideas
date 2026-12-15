// Central reader registry for the portfolio agent.
//
// Each product can be read directly (read-only) from its own database using
// credentials harvested into the dashboard's env. Supabase products use the
// service-role key + REST; the few Prisma/Postgres products use a connection
// string. This replaces per-app beacons with one central, credential-driven
// reader — simpler to operate for a solo portfolio.

import type { UniversalMetrics, ProjectStatus, ReaderExtras } from '../types';
import { opticrankReader } from './opticrank';
import { topvisoReader } from './topviso';
import { goviralReader } from './goviral';
import { buildwrkReader } from './buildwrk';
import { cfbsocialReader } from './cfbsocial';
import { jetdaleReader } from './jetdale';
import { julyuReader } from './julyu';
import { basktballReader } from './basktball';
import { havanaReader } from './havana';
import { argufightReader } from './argufight';
import { kamioiReader } from './kamioi';
import { bettapeReader } from './bettape';
import { marbleReader } from './marble';
import { gameReader } from './games';

export interface ProductCredentials {
  type: 'supabase' | 'postgres';
  url?: string; // supabase project URL
  key?: string; // supabase service-role key
  connectionString?: string; // postgres
}

export interface ReaderResult {
  universal: Partial<UniversalMetrics>;
  archetype: Record<string, unknown>;
  definitions: Record<string, string>;
  status: ProjectStatus;
  errors: string[];
  extras?: ReaderExtras;
}

export type ProductReader = (creds: ProductCredentials) => Promise<ReaderResult>;

// Resolve a product's credentials from env, most locked-down first:
//   1. HQ_DB_<CREDKEY>            read-only Postgres login (docs/hq/sql/readonly-role.sql)
//   2. <KEY>_DATABASE_URL         legacy connection string
//   3. <KEY>_SUPABASE_URL + _KEY  legacy service-role REST access
// CREDKEY defaults to the product key; products sharing one database (the
// Unity games) share one CREDKEY. Returns null when nothing is configured.
// Names already used in the dashboard's env (and Vercel) for some products,
// from before HQ. Checked after the HQ_DB_ / <KEY>_ names.
const ENV_ALIASES: Record<string, { pg?: string[]; supabase?: [string, string][] }> = {
  argufight: { pg: ['ARGUFIGHT_DB_URL'] },
  goviral: { supabase: [['GOVIRALL_SUPABASE_URL', 'GOVIRALL_SUPABASE_KEY']] },
  basktball: { supabase: [['BASKETBALL_SUPABASE_URL', 'BASKETBALL_SUPABASE_KEY']] },
  buildwrk: { supabase: [['CONSTRUCTION_SUPABASE_URL', 'CONSTRUCTION_SUPABASE_KEY']] },
  marble: { pg: ['GAME_DATABASE_URL'] }, // the dashboard's own marble-racing admin database
};

/** Where a product's credentials came from (env var name), for the Engine room. */
export function credsSource(productKey: string, credsKey?: string): string | null {
  const C = (credsKey || productKey).toUpperCase().replace(/[^A-Z0-9]/g, '_');
  const K = productKey.toUpperCase().replace(/[^A-Z0-9]/g, '_');
  const env = process.env;
  if (env[`HQ_DB_${C}`]) return `HQ_DB_${C}`;
  if (env[`${K}_DATABASE_URL`]) return `${K}_DATABASE_URL`;
  if (env[`${K}_SUPABASE_URL`] && env[`${K}_SUPABASE_KEY`]) return `${K}_SUPABASE_URL`;
  const a = ENV_ALIASES[productKey];
  for (const v of a?.pg || []) if (env[v]) return v;
  for (const [u, k] of a?.supabase || []) if (env[u] && env[k]) return u;
  return null;
}

export function credsFor(productKey: string, credsKey?: string): ProductCredentials | null {
  const src = credsSource(productKey, credsKey);
  if (!src) return null;
  const env = process.env;
  if (src.endsWith('_SUPABASE_URL')) {
    const keyVar = src.replace(/_URL$/, '_KEY');
    return { type: 'supabase', url: env[src]!, key: env[keyVar]! };
  }
  return { type: 'postgres', connectionString: env[src]! };
}

/** Which env var HQ reads for a product, for the Engine room and the checklist. */
export const credsEnvName = (productKey: string, credsKey?: string) =>
  `HQ_DB_${(credsKey || productKey).toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;

// Map product key → reader. Only products with a reader AND creds are read
// directly; everything else falls back to GA4 (Layer 1).
export const READERS: Record<string, ProductReader | undefined> = {
  opticrank: opticrankReader,
  topviso: topvisoReader,
  goviral: goviralReader,
  buildwrk: buildwrkReader,
  cfbsocial: cfbsocialReader,
  jetdale: jetdaleReader,
  julyu: julyuReader,
  basktball: basktballReader,
  havana: havanaReader,
  argufight: argufightReader,
  kamioi: kamioiReader,
  bettape: bettapeReader,
  marble: marbleReader,
  'boom-battalion': gameReader('boom-battalion'),
  'keel-krush': gameReader('keel-krush'),
  'hold-the-mountain': gameReader('hold-the-mountain'),
  'underworld-kings': gameReader('underworld-kings'),
};
