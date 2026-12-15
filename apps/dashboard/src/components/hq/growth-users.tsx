'use client';

// Growth, Users tab. Counts come from HQ's own counters, the same ones Today
// and the project pages use, so the numbers always match. Below them, the user
// directory from the old User Management page, for finding one person.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useHq } from './use-hq';
import { useTone, Panel, Delta, fmt, pct } from './ui';
import { UserTable } from '@/components/users/user-table';

// The products the user directory can search (its own list, see lib/external-users).
const DIRECTORY = [
  ['all', 'Every product'], ['argufight', 'ArguFight'], ['govirall', 'Go Virall'], ['basketball', 'Basktball'],
  ['topviso', 'Top Viso'], ['opticrank', 'OpticRank'], ['cfbsocial', 'CFB Social'], ['julyu', 'Julyu'],
  ['jetdale', 'Jetdale'], ['construction', 'Buildwrk'], ['coasterracing', 'Donkey Roller Coaster Racing'],
] as const;

export function GrowthUsers() {
  const t = useTone();
  const { report, error } = useHq();
  const [product, setProduct] = useState<string>('all');
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => { const id = setTimeout(() => setQuery(input.trim()), 400); return () => clearTimeout(id); }, [input]);
  if (!report) return <p className={error ? t.down : t.muted}>{error || 'Loading HQ…'}</p>;

  const total30 = (s: number[] | null) => (s ? s.reduce((a, b) => a + b, 0) : null);
  const counted = report.projects
    .filter((p) => p.new7 != null || p.series || p.active != null || p.mau != null)
    .sort((a, b) => (total30(b.series) || b.new7 || 0) - (total30(a.series) || a.new7 || 0));
  const missing = report.projects.filter((p) => !counted.includes(p));
  const num = (v: number | null) => (v == null ? <span className={t.faint}>–</span> : fmt(v));

  return (
    <div className="grid gap-5">
      <Panel title="By product" sub={`HQ's counters from the run at ${new Date(report.runAt).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })}. Bots and deleted accounts are left out, and days are whole days.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px]">
            <thead>
              <tr className={t.muted}>
                <th className="text-left font-medium pb-2">Product</th>
                <th className="text-right font-medium pb-2">New, 7 days</th>
                <th className="text-right font-medium pb-2">Week before</th>
                <th className="text-right font-medium pb-2">New, 30 days</th>
                <th className="text-right font-medium pb-2">Active yesterday</th>
                <th className="text-right font-medium pb-2">Active, 28 days</th>
                <th className="text-right font-medium pb-2">Coming back</th>
              </tr>
            </thead>
            <tbody>
              {counted.map((p) => (
                <tr key={p.key} className={`border-t ${t.line}`}>
                  <td className="py-2"><Link href={`/app/hq/p/${p.key}`} className={`hover:underline underline-offset-4 ${t.text}`}>{p.name}</Link></td>
                  <td className="py-2 text-right tabular-nums">{num(p.new7)}{p.delta != null && <span className="text-[12px] ml-1.5"><Delta v={p.delta} /></span>}</td>
                  <td className={`py-2 text-right tabular-nums ${t.muted}`}>{num(p.prev7)}</td>
                  <td className="py-2 text-right tabular-nums">{num(total30(p.series))}</td>
                  <td className="py-2 text-right tabular-nums">{num(p.active)}</td>
                  <td className="py-2 text-right tabular-nums">{num(p.mau)}</td>
                  <td className="py-2 text-right tabular-nums" title={p.retention?.label}>
                    {p.retention ? <span className={p.retention.target != null && p.retention.value < p.retention.target ? t.down : t.text}>{pct(p.retention.value)}</span> : <span className={t.faint}>–</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {missing.length > 0 && (
          <p className={`text-[12.5px] mt-3 ${t.muted}`}>
            No user counts yet for {missing.map((p) => p.name).join(', ')}. Their database logins are listed in <Link href="/app/hq/engine" className="underline underline-offset-4">Engine room</Link>.
          </p>
        )}
      </Panel>

      <Panel title="Find a user" sub="Search people by name or email across the products the directory can read.">
        <div className="flex gap-2 flex-wrap mb-4">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Name or email" aria-label="Name or email"
            className={`flex-1 min-w-[220px] rounded-[10px] border px-3 py-2 text-[14px] outline-none bg-[var(--hq-well)] ${t.line} ${t.text} focus:border-[var(--hq-line-strong)]`} />
          <select value={product} onChange={(e) => setProduct(e.target.value)} aria-label="Product"
            className={`rounded-[10px] border px-3 py-2 text-[14px] outline-none bg-[var(--hq-well)] ${t.line} ${t.text}`}>
            {DIRECTORY.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
        <div className="hq-classic">
          <UserTable projectFilter={product} searchQuery={query} />
        </div>
      </Panel>
    </div>
  );
}
