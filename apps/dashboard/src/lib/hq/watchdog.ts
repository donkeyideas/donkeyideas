// Watchdog: plain checks that need no AI and no product database.
//   - Is the site answering, and how fast?
//   - When does the domain renew? (public RDAP lookup, no key)
//   - Commits in the last 14 days and the latest deploy's status (GitHub;
//     GITHUB_TOKEN optional, needed for private repos)
//   - Is a Supabase project paused? (SUPABASE_ACCESS_TOKEN optional)
// Every check is fail-soft: a check that cannot run says "unknown", never throws.
import type { HealthCheck } from '@/lib/hq/sources/types';
import { enabledProducts, siteFor, type ProductConfig } from '@/lib/hq/sources/config';
import { credsSource } from '@/lib/hq/sources/readers';

const TIMEOUT = 10_000;

async function timed<T>(fn: (signal: AbortSignal) => Promise<T>, ms = TIMEOUT): Promise<T> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fn(c.signal);
  } finally {
    clearTimeout(t);
  }
}

export interface SiteResult { ok: boolean; status: number | null; ms: number | null; error?: string }

export async function checkSite(url: string): Promise<SiteResult> {
  const start = Date.now();
  try {
    const res = await timed((signal) =>
      fetch(url, { method: 'GET', redirect: 'follow', signal, cache: 'no-store', headers: { 'user-agent': 'DonkeyIdeasHQ/1.0 (+watchdog)' } }),
    );
    const ms = Date.now() - start;
    return { ok: res.status < 400, status: res.status, ms };
  } catch (e: any) {
    return { ok: false, status: null, ms: null, error: e?.name === 'AbortError' ? 'No answer in 10 seconds' : String(e?.message || e).slice(0, 120) };
  }
}

// RDAP: ask the domain's own registry (IANA bootstrap list, e.g. Verisign for
// .com) and fall back to rdap.org. rdap.org alone rate-limits a burst of
// lookups, which left every domain "Unknown".
let rdapBootstrap: Promise<Record<string, string>> | null = null;

async function rdapBase(tld: string): Promise<string | null> {
  if (!rdapBootstrap) {
    rdapBootstrap = timed((signal) => fetch('https://data.iana.org/rdap/dns.json', { signal, cache: 'no-store' }))
      .then((r) => (r.ok ? r.json() : { services: [] }))
      .then((j: any) => {
        const map: Record<string, string> = {};
        for (const [tlds, urls] of j?.services || []) {
          const url = (urls as string[]).find((u) => u.startsWith('https://')) || (urls as string[])[0];
          for (const t of tlds as string[]) map[t.toLowerCase()] = url;
        }
        return map;
      })
      .catch(() => ({}));
  }
  const map = await rdapBootstrap;
  if (!Object.keys(map).length) rdapBootstrap = null; // retry next run
  return map[tld] || null;
}

export async function domainExpiry(domain: string): Promise<Date | null> {
  const d = domain.toLowerCase().replace(/^www\./, '');
  const base = await rdapBase(d.split('.').pop() || '');
  const urls = [base ? `${base.replace(/\/?$/, '/')}domain/${encodeURIComponent(d)}` : null, `https://rdap.org/domain/${encodeURIComponent(d)}`].filter(Boolean) as string[];
  for (const url of urls) {
    try {
      const res = await timed((signal) => fetch(url, { signal, cache: 'no-store', headers: { accept: 'application/rdap+json, application/json' } }));
      if (!res.ok) continue;
      const j: any = await res.json();
      const ev = (j?.events || []).find((e: any) => /expiration/i.test(e?.eventAction || ''));
      if (ev?.eventDate) return new Date(ev.eventDate);
    } catch {
      /* try the next source */
    }
  }
  return null;
}

const gh = (path: string) =>
  timed((signal) =>
    fetch(`https://api.github.com${path}`, {
      signal,
      cache: 'no-store',
      headers: {
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
      },
    }),
  );

export interface RepoActivity { commits14d: number | null; lastCommit: string | null; deploy: { state: string; at: string; env: string } | null }

export async function repoActivity(repo: string): Promise<RepoActivity> {
  const out: RepoActivity = { commits14d: null, lastCommit: null, deploy: null };
  try {
    const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
    let n = 0;
    for (let page = 1; page <= 3; page++) {
      const res = await gh(`/repos/${repo}/commits?since=${since}&per_page=100&page=${page}`);
      if (!res.ok) { if (page === 1) return out; break; }
      const rows = (await res.json()) as any[];
      if (page === 1 && rows[0]) out.lastCommit = rows[0]?.commit?.committer?.date ?? null;
      n += rows.length;
      if (rows.length < 100) break;
    }
    out.commits14d = n;
    if (!out.lastCommit) {
      const res = await gh(`/repos/${repo}/commits?per_page=1`);
      if (res.ok) out.lastCommit = ((await res.json()) as any[])[0]?.commit?.committer?.date ?? null;
    }
  } catch { /* unknown */ }
  try {
    // Vercel reports production deploys to GitHub as deployments named "Production – <project>".
    const res = await gh(`/repos/${repo}/deployments?per_page=10`);
    if (res.ok) {
      const deps = ((await res.json()) as any[]).filter((d) => /production/i.test(String(d?.environment || '')));
      const d = deps[0];
      if (d) {
        const sres = await gh(`/repos/${repo}/deployments/${d.id}/statuses?per_page=1`);
        const s = sres.ok ? ((await sres.json()) as any[])[0] : null;
        out.deploy = { state: String(s?.state || 'unknown'), at: String(s?.created_at || d.created_at), env: String(d.environment) };
      }
    }
  } catch { /* unknown */ }
  return out;
}

/** Supabase project status by ref, when SUPABASE_ACCESS_TOKEN is set. */
export async function supabaseStatuses(): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) return m;
  try {
    const res = await timed((signal) => fetch('https://api.supabase.com/v1/projects', { signal, cache: 'no-store', headers: { authorization: `Bearer ${token}` } }));
    if (!res.ok) return m;
    for (const p of (await res.json()) as any[]) if (p?.id) m.set(String(p.id), String(p.status));
  } catch { /* unknown */ }
  return m;
}

/** Supabase project ref from an HQ_DB_ pooler URL (user is "role.<ref>"). */
export function refFromConnection(conn: string | undefined): string | null {
  if (!conn) return null;
  const m = conn.match(/^postgres(?:ql)?:\/\/[^.:@/]+\.([a-z0-9]{20})[:@]/) || conn.match(/@db\.([a-z0-9]{20})\.supabase\.co/);
  if (m) return m[1];
  const u = conn.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co/);
  return u ? u[1] : null;
}

export interface Watch {
  health: HealthCheck[];
  commits14d: number | null;
  lastCommit: string | null;
  siteChecked: boolean;
  siteUp: boolean;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export async function watchProduct(p: ProductConfig, supa: Map<string, string>): Promise<Watch> {
  const health: HealthCheck[] = [];
  let siteChecked = false;
  let siteUp = true;
  const site = siteFor(p);
  const [s, exp, repo] = await Promise.all([
    site ? checkSite(site) : Promise.resolve(null),
    p.domain ? domainExpiry(p.domain) : Promise.resolve(null),
    p.repo ? repoActivity(p.repo) : Promise.resolve(null),
  ]);

  if (s) {
    siteChecked = true;
    siteUp = s.ok;
    health.push({
      key: 'site',
      label: 'Site',
      state: !s.ok ? 'bad' : (s.ms ?? 0) > 4000 ? 'warn' : 'ok',
      detail: !s.ok ? (s.status ? `Answered ${s.status}` : s.error || 'No answer') : `Answered in ${s.ms} ms`,
      value: s.ms,
    });
  }

  if (p.domain) {
    if (exp) {
      const days = Math.floor((exp.getTime() - Date.now()) / 86_400_000);
      health.push({
        key: 'domain',
        label: 'Domain',
        state: days <= 7 ? 'bad' : days <= 30 ? 'warn' : 'ok',
        detail: days < 0 ? `Expired ${-days} days ago` : `Renews in ${plural(days, 'day')} (${exp.toISOString().slice(0, 10)})`,
        value: days,
      });
    } else {
      health.push({ key: 'domain', label: 'Domain', state: 'unknown', detail: 'Renewal date not available' });
    }
  }

  if (repo?.deploy) {
    const st = repo.deploy.state;
    health.push({
      key: 'deploy',
      label: 'Last deploy',
      state: st === 'success' ? 'ok' : st === 'failure' || st === 'error' ? 'bad' : 'unknown',
      detail: `${st === 'success' ? 'Passed' : st === 'failure' || st === 'error' ? 'Failed' : st}, ${new Date(repo.deploy.at).toISOString().slice(0, 10)}`,
      since: repo.deploy.at,
    });
  }

  if (!p.repo && p.stage !== 'on-hold' && p.enabled) {
    health.push({ key: 'git', label: 'Version control', state: 'warn', detail: 'Not in git: no history and no off-machine backup' });
  }

  const src = credsSource(p.key, p.credsKey);
  const ref = refFromConnection(src ? process.env[src] : undefined);
  if (ref && supa.has(ref)) {
    const status = supa.get(ref)!;
    const paused = /INACTIVE|PAUSED/i.test(status);
    health.push({ key: 'database', label: 'Database', state: paused ? 'bad' : /HEALTHY/i.test(status) ? 'ok' : 'warn', detail: paused ? 'Paused by Supabase' : `Supabase says ${status.toLowerCase().replace(/_/g, ' ')}` });
  }

  return { health, commits14d: repo?.commits14d ?? null, lastCommit: repo?.lastCommit ?? null, siteChecked, siteUp };
}

export async function watchAll(): Promise<Map<string, Watch>> {
  const supa = await supabaseStatuses();
  const list = enabledProducts();
  const results = await Promise.all(list.map((p) => watchProduct(p, supa).catch(() => ({ health: [], commits14d: null, lastCommit: null, siteChecked: false, siteUp: true }) as Watch)));
  return new Map(list.map((p, i) => [p.key, results[i]]));
}
