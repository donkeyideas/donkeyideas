'use client';

// The card detail panel, Trello-style: title, labels, due date, description,
// checklist, move, archive. Every change saves on its own.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardCard, BoardList, BoardPayload, BoardOp } from './use-board';
import { patchCard } from './use-board';
import { COLORS, Icon, LabelChip, Linkified, Swatch, dueLabel, dueState, DUE_STYLE, DUE_WORD, labelColor, newId, type LabelColor } from './board-ui';

type Send = (op: BoardOp, optimistic?: (d: BoardPayload) => BoardPayload) => Promise<boolean>;

function AutoText({ value, onSave, className, placeholder, multiline, autoFocus, onCancel }: { value: string; onSave: (v: string) => void; className?: string; placeholder?: string; multiline?: boolean; autoFocus?: boolean; onCancel?: () => void }) {
  const [v, setV] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setV(value), [value]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [v]);
  useEffect(() => { if (autoFocus) { ref.current?.focus(); ref.current?.select(); } }, [autoFocus]);
  return (
    <textarea ref={ref} value={v} rows={1} placeholder={placeholder}
      onChange={(e) => setV(multiline ? e.target.value : e.target.value.replace(/\n/g, ' '))}
      onBlur={() => { const t = v.trim(); if (t && t !== value) onSave(t); else setV(value); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !multiline) { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); }
        if (e.key === 'Escape') { e.stopPropagation(); setV(value); onCancel?.(); (e.target as HTMLTextAreaElement).blur(); }
      }}
      className={`w-full resize-none overflow-hidden bg-transparent outline-none rounded-lg focus:bg-[var(--hq-card)] focus:ring-2 focus:ring-[var(--hq-terra-wash)] ${className || ''}`} />
  );
}

function Section({ icon, title, right, children }: { icon: React.ReactNode; title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h3 className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--hq-ink)]"><span className="text-[var(--hq-muted)]">{icon}</span>{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

const sideBtn = 'w-full flex items-center gap-2 px-3 py-2 rounded-[9px] text-[13.5px] font-semibold text-[var(--hq-ink)] bg-[var(--hq-well)] hover:brightness-[.97] disabled:opacity-50';

export function CardPanel({ card, lists, labels, features, send, onClose }: {
  card: BoardCard;
  lists: BoardList[];
  labels: { name: string; color: string }[];
  features: boolean;
  send: Send;
  onClose: () => void;
}) {
  const list = lists.find((l) => l.id === card.listId);
  const archived = !!card.archivedAt;
  const [editingDesc, setEditingDesc] = useState(false);
  const [desc, setDesc] = useState(card.description || '');
  const [labelOpen, setLabelOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState<LabelColor>('terra');
  const [item, setItem] = useState('');
  const [hideDone, setHideDone] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => { if (!editingDesc) setDesc(card.description || ''); }, [card.description, editingDesc]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !labelOpen) onClose(); };
    window.addEventListener('keydown', onKey);
    dialog.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, labelOpen]);

  const update = (patch: Partial<BoardCard>, extra: Record<string, unknown> = {}) =>
    send({ op: 'card.update', id: card.id, ...extra }, (d) => patchCard(d, card.id, patch));

  const allLabels = useMemo(() => {
    const names = new Map<string, string>();
    labels.forEach((l) => names.set(l.name.toLowerCase(), l.name));
    lists.forEach((l) => l.cards.forEach((c) => c.tags.forEach((t) => { if (!names.has(t.toLowerCase())) names.set(t.toLowerCase(), t); })));
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [labels, lists]);

  const toggleLabel = (name: string) => {
    const on = card.tags.some((t) => t.toLowerCase() === name.toLowerCase());
    const tags = on ? card.tags.filter((t) => t.toLowerCase() !== name.toLowerCase()) : [...card.tags, name];
    update({ tags }, { tags });
  };
  const createLabel = async () => {
    const name = newLabel.trim();
    if (!name) return;
    setNewLabel('');
    if (features) await send({ op: 'label.set', name, color: newColor });
    if (!card.tags.some((t) => t.toLowerCase() === name.toLowerCase())) toggleLabel(name);
  };

  const done = card.checklist.filter((i) => i.done).length;
  const total = card.checklist.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const setChecklist = (checklist: BoardCard['checklist']) => update({ checklist }, { checklist });
  const ds = dueState(card);
  const dueLocal = card.dueAt ? new Date(new Date(card.dueAt).getTime() - new Date(card.dueAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';

  const move = (listId: string) => {
    if (listId === card.listId) return;
    const target = lists.find((l) => l.id === listId);
    const source = lists.find((l) => l.id === card.listId);
    if (!target || !source) return;
    const sourceIds = source.cards.filter((c) => c.id !== card.id).map((c) => c.id);
    const targetIds = [...target.cards.map((c) => c.id), card.id];
    send({ op: 'order', cards: [{ listId: source.id, cardIds: sourceIds }, { listId: target.id, cardIds: targetIds }] }, (d) => ({
      ...d,
      lists: d.lists.map((l) => (l.id === source.id ? { ...l, cards: l.cards.filter((c) => c.id !== card.id) } : l.id === target.id ? { ...l, cards: [...l.cards, { ...card, listId }] } : l)),
    }));
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-[var(--hq-backdrop)] px-3 py-8 sm:py-14 hq-fade-in" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={card.title}
        className="relative w-full max-w-[780px] rounded-[18px] bg-[var(--hq-card)] text-[var(--hq-ink)] shadow-[var(--hq-shadow-lift)] border border-[var(--hq-line)] outline-none hq-pop-in">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 p-1.5 rounded-lg text-[var(--hq-muted)] hover:bg-[var(--hq-well)] hover:text-[var(--hq-ink)]"><Icon.x /></button>

        {archived && (
          <div className="flex items-center gap-2 px-6 py-2.5 rounded-t-[18px] bg-[var(--hq-ochre-wash)] text-[13.5px] font-semibold text-[var(--hq-ink)]">
            <Icon.archive /> This card is archived.
          </div>
        )}

        <div className="px-6 pt-5 pb-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_180px]">
          <div className="min-w-0">
            <AutoText value={card.title} onSave={(title) => update({ title }, { title })} className="text-[22px] font-semibold leading-snug px-1 -mx-1 py-0.5 pr-8" />
            <p className="text-[13px] text-[var(--hq-muted)] mt-1">in list <b className="text-[var(--hq-ink)]">{list?.name || 'archived list'}</b></p>

            <div className="flex flex-wrap gap-6 mt-5">
              <div>
                <div className="text-[12px] font-semibold text-[var(--hq-muted)] mb-1.5">Labels</div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  {card.tags.map((t) => <LabelChip key={t} name={t} color={labelColor(t, labels)} onClick={() => setLabelOpen(true)} />)}
                  <button type="button" onClick={() => setLabelOpen((o) => !o)} aria-label="Add a label" className="h-7 w-8 grid place-items-center rounded-[6px] bg-[var(--hq-well)] text-[var(--hq-muted)] hover:text-[var(--hq-ink)]"><Icon.plus /></button>
                </div>
              </div>
              {(card.dueAt || features) && (
                <div>
                  <div className="text-[12px] font-semibold text-[var(--hq-muted)] mb-1.5">Due date</div>
                  <div className="flex items-center gap-2">
                    {card.dueAt && (
                      <button type="button" role="checkbox" aria-checked={card.dueDone} aria-label="Mark due date complete" disabled={!features}
                        onClick={() => update({ dueDone: !card.dueDone }, { dueDone: !card.dueDone })}
                        className={`w-[18px] h-[18px] rounded-[4px] grid place-items-center border ${card.dueDone ? 'bg-[var(--hq-sage)] border-[var(--hq-sage)] text-[var(--hq-on-color)]' : 'border-[var(--hq-line-strong)] bg-[var(--hq-card)]'}`}>
                        {card.dueDone && <svg viewBox="0 0 12 12" width="11" height="11"><path d="m2.5 6.2 2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                      </button>
                    )}
                    <input type="datetime-local" value={dueLocal} disabled={!features}
                      onChange={(e) => { const iso = e.target.value ? new Date(e.target.value).toISOString() : null; update({ dueAt: iso }, { dueAt: iso }); }}
                      className="h-8 px-2 rounded-[8px] border border-[var(--hq-line-strong)] bg-[var(--hq-card)] text-[13.5px] text-[var(--hq-ink)]" />
                    {ds && ds !== 'later' && <span className={`px-2 h-6 inline-flex items-center rounded-[6px] text-[12px] font-semibold ${DUE_STYLE[ds]}`}>{DUE_WORD[ds]}</span>}
                    {card.dueAt && features && <button type="button" onClick={() => update({ dueAt: null, dueDone: false }, { dueAt: null, dueDone: false })} className="text-[12.5px] text-[var(--hq-muted)] underline underline-offset-2 hover:text-[var(--hq-ink)]">Remove</button>}
                  </div>
                </div>
              )}
            </div>

            {labelOpen && (
              <div className="mt-3 rounded-[14px] border border-[var(--hq-line)] bg-[var(--hq-card)] shadow-[var(--hq-shadow)] p-3 max-w-[360px]">
                <div className="flex items-center justify-between mb-2"><span className="text-[13px] font-semibold">Labels</span><button type="button" onClick={() => setLabelOpen(false)} aria-label="Close labels" className="p-1 rounded text-[var(--hq-muted)] hover:bg-[var(--hq-well)]"><Icon.x /></button></div>
                <ul className="grid gap-1 max-h-56 overflow-auto">
                  {allLabels.length === 0 && <li className="text-[13px] text-[var(--hq-muted)] py-1">No labels yet. Create one below.</li>}
                  {allLabels.map((name) => {
                    const on = card.tags.some((t) => t.toLowerCase() === name.toLowerCase());
                    const c = labelColor(name, labels);
                    return (
                      <li key={name} className="flex items-center gap-2">
                        <button type="button" role="checkbox" aria-checked={on} onClick={() => toggleLabel(name)} className={`w-[18px] h-[18px] flex-none rounded-[4px] grid place-items-center border ${on ? 'bg-[var(--hq-ink)] border-[var(--hq-ink)] text-[var(--hq-card)]' : 'border-[var(--hq-line-strong)]'}`}>
                          {on && <svg viewBox="0 0 12 12" width="11" height="11"><path d="m2.5 6.2 2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                        </button>
                        <span className="flex-1 min-w-0"><LabelChip name={name} color={c} onClick={() => toggleLabel(name)} /></span>
                        {features && (
                          <select aria-label={`Color for ${name}`} value={c} onChange={(e) => send({ op: 'label.set', name, color: e.target.value })}
                            className="h-7 text-[12px] rounded-[6px] border border-[var(--hq-line)] bg-[var(--hq-card)] text-[var(--hq-ink)]">
                            {COLORS.map((k) => <option key={k} value={k}>{k === 'slate' ? 'Stone' : k === 'terra' ? 'Clay' : k[0].toUpperCase() + k.slice(1)}</option>)}
                          </select>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-3 pt-3 border-t border-[var(--hq-line)]">
                  <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') createLabel(); if (e.key === 'Escape') { e.stopPropagation(); setLabelOpen(false); } }}
                    placeholder="New label" className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--hq-line-strong)] bg-[var(--hq-card)] text-[13.5px] text-[var(--hq-ink)] placeholder:text-[var(--hq-faint)]" />
                  {features && <div className="flex gap-1.5 mt-2">{COLORS.map((k) => <Swatch key={k} color={k} selected={newColor === k} onClick={() => setNewColor(k)} />)}</div>}
                  <button type="button" onClick={createLabel} disabled={!newLabel.trim()} className="mt-2 px-3 h-8 rounded-[8px] text-[13px] font-semibold bg-[var(--hq-ink)] text-[var(--hq-card)] disabled:opacity-40">Create</button>
                </div>
              </div>
            )}

            <Section icon={<Icon.lines />} title="Description"
              right={!editingDesc && card.description ? <button type="button" onClick={() => setEditingDesc(true)} className="px-2.5 h-7 rounded-[8px] text-[12.5px] font-semibold bg-[var(--hq-well)] hover:brightness-[.97]">Edit</button> : undefined}>
              {editingDesc ? (
                <div>
                  <textarea autoFocus value={desc} onChange={(e) => setDesc(e.target.value)} rows={6}
                    onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEditingDesc(false); } if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { update({ description: desc || null }, { description: desc || null }); setEditingDesc(false); } }}
                    placeholder="Add more detail: links, notes, the next step."
                    className="w-full rounded-[10px] border border-[var(--hq-line-strong)] bg-[var(--hq-card)] p-3 text-[14px] leading-relaxed text-[var(--hq-ink)] outline-none focus:ring-2 focus:ring-[var(--hq-terra-wash)] focus:border-[var(--hq-terra)]" />
                  <div className="flex items-center gap-2 mt-2">
                    <button type="button" onClick={() => { update({ description: desc || null }, { description: desc || null }); setEditingDesc(false); }} className="px-3 h-8 rounded-[8px] text-[13px] font-semibold bg-[var(--hq-ink)] text-[var(--hq-card)]">Save</button>
                    <button type="button" onClick={() => setEditingDesc(false)} className="px-3 h-8 rounded-[8px] text-[13px] font-semibold text-[var(--hq-muted)] hover:bg-[var(--hq-well)]">Cancel</button>
                    <span className="text-[12px] text-[var(--hq-faint)] ml-auto">Ctrl Enter saves</span>
                  </div>
                </div>
              ) : card.description ? (
                <div onClick={() => setEditingDesc(true)} className="text-[14px] leading-relaxed whitespace-pre-wrap cursor-text rounded-[10px] px-1 -mx-1 hover:bg-[var(--hq-well)]"><Linkified text={card.description} /></div>
              ) : (
                <button type="button" onClick={() => setEditingDesc(true)} className="w-full text-left px-3 py-3 rounded-[10px] bg-[var(--hq-well)] text-[13.5px] text-[var(--hq-muted)] hover:brightness-[.98]">Add a more detailed description</button>
              )}
            </Section>

            {(features || total > 0) && (
              <Section icon={<Icon.check />} title="Checklist"
                right={done > 0 ? <button type="button" onClick={() => setHideDone((h) => !h)} className="px-2.5 h-7 rounded-[8px] text-[12.5px] font-semibold bg-[var(--hq-well)] hover:brightness-[.97]">{hideDone ? `Show checked (${done})` : 'Hide checked'}</button> : undefined}>
                {total > 0 && (
                  <div className="flex items-center gap-3 mb-2">
                    <span className="w-9 text-right text-[12px] tabular-nums text-[var(--hq-muted)]">{pct}%</span>
                    <div className="flex-1 h-2 rounded-full bg-[var(--hq-well)] overflow-hidden"><div className={`h-full rounded-full transition-[width] duration-300 ${pct === 100 ? 'bg-[var(--hq-sage)]' : 'bg-[var(--hq-blue)]'}`} style={{ width: `${pct}%` }} /></div>
                  </div>
                )}
                <ul className="grid gap-0.5">
                  {card.checklist.filter((i) => !(hideDone && i.done)).map((i) => (
                    <li key={i.id} className="group flex items-start gap-2.5 rounded-[8px] px-1 py-1 hover:bg-[var(--hq-well)]">
                      <button type="button" role="checkbox" aria-checked={i.done} aria-label={i.text} disabled={!features}
                        onClick={() => setChecklist(card.checklist.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))}
                        className={`mt-[3px] w-[17px] h-[17px] flex-none rounded-[4px] grid place-items-center border transition-colors ${i.done ? 'bg-[var(--hq-sage)] border-[var(--hq-sage)] text-[var(--hq-on-color)]' : 'border-[var(--hq-line-strong)] bg-[var(--hq-card)]'}`}>
                        {i.done && <svg viewBox="0 0 12 12" width="11" height="11"><path d="m2.5 6.2 2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                      </button>
                      <AutoText value={i.text} onSave={(text) => setChecklist(card.checklist.map((x) => (x.id === i.id ? { ...x, text } : x)))}
                        className={`text-[14px] leading-[1.45] px-1 ${i.done ? 'line-through text-[var(--hq-faint)]' : ''}`} />
                      {features && <button type="button" aria-label={`Delete ${i.text}`} onClick={() => setChecklist(card.checklist.filter((x) => x.id !== i.id))} className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded text-[var(--hq-muted)] hover:text-[var(--hq-terra-ink)]"><Icon.x /></button>}
                    </li>
                  ))}
                </ul>
                {features && (
                  <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="Add an item and press Enter"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && item.trim()) { setChecklist([...card.checklist, { id: newId(), text: item.trim(), done: false }]); setItem(''); }
                      if (e.key === 'Escape') { e.stopPropagation(); setItem(''); (e.target as HTMLInputElement).blur(); }
                    }}
                    className="mt-2 w-full h-9 px-3 rounded-[9px] border border-[var(--hq-line)] bg-[var(--hq-well)] text-[13.5px] text-[var(--hq-ink)] placeholder:text-[var(--hq-muted)] focus:bg-[var(--hq-card)] focus:border-[var(--hq-terra)] outline-none" />
                )}
              </Section>
            )}

            <p className="mt-6 text-[12px] text-[var(--hq-faint)]">Added {new Date(card.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
          </div>

          <aside className="grid content-start gap-2">
            <div className="text-[12px] font-semibold text-[var(--hq-muted)]">Move to</div>
            <select value={card.listId} onChange={(e) => move(e.target.value)} disabled={archived} aria-label="Move to list"
              className="w-full h-9 px-2 rounded-[9px] border border-[var(--hq-line-strong)] bg-[var(--hq-card)] text-[13.5px] font-semibold text-[var(--hq-ink)]">
              {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <div className="text-[12px] font-semibold text-[var(--hq-muted)] mt-3">Actions</div>
            {!archived ? (
              <button type="button" className={sideBtn} disabled={!features} title={features ? 'Archive' : 'Run the board SQL to turn on archive'}
                onClick={() => send({ op: 'card.update', id: card.id, archived: true }, (d) => ({ ...d, lists: d.lists.map((l) => ({ ...l, cards: l.cards.filter((c) => c.id !== card.id) })), archivedCards: [{ ...card, archivedAt: new Date().toISOString() }, ...d.archivedCards] }))}>
                <Icon.archive /> Archive
              </button>
            ) : (
              <>
                <button type="button" className={sideBtn} onClick={() => send({ op: 'card.update', id: card.id, archived: false })}><Icon.restore /> Send to board</button>
                {!confirmDelete ? (
                  <button type="button" className={`${sideBtn} !bg-[var(--hq-terra)] !text-[var(--hq-on-color)]`} onClick={() => setConfirmDelete(true)}><Icon.trash /> Delete</button>
                ) : (
                  <div className="rounded-[10px] border border-[var(--hq-line)] p-2.5 text-[12.5px]">
                    Delete this card for good? This cannot be undone.
                    <div className="flex gap-1.5 mt-2">
                      <button type="button" className="px-2.5 h-7 rounded-[7px] font-semibold bg-[var(--hq-terra)] text-[var(--hq-on-color)]" onClick={async () => { if (await send({ op: 'card.delete', id: card.id })) onClose(); }}>Delete</button>
                      <button type="button" className="px-2.5 h-7 rounded-[7px] font-semibold hover:bg-[var(--hq-well)]" onClick={() => setConfirmDelete(false)}>Keep</button>
                    </div>
                  </div>
                )}
              </>
            )}
            {!features && <p className="text-[12px] text-[var(--hq-faint)] mt-2">Due dates, checklists, archive and label colors turn on after the board SQL runs.</p>}
          </aside>
        </div>
      </div>
    </div>
  );
}
