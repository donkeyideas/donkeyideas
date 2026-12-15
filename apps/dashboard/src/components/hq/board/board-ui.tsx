'use client';

// Small pieces shared by the board, its cards and the card panel.
import type { BoardCard } from './use-board';

export const COLORS = ['terra', 'ochre', 'sage', 'blue', 'plum', 'slate'] as const;
export type LabelColor = (typeof COLORS)[number];

const SOLID: Record<LabelColor, string> = {
  terra: 'var(--hq-terra)', ochre: 'var(--hq-ochre)', sage: 'var(--hq-sage)', blue: 'var(--hq-blue)', plum: 'var(--hq-plum)', slate: 'var(--hq-taupe)',
};
export const COLOR_NAME: Record<LabelColor, string> = { terra: 'Clay', ochre: 'Ochre', sage: 'Sage', blue: 'Blue', plum: 'Plum', slate: 'Stone' };

export function labelColor(name: string, labels: { name: string; color: string }[]): LabelColor {
  const set = labels.find((l) => l.name.toLowerCase() === name.toLowerCase())?.color as LabelColor | undefined;
  if (set && COLORS.includes(set)) return set;
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function LabelChip({ name, color, small, onClick, title }: { name: string; color: LabelColor; small?: boolean; onClick?: () => void; title?: string }) {
  const cls = `inline-flex items-center max-w-full rounded-[6px] font-semibold text-[var(--hq-on-color)] truncate ${small ? 'h-[18px] px-1.5 text-[11px]' : 'h-7 px-2.5 text-[12.5px]'}`;
  const style = { background: SOLID[color] };
  return onClick
    ? <button type="button" onClick={onClick} title={title} className={`${cls} hover:brightness-110`} style={style}>{name}</button>
    : <span className={cls} style={style} title={title}>{name}</span>;
}

export function Swatch({ color, selected, onClick }: { color: LabelColor; selected?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={COLOR_NAME[color]} aria-pressed={selected} title={COLOR_NAME[color]}
      className={`w-7 h-6 rounded-[6px] ring-offset-2 ring-offset-[var(--hq-card)] ${selected ? 'ring-2 ring-[var(--hq-ink)]' : 'hover:brightness-110'}`}
      style={{ background: SOLID[color] }} />
  );
}

export type DueState = 'done' | 'overdue' | 'soon' | 'later';
export function dueState(c: Pick<BoardCard, 'dueAt' | 'dueDone'>): DueState | null {
  if (!c.dueAt) return null;
  if (c.dueDone) return 'done';
  const ms = new Date(c.dueAt).getTime() - Date.now();
  if (ms < 0) return 'overdue';
  if (ms < 24 * 3_600_000) return 'soon';
  return 'later';
}

export function dueLabel(iso: string, withTime = false) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const day = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
  return withTime ? `${day}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : day;
}

export const DUE_STYLE: Record<DueState, string> = {
  done: 'bg-[var(--hq-sage)] text-[var(--hq-on-color)]',
  overdue: 'bg-[var(--hq-terra)] text-[var(--hq-on-color)]',
  soon: 'bg-[var(--hq-ochre)] text-[var(--hq-on-color)]',
  later: 'bg-[var(--hq-well)] text-[var(--hq-muted)]',
};
export const DUE_WORD: Record<DueState, string> = { done: 'Done', overdue: 'Overdue', soon: 'Due soon', later: '' };

export const Icon = {
  clock: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden className={p.className}><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 4.6V8l2.3 1.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>,
  lines: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden className={p.className}><path d="M2.5 4h11M2.5 8h11M2.5 12h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>,
  check: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden className={p.className}><rect x="2" y="2" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m5 8.2 2 2 4-4.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  plus: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden className={p.className}><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>,
  dots: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden className={p.className}><circle cx="3.5" cy="8" r="1.3" fill="currentColor" /><circle cx="8" cy="8" r="1.3" fill="currentColor" /><circle cx="12.5" cy="8" r="1.3" fill="currentColor" /></svg>,
  x: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden className={p.className}><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>,
  archive: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className={p.className}><rect x="1.8" y="2.5" width="12.4" height="3.3" rx="1" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M3 5.8v6.4c0 .7.6 1.3 1.3 1.3h7.4c.7 0 1.3-.6 1.3-1.3V5.8M6.3 8.6h3.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>,
  search: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className={p.className}><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>,
  tag: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className={p.className}><path d="M2 2.8v4.4l6.6 6.6a1.2 1.2 0 0 0 1.7 0l3.5-3.5a1.2 1.2 0 0 0 0-1.7L7.2 2H2.8a.8.8 0 0 0-.8.8Z" fill="none" stroke="currentColor" strokeWidth="1.4" /><circle cx="5" cy="5" r="1" fill="currentColor" /></svg>,
  arrow: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className={p.className}><path d="M2.5 8h11M9.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  trash: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className={p.className}><path d="M2.8 4.3h10.4M6.3 4.3V2.8h3.4v1.5M4 4.3l.7 8.6c.1.7.6 1.2 1.3 1.2h4c.7 0 1.2-.5 1.3-1.2l.7-8.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  restore: (p: { className?: string }) => <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className={p.className}><path d="M3 7.5A5 5 0 1 1 4.6 11.4M3 3.5v4h4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};

/** Turns bare links in plain text into anchors. */
export function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g);
  return <>{parts.map((p, i) => (/^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer" className="underline underline-offset-2 text-[var(--hq-blue)] break-all">{p}</a> : <span key={i}>{p}</span>))}</>;
}

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
