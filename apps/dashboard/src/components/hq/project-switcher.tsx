'use client';

// Ctrl K / Cmd K in HQ mode: jump to a project or an HQ screen.
// Mounted only on HQ pages, so classic pages keep their own shortcuts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useHq } from './use-hq';
import { Mark, STATUS } from './ui';
import { useTheme } from '@/contexts/theme-context';

const SCREENS = [
  { label: 'Today', href: '/app/today' },
  { label: 'Briefing', href: '/app/hq/briefing' },
  { label: 'Ask the agent', href: '/app/hq/ask' },
  { label: 'Engine room', href: '/app/hq/engine' },
];

export function openSwitcher() {
  window.dispatchEvent(new Event('hq:switcher'));
}

export function ProjectSwitcher() {
  const router = useRouter();
  const { report } = useHq();
  const { theme } = useTheme();
  const light = theme === 'light';
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === 'Escape') setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('hq:switcher', onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('hq:switcher', onOpen); };
  }, []);
  useEffect(() => { if (open) { setQ(''); setSel(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);

  const items = useMemo(() => {
    const ps = (report?.projects || []).map((p) => ({ label: p.name, href: `/app/hq/p/${p.key}`, status: p.status, sub: STATUS[p.status] }));
    return [...SCREENS.map((s) => ({ ...s, status: null as any, sub: 'Screen' })), ...ps].filter((x) => x.label.toLowerCase().includes(q.toLowerCase()));
  }, [report, q]);

  if (!open) return null;
  const go = (href: string) => { setOpen(false); router.push(href); };
  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-[60]" onClick={() => setOpen(false)} />
      <div role="dialog" aria-modal="true" aria-label="Jump to" className={`fixed left-1/2 top-[14vh] -translate-x-1/2 w-[min(560px,calc(100vw-28px))] rounded-2xl shadow-2xl z-[61] overflow-hidden ${light ? 'bg-white text-slate-900' : 'bg-[#141414] text-[#ffffff] border border-white/10'}`}>
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} placeholder="Type a project or a screen"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
            if (e.key === 'Enter' && items[sel]) go(items[sel].href);
          }}
          className={`w-full px-4 py-4 text-[16px] bg-transparent outline-none border-b ${light ? 'border-slate-200' : 'border-white/10'}`} aria-label="Jump to" />
        <ul className="max-h-[52vh] overflow-auto p-1.5">
          {items.length === 0 && <li className="px-3 py-2.5 text-[14px] opacity-60">Nothing matches</li>}
          {items.map((x, i) => (
            <li key={x.href}>
              <button type="button" onMouseEnter={() => setSel(i)} onClick={() => go(x.href)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[14.5px] ${i === sel ? (light ? 'bg-slate-100' : 'bg-white/10') : ''}`}>
                {x.status ? <Mark kind={x.status} /> : <span className="w-2.5" />}{x.label}<span className="ml-auto text-[12.5px] opacity-55">{x.sub}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
