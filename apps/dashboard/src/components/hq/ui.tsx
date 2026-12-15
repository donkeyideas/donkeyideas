'use client';

// Shared HQ building blocks. Colors follow the app's theme switcher.
import Link from 'next/link';
import { useTheme } from '@/contexts/theme-context';
import type { HqItem, HqProject, ProjectStatus } from '@/lib/hq/types';

export function useTone() {
  const { theme } = useTheme();
  const light = theme === 'light';
  return {
    light,
    card: light ? 'bg-white border-slate-200' : 'bg-white/[0.04] border-white/10',
    well: light ? 'bg-slate-100' : 'bg-white/[0.06]',
    line: light ? 'border-slate-200' : 'border-white/10',
    text: light ? 'text-slate-900' : 'text-[#ffffff]',
    muted: light ? 'text-slate-600' : 'text-white/65',
    faint: light ? 'text-slate-500' : 'text-white/45',
    btn: light ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-900' : 'border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-white',
    btnPrimary: light ? 'bg-slate-900 text-[#ffffff] hover:bg-slate-800 border-slate-900' : 'bg-white text-slate-900 hover:bg-white/90 border-white',
    hover: light ? 'hover:bg-slate-50' : 'hover:bg-white/[0.03]',
    up: light ? 'text-emerald-700' : 'text-emerald-400',
    down: light ? 'text-red-700' : 'text-red-400',
    blue: light ? '#2563eb' : '#60a5fa',
    blueSoft: light ? 'rgba(37,99,235,.12)' : 'rgba(96,165,250,.15)',
    taupe: light ? '#a8a29e' : 'rgba(255,255,255,.3)',
  };
}

export const STATUS: Record<ProjectStatus, string> = { needs: 'Needs you', watch: 'Watch', healthy: 'Healthy', quiet: 'Quiet', building: 'Building' };

/** Status mark: the shape carries the state, the color repeats it. */
export function Mark({ kind, className = '' }: { kind: ProjectStatus | HqItem['tone'] | 'ok' | 'warn' | 'bad' | 'unknown'; className?: string }) {
  const base = `inline-block w-2.5 h-2.5 flex-none ${className}`;
  switch (kind) {
    case 'needs': case 'broken': case 'bad':
      return <span aria-hidden className={`${base} bg-red-600`} />;
    case 'watch': case 'warning': case 'warn':
      return <span aria-hidden className={`${base} bg-amber-500 rotate-45 scale-[.85]`} />;
    case 'healthy': case 'good': case 'ok':
      return <span aria-hidden className={`${base} bg-emerald-600 rounded-full`} />;
    case 'building':
      return <span aria-hidden className={`${base} border-[1.5px] border-current opacity-70`} />;
    default:
      return <span aria-hidden className={`${base} border-[1.5px] border-current rounded-full opacity-60`} />;
  }
}

export function StatusLabel({ status }: { status: ProjectStatus }) {
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><Mark kind={status} />{STATUS[status]}</span>;
}

export const fmt = (n: number | null | undefined) => (n == null ? '–' : n.toLocaleString('en-US'));
export const usd = (n: number | null | undefined, cents = false) =>
  n == null ? '–' : `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
export const pct = (v: number) => `${(v * 100).toFixed(v < 0.01 ? 1 : 0)}%`;

export function Delta({ v, goodUp = true }: { v: number | null; goodUp?: boolean }) {
  const t = useTone();
  if (v == null) return null;
  const r = Math.round(v);
  if (r === 0) return <span className={t.faint}>no change</span>;
  const good = r > 0 === goodUp;
  return <span className={good ? t.up : t.down}>{r > 0 ? '↑' : '↓'} {Math.abs(r)}%</span>;
}

export function Sparkline({ values, w = 116, h = 26 }: { values: number[] | null; w?: number; h?: number }) {
  const t = useTone();
  if (!values || values.length < 2) return null;
  const max = Math.max(6, ...values), n = values.length, pad = 4;
  const x = (i: number) => pad + (i * (w - 2 * pad)) / (n - 1);
  const y = (v: number) => h - pad - (v * (h - 2 * pad)) / max;
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`30-day trend, last value ${values[n - 1]}`}>
      <polyline points={pts.join(' ')} fill="none" stroke={t.taupe} strokeWidth={1.5} strokeLinejoin="round" />
      <polyline points={pts.slice(-8).join(' ')} fill="none" stroke={t.blue} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(n - 1)} cy={y(values[n - 1])} r={3} fill={t.blue} />
    </svg>
  );
}

export function Panel({ title, sub, right, children, className = '' }: { title?: string; sub?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const t = useTone();
  return (
    <section className={`border rounded-2xl ${t.card} ${className}`}>
      {(title || right) && (
        <div className="flex items-start justify-between gap-4 px-5 pt-4 flex-wrap">
          <div>
            {title && <h2 className={`text-[15px] font-semibold ${t.text}`}>{title}</h2>}
            {sub && <p className={`text-[13px] mt-0.5 ${t.muted}`}>{sub}</p>}
          </div>
          {right}
        </div>
      )}
      <div className="px-5 pb-5 pt-3">{children}</div>
    </section>
  );
}

export function Btn({ children, onClick, primary, small, disabled, href }: { children: React.ReactNode; onClick?: () => void; primary?: boolean; small?: boolean; disabled?: boolean; href?: string }) {
  const t = useTone();
  const cls = `inline-flex items-center border rounded-lg font-semibold whitespace-nowrap transition-colors disabled:opacity-60 ${small ? 'text-[12.5px] px-2.5 py-1' : 'text-[13.5px] px-3 py-1.5'} ${primary ? t.btnPrimary : t.btn}`;
  if (href) {
    const external = /^https?:/.test(href);
    return external
      ? <a className={cls} href={href} target="_blank" rel="noreferrer">{children}</a>
      : <Link className={cls} href={href}>{children}</Link>;
  }
  return <button type="button" className={cls} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function Facts({ facts }: { facts: [string, string][] }) {
  const t = useTone();
  if (!facts.length) return null;
  return (
    <dl className={`flex mt-3 border-y ${t.line}`}>
      {facts.map(([k, v], i) => (
        <div key={i} className={`flex-1 min-w-0 py-2 pr-3 mr-3 ${i < facts.length - 1 ? `border-r ${t.line}` : ''}`}>
          <dt className={`text-[12px] leading-tight ${t.faint}`}>{k}</dt>
          <dd className={`text-[15px] font-semibold tabular-nums mt-0.5 ${t.text}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SampleBanner({ show }: { show: boolean }) {
  const t = useTone();
  if (!show) return null;
  return (
    <p className={`text-[13px] rounded-xl px-4 py-2.5 mb-4 ${t.well} ${t.muted}`}>
      <b className={t.text}>Sample data.</b> No real run has been saved yet, so every number on this screen is invented. Press Run the agent now once the database logins are set.
    </p>
  );
}

export function projectName(p: HqProject[] | undefined, key: string) {
  if (key === 'portfolio') return 'Portfolio';
  return p?.find((x) => x.key === key)?.name || key;
}

export const ago = (iso: string | null | undefined) => {
  if (!iso) return '–';
  const ms = Date.now() - new Date(iso).getTime();
  const h = Math.round(ms / 3_600_000);
  if (h < 1) return 'Just now';
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Yesterday' : `${d} days ago`;
};

export const nyTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
export const nyDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric' });
