// Live database check for the Engine room: for each project, which setting HQ
// would use, and whether that database answers right now (read-only).
// Never returns a connection string or key, only the setting's name.
import { enabledProducts } from '@/lib/hq/sources/config';
import { credsFor, credsSource, credsEnvName } from '@/lib/hq/sources/readers';
import { PgTableReader } from '@/lib/hq/sources/readers/tableReader';

export interface ConnectionCheck {
  project: string;
  name: string;
  setting: string | null; // env var name in use, or null
  needs: string; // env var to add when nothing is set
  state: 'ok' | 'error' | 'missing';
  detail: string;
  ms: number | null;
}

const TIMEOUT = 10_000;

function withTimeout<T>(p: Promise<T>, ms = TIMEOUT): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`No answer in ${ms / 1000} s`)), ms))]);
}

/** Strip anything that looks like a connection string or key from an error. */
function clean(msg: string): string {
  return msg.replace(/postgres(ql)?:\/\/\S+/gi, '[connection string]').replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[key]').replace(/sb_(secret|publishable)_\S+/g, '[key]').slice(0, 220);
}

async function testOne(key: string, credsKey?: string): Promise<Pick<ConnectionCheck, 'state' | 'detail' | 'ms'>> {
  const creds = credsFor(key, credsKey);
  if (!creds) return { state: 'missing', detail: 'No database setting found', ms: null };
  const t0 = Date.now();
  try {
    if (creds.type === 'postgres') {
      const db = new PgTableReader(creds.connectionString!);
      try {
        await withTimeout(db.sql('select 1 as ok'));
      } finally {
        await db.close().catch(() => {});
      }
      return { state: 'ok', detail: 'Database answered (read-only)', ms: Date.now() - t0 };
    }
    const base = creds.url!.replace(/\/+$/, '');
    const res = await withTimeout(fetch(`${base}/rest/v1/`, { headers: { apikey: creds.key!, authorization: `Bearer ${creds.key}` }, cache: 'no-store' }));
    if (res.ok) return { state: 'ok', detail: 'Supabase answered with the service key', ms: Date.now() - t0 };
    if (res.status === 401 || res.status === 403) return { state: 'error', detail: `Supabase refused the key (${res.status}). The key may be the anon key or rotated.`, ms: Date.now() - t0 };
    if (res.status === 404) return { state: 'error', detail: 'Supabase URL not found (404). Check the project URL.', ms: Date.now() - t0 };
    if (res.status === 540 || res.status === 503) return { state: 'error', detail: `Supabase project is paused or unavailable (${res.status}).`, ms: Date.now() - t0 };
    return { state: 'error', detail: `Supabase answered ${res.status}`, ms: Date.now() - t0 };
  } catch (e: any) {
    return { state: 'error', detail: clean(String(e?.message || e)), ms: Date.now() - t0 };
  }
}

export async function checkConnections(): Promise<ConnectionCheck[]> {
  const list = enabledProducts();
  const cache = new Map<string, Promise<Pick<ConnectionCheck, 'state' | 'detail' | 'ms'>>>();
  return Promise.all(list.map(async (p) => {
    const setting = credsSource(p.key, p.credsKey);
    const k = setting || `none:${p.key}`;
    if (!cache.has(k)) cache.set(k, testOne(p.key, p.credsKey)); // shared databases are tested once
    const r = await cache.get(k)!;
    return { project: p.key, name: p.displayName, setting, needs: credsEnvName(p.key, p.credsKey), ...r };
  }));
}
