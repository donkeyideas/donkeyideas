'use client';

// HQ Project Board: a Trello-style board in the mock's look.
// Lists and cards drag with live reflow; the card you hold tilts and lifts.
// Click a card for its panel. Search and label filters narrow the board.
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, MeasuringStrategy,
  closestCenter, pointerWithin, rectIntersection, useDroppable, useSensor, useSensors,
  defaultDropAnimationSideEffects, type CollisionDetection, type DragEndEvent, type DragOverEvent, type DragStartEvent, type UniqueIdentifier,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useBoard, findCard, type BoardCard, type BoardList, type BoardPayload } from './use-board';
import { CardPanel } from './card-panel';
import { DUE_STYLE, Icon, LabelChip, dueLabel, dueState, labelColor } from './board-ui';

const EASE = 'cubic-bezier(0.2, 0, 0, 1)';
const L = (id: string) => `list:${id}`;
const C = (id: string) => `card:${id}`;
const D = (id: string) => `drop:${id}`;
const raw = (id: UniqueIdentifier) => String(id).slice(5);

type Layout = { order: string[]; cards: Record<string, string[]> };
// A click right after a drop is part of the drag, not a click.
let lastDragEnd = 0;
const justDragged = () => Date.now() - lastDragEnd < 250;
const layoutOf = (d: BoardPayload): Layout => ({ order: d.lists.map((l) => l.id), cards: Object.fromEntries(d.lists.map((l) => [l.id, l.cards.map((c) => c.id)])) });

/* ------------------------------------------------------------------ */
/* Card tile                                                           */
/* ------------------------------------------------------------------ */

const CardFace = forwardRef<HTMLDivElement, { card: BoardCard; labels: BoardPayload['labels']; lifted?: boolean; ghost?: boolean; dim?: boolean } & React.HTMLAttributes<HTMLDivElement>>(
  function CardFace({ card, labels, lifted, ghost, dim, className = '', ...rest }, ref) {
    const ds = dueState(card);
    const done = card.checklist.filter((i) => i.done).length;
    const total = card.checklist.length;
    const temp = card.id.startsWith('tmp-');
    return (
      <div ref={ref} {...rest}
        className={`hq-card-face group relative rounded-[11px] border text-left select-none ${ghost ? 'bg-[var(--hq-line)] border-transparent' : 'bg-[var(--hq-card)] border-[var(--hq-line)]'} ${lifted ? 'hq-card-lifted' : ''} ${dim || temp ? 'opacity-60' : ''} ${className}`}>
        <div className={ghost ? 'invisible' : ''}>
          {card.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 px-2.5 pt-2.5">
              {card.tags.map((t) => <LabelChip key={t} name={t} color={labelColor(t, labels)} small />)}
            </div>
          )}
          <div className="px-2.5 pt-2 pb-2 text-[14px] leading-[1.38] text-[var(--hq-ink)] break-words">{card.title}</div>
          {(ds || card.description || total > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-2.5 -mt-0.5 text-[12px] text-[var(--hq-muted)]">
              {ds && card.dueAt && (
                <span className={`inline-flex items-center gap-1 h-[22px] px-1.5 rounded-[6px] font-semibold ${DUE_STYLE[ds]}`} title={`Due ${dueLabel(card.dueAt, true)}`}>
                  <Icon.clock />{dueLabel(card.dueAt)}
                </span>
              )}
              {card.description && <span className="inline-flex items-center h-[22px] px-1" title="Has a description"><Icon.lines /></span>}
              {total > 0 && (
                <span className={`inline-flex items-center gap-1 h-[22px] px-1.5 rounded-[6px] tabular-nums ${done === total ? 'bg-[var(--hq-sage)] text-[var(--hq-on-color)] font-semibold' : ''}`} title="Checklist">
                  <Icon.check />{done}/{total}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  },
);

function SortableCard({ card, labels, disabled, onOpen }: { card: BoardCard; labels: BoardPayload['labels']; disabled: boolean; onOpen: (id: string) => void }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: C(card.id),
    data: { type: 'card', listId: card.listId },
    disabled: disabled || card.id.startsWith('tmp-'),
    transition: { duration: 220, easing: EASE },
  });
  return (
    <CardFace ref={setNodeRef} card={card} labels={labels} ghost={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes} {...listeners}
      role="button" aria-label={`${card.title}. Open card`}
      onClick={() => { if (!card.id.startsWith('tmp-') && !justDragged()) onOpen(card.id); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onOpen(card.id); return; } listeners?.onKeyDown?.(e); }}
      className="cursor-pointer" />
  );
}

/* ------------------------------------------------------------------ */
/* Add forms                                                           */
/* ------------------------------------------------------------------ */

function AddCard({ onAdd, open, setOpen }: { onAdd: (title: string) => void; open: boolean; setOpen: (o: boolean) => void }) {
  const [v, setV] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (open) ref.current?.focus(); }, [open]);
  useEffect(() => {
    const el = ref.current;
    if (el) { el.style.height = '0px'; el.style.height = `${Math.max(56, el.scrollHeight)}px`; }
  }, [v, open]);
  const submit = () => { const t = v.trim(); if (t) { onAdd(t); setV(''); } ref.current?.focus(); };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 w-full px-2 py-1.5 rounded-[9px] text-[13.5px] text-[var(--hq-muted)] hover:bg-[color-mix(in_srgb,var(--hq-ink)_7%,transparent)] hover:text-[var(--hq-ink)] transition-colors">
        <Icon.plus /> Add a card
      </button>
    );
  }
  return (
    <div className="hq-pop-in">
      <textarea ref={ref} value={v} onChange={(e) => setV(e.target.value.replace(/\n/g, ''))} placeholder="Enter a title for this card"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } if (e.key === 'Escape') { setV(''); setOpen(false); } }}
        onBlur={() => { if (!v.trim()) setOpen(false); }}
        className="w-full resize-none rounded-[11px] border border-[var(--hq-line)] bg-[var(--hq-card)] px-2.5 py-2 text-[14px] text-[var(--hq-ink)] placeholder:text-[var(--hq-faint)] shadow-[0_1px_0_var(--hq-line)] outline-none focus:border-[var(--hq-terra)] focus:ring-2 focus:ring-[var(--hq-terra-wash)]" />
      <div className="flex items-center gap-1.5 mt-1.5">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={submit} className="px-3 h-8 rounded-[8px] text-[13px] font-semibold bg-[var(--hq-ink)] text-[var(--hq-card)] hover:opacity-90">Add card</button>
        <button type="button" onClick={() => { setV(''); setOpen(false); }} aria-label="Cancel" className="p-1.5 rounded-[8px] text-[var(--hq-muted)] hover:bg-[color-mix(in_srgb,var(--hq-ink)_7%,transparent)]"><Icon.x /></button>
      </div>
    </div>
  );
}

function AddList({ onAdd }: { onAdd: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) ref.current?.focus(); }, [open]);
  const submit = () => { const t = v.trim(); if (t) { onAdd(t); setV(''); } ref.current?.focus(); };
  return (
    <div className="w-[284px] flex-none">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="w-full flex items-center gap-1.5 px-3 py-3 rounded-[14px] text-[14px] font-semibold text-[var(--hq-ink)] bg-[color-mix(in_srgb,var(--hq-card)_45%,transparent)] hover:bg-[color-mix(in_srgb,var(--hq-card)_70%,transparent)] border border-dashed border-[var(--hq-line-strong)] transition-colors">
          <Icon.plus /> Add another list
        </button>
      ) : (
        <div className="rounded-[14px] bg-[var(--hq-list)] p-2 hq-pop-in">
          <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} placeholder="Enter list name"
            onKeyDown={(e) => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') { setV(''); setOpen(false); } }}
            className="w-full h-9 px-2.5 rounded-[9px] border border-[var(--hq-terra)] bg-[var(--hq-card)] text-[14px] text-[var(--hq-ink)] placeholder:text-[var(--hq-faint)] outline-none ring-2 ring-[var(--hq-terra-wash)]" />
          <div className="flex items-center gap-1.5 mt-2">
            <button type="button" onClick={submit} className="px-3 h-8 rounded-[8px] text-[13px] font-semibold bg-[var(--hq-ink)] text-[var(--hq-card)]">Add list</button>
            <button type="button" onClick={() => { setV(''); setOpen(false); }} aria-label="Cancel" className="p-1.5 rounded-[8px] text-[var(--hq-muted)] hover:bg-[color-mix(in_srgb,var(--hq-ink)_7%,transparent)]"><Icon.x /></button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */

function ListMenu({ onAddTop, onArchive, onClose, features, hasCards, onDelete }: { onAddTop: () => void; onArchive: () => void; onClose: () => void; features: boolean; hasCards: boolean; onDelete: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  const row = 'w-full flex items-center gap-2 px-3 py-2 text-left text-[13.5px] rounded-[8px] hover:bg-[var(--hq-well)] disabled:opacity-45';
  return (
    <div ref={ref} role="menu" className="absolute right-1 top-10 z-30 w-56 p-1.5 rounded-[12px] bg-[var(--hq-card)] border border-[var(--hq-line)] shadow-[var(--hq-shadow-lift)] text-[var(--hq-ink)] hq-pop-in">
      <button type="button" role="menuitem" className={row} onClick={() => { onAddTop(); onClose(); }}><Icon.plus /> Add card at the top</button>
      <button type="button" role="menuitem" className={row} disabled={!features} title={features ? '' : 'Run the board SQL to turn on archive'} onClick={() => { onArchive(); onClose(); }}><Icon.archive /> Archive this list</button>
      {!hasCards && <button type="button" role="menuitem" className={`${row} text-[var(--hq-terra-ink)]`} onClick={() => { onDelete(); onClose(); }}><Icon.trash /> Delete empty list</button>}
    </div>
  );
}

/** What a list looks like while you carry it. */
function ListFace({ list, cards, labels }: { list: BoardList; cards: BoardCard[]; labels: BoardPayload['labels'] }) {
  return (
    <section className="hq-list hq-list-lifted w-[284px] flex flex-col max-h-[70vh] rounded-[14px] bg-[var(--hq-list)] overflow-hidden cursor-grabbing">
      <header className="flex items-center gap-1 px-4 pt-3.5 pb-2">
        <span className="flex-1 text-[14px] font-semibold text-[var(--hq-ink)] truncate">{list.name}</span>
        <span className="text-[12px] tabular-nums text-[var(--hq-faint)]">{cards.length}</span>
      </header>
      <div className="grid gap-2 px-2 pb-3 overflow-hidden">{cards.map((c) => <CardFace key={c.id} card={c} labels={labels} />)}</div>
    </section>
  );
}

function ListColumn({ list, cards, labels, filtering, features, onOpen, onAddCard, onRename, onArchive, onDelete }: {
  list: BoardList; cards: BoardCard[]; labels: BoardPayload['labels']; filtering: boolean; features: boolean;
  onOpen: (id: string) => void; onAddCard: (listId: string, title: string, top?: boolean) => void;
  onRename: (id: string, name: string) => void; onArchive: (id: string) => void; onDelete: (id: string) => void;
}) {
  const sortable = useSortable({ id: L(list.id), data: { type: 'list' }, disabled: filtering, transition: { duration: 240, easing: EASE } });
  const drop = useDroppable({ id: D(list.id), data: { type: 'drop', listId: list.id } });
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(list.name);
  const [menu, setMenu] = useState(false);
  const [adding, setAdding] = useState(false);
  const [topAdd, setTopAdd] = useState(false);
  const [topTitle, setTopTitle] = useState('');
  useEffect(() => setName(list.name), [list.name]);
  const save = () => { const n = name.trim(); setEditing(false); if (n && n !== list.name) onRename(list.id, n); else setName(list.name); };
  const dragging = sortable.isDragging;

  return (
    <section ref={sortable.setNodeRef}
      style={{ transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }}
      className={`hq-list relative w-[284px] flex-none flex flex-col max-h-full rounded-[14px] ${dragging ? 'bg-[var(--hq-line)]' : 'bg-[var(--hq-list)]'}`}
      aria-label={list.name}>
      <div className={dragging ? 'invisible' : 'contents'}>
        <header className="flex items-center gap-1 pl-2 pr-1 pt-2 pb-1" {...sortable.attributes} {...sortable.listeners} style={{ cursor: filtering ? 'default' : 'grab' }}>
          {editing ? (
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onBlur={save} onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') save(); if (e.key === 'Escape') { setName(list.name); setEditing(false); } }}
              className="flex-1 min-w-0 h-8 px-2 rounded-[8px] border border-[var(--hq-terra)] bg-[var(--hq-card)] text-[14px] font-semibold text-[var(--hq-ink)] outline-none ring-2 ring-[var(--hq-terra-wash)]" />
          ) : (
            <button type="button" onClick={() => { if (!justDragged()) setEditing(true); }} className="flex-1 min-w-0 text-left px-2 h-8 rounded-[8px] text-[14px] font-semibold text-[var(--hq-ink)] truncate hover:bg-[color-mix(in_srgb,var(--hq-ink)_6%,transparent)]" title="Rename list">
              {list.name}
            </button>
          )}
          <span className="text-[12px] tabular-nums text-[var(--hq-faint)] px-1">{cards.length}</span>
          <button type="button" aria-label={`${list.name} actions`} onPointerDown={(e) => e.stopPropagation()} onClick={() => setMenu((m) => !m)} className="p-1.5 rounded-[8px] text-[var(--hq-muted)] hover:bg-[color-mix(in_srgb,var(--hq-ink)_7%,transparent)] hover:text-[var(--hq-ink)]"><Icon.dots /></button>
          {menu && <ListMenu features={features} hasCards={list.cards.length > 0} onClose={() => setMenu(false)} onAddTop={() => setTopAdd(true)} onArchive={() => onArchive(list.id)} onDelete={() => onDelete(list.id)} />}
        </header>

        {topAdd && (
          <div className="px-2 pb-1 hq-pop-in">
            <textarea autoFocus value={topTitle} onChange={(e) => setTopTitle(e.target.value.replace(/\n/g, ''))} placeholder="Enter a title for this card"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (topTitle.trim()) { onAddCard(list.id, topTitle.trim(), true); setTopTitle(''); } } if (e.key === 'Escape') { setTopTitle(''); setTopAdd(false); } }}
              onBlur={() => { if (!topTitle.trim()) setTopAdd(false); }}
              className="w-full h-14 resize-none rounded-[11px] border border-[var(--hq-terra)] bg-[var(--hq-card)] px-2.5 py-2 text-[14px] text-[var(--hq-ink)] outline-none ring-2 ring-[var(--hq-terra-wash)]" />
          </div>
        )}

        <div ref={drop.setNodeRef} className="hq-noscrollbar flex-1 min-h-[8px] overflow-y-auto px-2 pb-1">
          <SortableContext items={cards.map((c) => C(c.id))} strategy={verticalListSortingStrategy}>
            <div className="grid gap-2 pb-1">
              {cards.map((c) => <SortableCard key={c.id} card={c} labels={labels} disabled={filtering} onOpen={onOpen} />)}
            </div>
          </SortableContext>
          {filtering && list.cards.length > 0 && cards.length === 0 && <p className="px-1 py-2 text-[12.5px] text-[var(--hq-faint)]">No matching cards</p>}
        </div>

        <div className="px-2 pb-2 pt-1">
          <AddCard open={adding} setOpen={setAdding} onAdd={(t) => onAddCard(list.id, t)} />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Archive drawer                                                      */
/* ------------------------------------------------------------------ */

function ArchiveDrawer({ data, onClose, onOpen, send }: { data: BoardPayload; onClose: () => void; onOpen: (id: string) => void; send: ReturnType<typeof useBoard>['send'] }) {
  const [tab, setTab] = useState<'cards' | 'lists'>('cards');
  const [confirm, setConfirm] = useState<string | null>(null);
  const listName = (id: string) => [...data.lists, ...data.archivedLists].find((l) => l.id === id)?.name || '';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const small = 'px-2.5 h-7 rounded-[7px] text-[12.5px] font-semibold';
  return (
    <div className="fixed inset-0 z-[65]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="absolute right-0 top-0 h-full w-[min(380px,100vw)] bg-[var(--hq-card)] border-l border-[var(--hq-line)] shadow-[var(--hq-shadow-lift)] flex flex-col hq-slide-in" aria-label="Archive">
        <header className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 className="font-serif italic text-[28px] leading-none text-[var(--hq-ink)]">Archive</h2>
          <button type="button" onClick={onClose} aria-label="Close archive" className="p-1.5 rounded-lg text-[var(--hq-muted)] hover:bg-[var(--hq-well)]"><Icon.x /></button>
        </header>
        <div className="px-5 pb-3">
          <div className="inline-flex p-[3px] rounded-full bg-[var(--hq-well)] border border-[var(--hq-line)]">
            {(['cards', 'lists'] as const).map((k) => (
              <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={tab === k} className={`px-3 py-1 rounded-full text-[12.5px] font-semibold ${tab === k ? 'bg-[var(--hq-card)] text-[var(--hq-ink)] shadow-sm' : 'text-[var(--hq-muted)]'}`}>
                {k === 'cards' ? `Cards (${data.archivedCards.length})` : `Lists (${data.archivedLists.length})`}
              </button>
            ))}
          </div>
        </div>
        <div className="hq-noscrollbar flex-1 overflow-y-auto px-5 pb-6 grid content-start gap-2.5">
          {tab === 'cards' && (data.archivedCards.length === 0 ? <p className="text-[13.5px] text-[var(--hq-muted)]">Nothing archived. Archive a card from its panel and it waits here.</p> : data.archivedCards.map((c) => (
            <div key={c.id} className="rounded-[11px] border border-[var(--hq-line)] bg-[var(--hq-well)] p-3">
              <button type="button" onClick={() => onOpen(c.id)} className="text-left text-[14px] font-semibold text-[var(--hq-ink)] hover:underline underline-offset-2">{c.title}</button>
              <p className="text-[12px] text-[var(--hq-muted)] mt-0.5">From {listName(c.listId) || 'a list'}, archived {new Date(c.archivedAt!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
              <div className="flex gap-1.5 mt-2">
                <button type="button" className={`${small} bg-[var(--hq-card)] border border-[var(--hq-line)]`} onClick={() => send({ op: 'card.update', id: c.id, archived: false })}>Send to board</button>
                {confirm === c.id
                  ? <button type="button" className={`${small} bg-[var(--hq-terra)] text-[var(--hq-on-color)]`} onClick={() => send({ op: 'card.delete', id: c.id })}>Delete for good</button>
                  : <button type="button" className={`${small} text-[var(--hq-terra-ink)] hover:bg-[var(--hq-terra-wash)]`} onClick={() => setConfirm(c.id)}>Delete</button>}
              </div>
            </div>
          )))}
          {tab === 'lists' && (data.archivedLists.length === 0 ? <p className="text-[13.5px] text-[var(--hq-muted)]">No archived lists.</p> : data.archivedLists.map((l) => (
            <div key={l.id} className="rounded-[11px] border border-[var(--hq-line)] bg-[var(--hq-well)] p-3">
              <div className="text-[14px] font-semibold text-[var(--hq-ink)]">{l.name}</div>
              <p className="text-[12px] text-[var(--hq-muted)] mt-0.5">{l.cards.length} card{l.cards.length === 1 ? '' : 's'}</p>
              <div className="flex gap-1.5 mt-2">
                <button type="button" className={`${small} bg-[var(--hq-card)] border border-[var(--hq-line)]`} onClick={() => send({ op: 'list.update', id: l.id, archived: false })}>Send to board</button>
                {confirm === l.id
                  ? <button type="button" className={`${small} bg-[var(--hq-terra)] text-[var(--hq-on-color)]`} onClick={() => send({ op: 'list.delete', id: l.id })}>Delete list and its {l.cards.length} cards</button>
                  : <button type="button" className={`${small} text-[var(--hq-terra-ink)] hover:bg-[var(--hq-terra-wash)]`} onClick={() => setConfirm(l.id)}>Delete</button>}
              </div>
            </div>
          )))}
        </div>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Board                                                               */
/* ------------------------------------------------------------------ */

export function BoardView() {
  const { data, setData, error, setError, loadError, send } = useBoard();
  const [layout, setLayout] = useState<Layout | null>(null);
  const [active, setActive] = useState<{ type: 'card' | 'list'; id: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [labelFilter, setLabelFilter] = useState<string[]>([]);
  const [dueFilter, setDueFilter] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const fromList = useRef<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => { if (data && !active) setLayout(layoutOf(data)); }, [data, active]);
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(null), 6000); return () => clearTimeout(t); }, [error, setError]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') { e.preventDefault(); search.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const byId = useMemo(() => {
    const m = new Map<string, BoardCard>();
    data?.lists.forEach((l) => l.cards.forEach((c) => m.set(c.id, c)));
    return m;
  }, [data]);

  const allLabels = useMemo(() => {
    const names = new Map<string, string>();
    data?.labels.forEach((l) => names.set(l.name.toLowerCase(), l.name));
    data?.lists.forEach((l) => l.cards.forEach((c) => c.tags.forEach((t) => { if (!names.has(t.toLowerCase())) names.set(t.toLowerCase(), t); })));
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [data]);

  const filtering = !!query.trim() || labelFilter.length > 0 || dueFilter;
  const matches = useCallback((c: BoardCard) => {
    const q = query.trim().toLowerCase();
    if (q && !(`${c.title} ${c.description || ''} ${c.tags.join(' ')}`.toLowerCase().includes(q))) return false;
    if (labelFilter.length && !labelFilter.every((f) => c.tags.some((t) => t.toLowerCase() === f.toLowerCase()))) return false;
    if (dueFilter) { const s = dueState(c); if (s !== 'overdue' && s !== 'soon') return false; }
    return true;
  }, [query, labelFilter, dueFilter]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const collision: CollisionDetection = useCallback((args) => {
    if (String(args.active.id).startsWith('list:')) {
      return closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => String(c.id).startsWith('list:')) });
    }
    const cardsAndDrops = args.droppableContainers.filter((c) => !String(c.id).startsWith('list:'));
    const hits = pointerWithin({ ...args, droppableContainers: cardsAndDrops });
    const pool = hits.length ? hits : rectIntersection({ ...args, droppableContainers: cardsAndDrops });
    const card = pool.find((h) => String(h.id).startsWith('card:'));
    return card ? [card] : pool.slice(0, 1);
  }, []);

  const containerOf = (lay: Layout, cardId: string) => lay.order.find((lid) => lay.cards[lid]?.includes(cardId)) || null;

  const onDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id);
    const type = id.startsWith('list:') ? 'list' : 'card';
    setActive({ type, id: raw(id) });
    if (type === 'card' && layout) fromList.current = containerOf(layout, raw(id));
  };

  const onDragOver = (e: DragOverEvent) => {
    if (!layout || !e.over || !String(e.active.id).startsWith('card:')) return;
    const cardId = raw(e.active.id);
    const overId = String(e.over.id);
    const from = containerOf(layout, cardId);
    const to = overId.startsWith('drop:') ? raw(overId) : containerOf(layout, raw(overId));
    if (!from || !to || from === to) return;
    setLayout((lay) => {
      if (!lay) return lay;
      const src = lay.cards[from].filter((x) => x !== cardId);
      const dst = [...lay.cards[to]];
      let idx = overId.startsWith('card:') ? dst.indexOf(raw(overId)) : dst.length;
      if (overId.startsWith('card:')) {
        const r = e.over!.rect, a = e.active.rect.current.translated;
        if (a && a.top > r.top + r.height / 2) idx += 1;
      }
      dst.splice(Math.max(0, idx), 0, cardId);
      return { ...lay, cards: { ...lay.cards, [from]: src, [to]: dst } };
    });
  };

  const commit = (lay: Layout, changedLists: string[] | null, listOrder: boolean) => {
    if (!data) return;
    const cardsById = new Map<string, BoardCard>();
    data.lists.forEach((l) => l.cards.forEach((c) => cardsById.set(c.id, c)));
    const next: BoardPayload = {
      ...data,
      lists: lay.order.map((lid) => {
        const l = data.lists.find((x) => x.id === lid)!;
        return { ...l, cards: lay.cards[lid].map((cid) => ({ ...cardsById.get(cid)!, listId: lid })) };
      }),
    };
    setData(next);
    send(listOrder ? { op: 'order', lists: lay.order } : { op: 'order', cards: (changedLists || []).map((lid) => ({ listId: lid, cardIds: lay.cards[lid] })) });
  };

  const onDragEnd = (e: DragEndEvent) => {
    const a = active;
    setActive(null);
    lastDragEnd = Date.now();
    if (!layout || !a) return;
    if (a.type === 'list') {
      if (!e.over || e.active.id === e.over.id) return;
      const from = layout.order.indexOf(a.id), to = layout.order.indexOf(raw(e.over.id));
      if (from < 0 || to < 0) return;
      const lay = { ...layout, order: arrayMove(layout.order, from, to) };
      setLayout(lay);
      commit(lay, null, true);
      return;
    }
    const cardId = a.id;
    const listId = containerOf(layout, cardId);
    let lay = layout;
    if (listId && e.over && String(e.over.id).startsWith('card:')) {
      const ids = layout.cards[listId];
      const from = ids.indexOf(cardId), to = ids.indexOf(raw(e.over.id));
      if (from >= 0 && to >= 0 && from !== to) lay = { ...layout, cards: { ...layout.cards, [listId]: arrayMove(ids, from, to) } };
    }
    setLayout(lay);
    const changed = [...new Set([fromList.current, listId].filter(Boolean) as string[])];
    const before = data ? layoutOf(data) : null;
    const moved = changed.some((lid) => (before?.cards[lid] || []).join() !== (lay.cards[lid] || []).join());
    if (moved) commit(lay, changed, false);
    fromList.current = null;
  };

  const onDragCancel = () => { setActive(null); lastDragEnd = Date.now(); if (data) setLayout(layoutOf(data)); };

  // Drag the empty board to scroll sideways, like Trello.
  const pan = useRef<{ x: number; left: number } | null>(null);
  const onPanDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.hq-list, button, input, textarea, a, select')) return;
    pan.current = { x: e.clientX, left: scroller.current?.scrollLeft || 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPanMove = (e: React.PointerEvent) => { if (pan.current && scroller.current) scroller.current.scrollLeft = pan.current.left - (e.clientX - pan.current.x); };
  const onPanUp = () => { pan.current = null; };

  if (loadError) return <div className="max-w-xl rounded-2xl border border-[var(--hq-line)] bg-[var(--hq-card)] p-6 text-[var(--hq-ink)]"><p className="font-semibold">The board did not load.</p><p className="text-[14px] text-[var(--hq-muted)] mt-1">{loadError}</p></div>;
  if (!data || !layout) return <p className="text-[14px] text-[var(--hq-muted)]">Loading the board…</p>;

  const listsById = new Map(data.lists.map((l) => [l.id, l]));
  const totalCards = data.lists.reduce((s, l) => s + l.cards.length, 0);
  const shown = data.lists.reduce((s, l) => s + l.cards.filter(matches).length, 0);
  const openCard = findCard(data, openId);
  const activeCard = active?.type === 'card' ? byId.get(active.id) : null;
  const activeList = active?.type === 'list' ? listsById.get(active.id) : null;

  const addCard = (listId: string, title: string, top?: boolean) => {
    const tmp: BoardCard = { id: `tmp-${Date.now()}`, listId, title, description: null, tags: [], position: 0, createdAt: new Date().toISOString(), dueAt: null, dueDone: false, checklist: [], archivedAt: null };
    send({ op: 'card.create', listId, title, top: !!top }, (d) => ({ ...d, lists: d.lists.map((l) => (l.id === listId ? { ...l, cards: top ? [tmp, ...l.cards] : [...l.cards, tmp] } : l)) }));
  };

  return (
    <div className="flex flex-col h-[calc(100vh-112px)] min-h-[520px]">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <h1 className="font-serif italic text-[40px] sm:text-[48px] leading-[1.02] tracking-tight text-[var(--hq-ink)]">Project Board</h1>
          <p className="text-[14px] text-[var(--hq-muted)] mt-1.5">
            {data.lists.length} lists, {totalCards} cards. {filtering ? `${shown} match. Clear the filters to drag.` : 'Drag cards and lists to reorder. Press / to search.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Search cards</span>
            <Icon.search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--hq-muted)]" />
            <input ref={search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search cards"
              onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); (e.target as HTMLInputElement).blur(); } }}
              className="w-[220px] h-9 pl-8 pr-3 rounded-[10px] border border-[var(--hq-line-strong)] bg-[var(--hq-card)] text-[13.5px] text-[var(--hq-ink)] placeholder:text-[var(--hq-faint)] outline-none focus:border-[var(--hq-terra)] focus:ring-2 focus:ring-[var(--hq-terra-wash)]" />
          </label>
          <button type="button" onClick={() => setDueFilter((d) => !d)} aria-pressed={dueFilter}
            className={`h-9 px-3 inline-flex items-center gap-1.5 rounded-[10px] border text-[13px] font-semibold ${dueFilter ? 'bg-[var(--hq-ink)] text-[var(--hq-card)] border-[var(--hq-ink)]' : 'bg-[var(--hq-card)] border-[var(--hq-line-strong)] text-[var(--hq-ink)] hover:bg-[var(--hq-well)]'}`}>
            <Icon.clock /> Due soon
          </button>
          <button type="button" onClick={() => setArchiveOpen(true)} className="h-9 px-3 inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--hq-line-strong)] bg-[var(--hq-card)] text-[13px] font-semibold text-[var(--hq-ink)] hover:bg-[var(--hq-well)]">
            <Icon.archive /> Archive{data.archivedCards.length + data.archivedLists.length ? ` (${data.archivedCards.length + data.archivedLists.length})` : ''}
          </button>
        </div>
      </div>

      {allLabels.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pb-3" role="group" aria-label="Filter by label">
          <span className="text-[12.5px] text-[var(--hq-muted)] mr-1 inline-flex items-center gap-1"><Icon.tag /> Labels</span>
          {allLabels.map((n) => {
            const on = labelFilter.some((f) => f.toLowerCase() === n.toLowerCase());
            return (
              <button key={n} type="button" aria-pressed={on} onClick={() => setLabelFilter((f) => (on ? f.filter((x) => x.toLowerCase() !== n.toLowerCase()) : [...f, n]))}
                className={`rounded-[7px] transition-opacity ${on ? 'ring-2 ring-[var(--hq-ink)] ring-offset-1 ring-offset-[var(--hq-bg-solid)]' : labelFilter.length ? 'opacity-45 hover:opacity-80' : 'hover:opacity-85'}`}>
                <LabelChip name={n} color={labelColor(n, data.labels)} small />
              </button>
            );
          })}
          {filtering && <button type="button" onClick={() => { setQuery(''); setLabelFilter([]); setDueFilter(false); }} className="ml-1 text-[12.5px] font-semibold underline underline-offset-2 text-[var(--hq-ink)]">Clear filters</button>}
        </div>
      )}

      {!data.features && (
        <p className="mb-3 rounded-[12px] px-4 py-2.5 text-[13px] bg-[var(--hq-ochre-wash)] text-[var(--hq-ink)]">
          <b>Almost there.</b> Due dates, checklists, archive and label colors turn on after the board SQL runs (docs/hq/sql/03-board.sql). Everything else works now.
        </p>
      )}

      <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={onDragCancel}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}>
        <div ref={scroller} onPointerDown={onPanDown} onPointerMove={onPanMove} onPointerUp={onPanUp} onPointerCancel={onPanUp}
          className="hq-board-scroll flex-1 min-h-0 overflow-x-auto overflow-y-hidden -mx-3 sm:-mx-5 lg:-mx-8 px-3 sm:px-5 lg:px-8 pb-3">
          <div className="flex items-start gap-3 h-full">
            <SortableContext items={layout.order.map(L)} strategy={horizontalListSortingStrategy}>
              {layout.order.map((lid) => {
                const list = listsById.get(lid);
                if (!list) return null;
                const cards = (layout.cards[lid] || []).map((id) => byId.get(id)).filter(Boolean).filter((c) => !filtering || matches(c!)) as BoardCard[];
                return (
                  <ListColumn key={lid} list={list} cards={cards} labels={data.labels} filtering={filtering} features={data.features}
                    onOpen={setOpenId} onAddCard={addCard}
                    onRename={(id, name) => send({ op: 'list.update', id, name }, (d) => ({ ...d, lists: d.lists.map((l) => (l.id === id ? { ...l, name } : l)) }))}
                    onArchive={(id) => send({ op: 'list.update', id, archived: true }, (d) => ({ ...d, lists: d.lists.filter((l) => l.id !== id), archivedLists: [...d.archivedLists, { ...d.lists.find((l) => l.id === id)!, archivedAt: new Date().toISOString() }] }))}
                    onDelete={(id) => send({ op: 'list.delete', id }, (d) => ({ ...d, lists: d.lists.filter((l) => l.id !== id) }))} />
                );
              })}
            </SortableContext>
            {!filtering && <AddList onAdd={(name) => send({ op: 'list.create', name }, (d) => ({ ...d, lists: [...d.lists, { id: `tmp-${Date.now()}`, name, position: d.lists.length, archivedAt: null, cards: [] }] }))} />}
            <div className="w-1 flex-none" aria-hidden />
          </div>
        </div>
        <DragOverlay dropAnimation={{ duration: 220, easing: EASE, sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.35' } } }) }}>
          {activeCard ? <CardFace card={activeCard} labels={data.labels} lifted className="w-[268px] cursor-grabbing" /> : null}
          {activeList ? <ListFace list={activeList} cards={(layout.cards[activeList.id] || []).map((id) => byId.get(id)!).filter(Boolean)} labels={data.labels} /> : null}
        </DragOverlay>
      </DndContext>

      {openCard && (
        <CardPanel card={openCard} lists={data.lists} labels={data.labels} features={data.features} send={send} onClose={() => setOpenId(null)} />
      )}
      {archiveOpen && <ArchiveDrawer data={data} send={send} onClose={() => setArchiveOpen(false)} onOpen={(id) => { setArchiveOpen(false); setOpenId(id); }} />}

      {error && (
        <div role="status" className="fixed bottom-6 left-1/2 -translate-x-1/2 lg:left-[calc(50%+128px)] z-[80] max-w-[90vw] rounded-[12px] px-4 py-2.5 text-[13.5px] font-semibold bg-[var(--hq-ink)] text-[var(--hq-card)] shadow-[var(--hq-shadow-lift)] hq-pop-in">
          {error}
        </div>
      )}
    </div>
  );
}
