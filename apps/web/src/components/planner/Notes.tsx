import { CalendarDays, Pin, Plus, Search, StickyNote, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NOTE_COLORS, planner, type Note, type NoteColor } from "../../lib/planner";
import { parseChecklist, progress, sections } from "./checklist";
import { COLOR_HEX, COLOR_LABEL, fmt, headline } from "./shared";

type Filter = { q: string; tag: string | null; color: NoteColor | null; pinned: boolean };

/** every note, searchable, filterable by tag and colour, pinned ones first */
export function NotesView({ notes, today, onOpen }: { notes: Note[]; today: string; onOpen: (n: Note) => void }) {
  const [f, setF] = useState<Filter>({ q: "", tag: null, color: null, pinned: false });
  const tags = useMemo(() => tagCounts(notes), [notes]);

  // "N" starts a new note when you're not typing somewhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t.closest("input, textarea, [contenteditable], [role=dialog]")) return;
      e.preventDefault();
      onOpen(planner.blank());
    };
    // pasting anywhere on the board (outside a text field) makes a new note from the clipboard;
    // a list becomes a checklist, its first line the title when it's a heading of its own
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable], [role=dialog]")) return;
      const text = e.clipboardData?.getData("text")?.trim();
      if (!text) return;
      e.preventDefault();
      const rows = parseChecklist(text);
      let note;
      if (rows) note = planner.blank({ checklist: rows });
      else {
        const [first, ...rest] = text.split(/\r?\n/);
        const short = first.length <= 80 && rest.length > 0;
        note = planner.blank({ title: short ? first.trim().slice(0, 120) : "", body: (short ? rest.join("\n") : text).trim().slice(0, 20000) });
      }
      // it already has content, so keep it right away
      planner.save(note, { delay: 0 });
      onOpen(note);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, [onOpen]);

  const q = f.q.trim().toLowerCase();
  const shown = notes.filter(
    (n) =>
      (!f.tag || n.tags.includes(f.tag)) &&
      (!f.color || n.color === f.color) &&
      (!f.pinned || n.pinned) &&
      (!q ||
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        n.tags.some((t) => t.includes(q.replace(/^#/, ""))) ||
        n.checklist.some((c) => c.text.toLowerCase().includes(q))),
  );
  const pinned = shown.filter((n) => n.pinned);
  const others = shown.filter((n) => !n.pinned);
  const filtering = Boolean(q || f.tag || f.color || f.pinned);

  return (
    <div className="notes-view">
      <div className="notes-toolbar">
        <label className="search-field">
          <Search size={16} aria-hidden="true" />
          <input value={f.q} placeholder="Search notes, lists and #tags" aria-label="Search notes" onChange={(e) => setF({ ...f, q: e.target.value })} />
          {f.q && (
            <button type="button" aria-label="Clear search" onClick={() => setF({ ...f, q: "" })}>
              <X size={14} />
            </button>
          )}
        </label>
        <button type="button" className="primary-btn" onClick={() => onOpen(planner.blank())} title="New note (N)">
          <Plus size={17} aria-hidden="true" /> New note
        </button>
      </div>

      {(notes.length > 0 || filtering) && (
        <div className="notes-filters" role="toolbar" aria-label="Filter notes">
          <button type="button" className={`chip ${!filtering ? "on" : ""}`} onClick={() => setF({ q: f.q, tag: null, color: null, pinned: false })}>
            All <b>{notes.length}</b>
          </button>
          <button type="button" className={`chip ${f.pinned ? "on" : ""}`} aria-pressed={f.pinned} onClick={() => setF({ ...f, pinned: !f.pinned })}>
            <Pin size={13} aria-hidden="true" /> Pinned
          </button>
          {tags.map(([t, count]) => (
            <button
              key={t}
              type="button"
              className={`chip ${f.tag === t ? "on" : ""}`}
              aria-pressed={f.tag === t}
              onClick={() => setF({ ...f, tag: f.tag === t ? null : t })}
            >
              #{t} <b>{count}</b>
            </button>
          ))}
          <span className="chip-sep" aria-hidden="true" />
          {NOTE_COLORS.filter((c) => c !== "none" && notes.some((n) => n.color === c)).map((c) => (
            <button
              key={c}
              type="button"
              className={`chip-dot ${f.color === c ? "on" : ""}`}
              aria-pressed={f.color === c}
              aria-label={`${COLOR_LABEL[c]} notes`}
              title={COLOR_LABEL[c]}
              style={{ ["--c" as string]: COLOR_HEX[c] }}
              onClick={() => setF({ ...f, color: f.color === c ? null : c })}
            />
          ))}
        </div>
      )}

      {notes.length === 0 ? (
        <div className="planner-empty">
          <span className="planner-empty-icon" aria-hidden="true">
            <StickyNote size={26} />
          </span>
          <h3>Your notes live here</h3>
          <p className="muted">Ideas, plans, lists, anything. Give a note a day and it shows up on your calendar too.</p>
          <button type="button" className="primary-btn" onClick={() => onOpen(planner.blank())}>
            <Plus size={17} aria-hidden="true" /> Write your first note
          </button>
        </div>
      ) : shown.length === 0 ? (
        <p className="empty notes-none">No notes match. Try another search or filter.</p>
      ) : (
        <>
          {pinned.length > 0 && (
            <>
              <h3 className="notes-group">
                <Pin size={13} aria-hidden="true" /> Pinned
              </h3>
              <div className="notes-grid">
                {pinned.map((n) => (
                  <NoteCard key={n.id} note={n} today={today} onOpen={onOpen} />
                ))}
              </div>
            </>
          )}
          {others.length > 0 && (
            <>
              {pinned.length > 0 && <h3 className="notes-group">Others</h3>}
              <div className="notes-grid">
                {others.map((n) => (
                  <NoteCard key={n.id} note={n} today={today} onOpen={onOpen} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function tagCounts(notes: Note[]) {
  const m = new Map<string, number>();
  notes.forEach((n) => n.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function NoteCard({ note: n, today, onOpen }: { note: Note; today: string; onOpen: (n: Note) => void }) {
  const { done, total } = progress(n.checklist);
  const parts = sections(n.checklist);
  const sectioned = parts.some((p) => p.heading);
  const items = n.checklist.filter((c) => !c.heading).slice(0, 5);
  const when = n.day ? fmt.relative(n.day, today) ?? fmt.short(n.day) : null;
  const overdue = n.day && n.day < today && !n.done;

  return (
    <article className={`note-card ${n.color}`} style={{ ["--note" as string]: COLOR_HEX[n.color] }}>
      <button type="button" className="note-card-hit" onClick={() => onOpen(n)} aria-label={`Open note: ${headline(n)}`} />
      <div className="note-card-head">
        {n.title.trim() && <h4>{n.title}</h4>}
        <button
          type="button"
          className={`note-pin ${n.pinned ? "on" : ""}`}
          aria-pressed={n.pinned}
          aria-label={n.pinned ? "Unpin" : "Pin"}
          title={n.pinned ? "Unpin" : "Pin"}
          onClick={() => planner.patch(n.id, { pinned: !n.pinned })}
        >
          <Pin size={14} />
        </button>
      </div>
      {n.body.trim() && <p className="note-card-body">{n.body}</p>}
      {sectioned && (
        <ul className="note-card-sections">
          {parts.slice(0, 8).map((p, i) => {
            const d = p.items.filter((c) => c.done).length;
            const pct = p.items.length ? (d / p.items.length) * 100 : 0;
            return (
              <li key={p.heading?.id ?? i} className={p.items.length && d === p.items.length ? "complete" : ""}>
                <span className="ncs-name">{p.heading?.text || "General"}</span>
                <span className="ncs-bar" aria-hidden="true">
                  <i style={{ width: `${pct}%` }} />
                </span>
                <span className="ncs-count">
                  {d}/{p.items.length}
                </span>
              </li>
            );
          })}
          {parts.length > 8 && <li className="more">+{parts.length - 8} more sections</li>}
        </ul>
      )}
      {!sectioned && items.length > 0 && (
        <ul className="note-card-list">
          {items.map((c) => (
            <li key={c.id} className={c.done ? "done" : ""}>
              <button
                type="button"
                className="ne-check"
                role="checkbox"
                aria-checked={c.done}
                aria-label={c.text || "Item"}
                onClick={() => planner.patch(n.id, { checklist: n.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) })}
              />
              <span>{c.text || <i className="muted">Empty item</i>}</span>
            </li>
          ))}
          {total > items.length && <li className="more">+{total - items.length} more</li>}
        </ul>
      )}
      {(n.tags.length > 0 || when || total > 0) && (
        <div className="note-card-foot">
          {when && (
            <span className={`when-chip ${overdue ? "late" : ""} ${n.done ? "done" : ""}`}>
              <CalendarDays size={12} aria-hidden="true" />
              {when}
              {n.time ? ` · ${fmt.time(n.time)}` : ""}
            </span>
          )}
          {total > 0 && (
            <span className={`when-chip ${done === total ? "complete" : ""}`}>
              {Math.round((done / total) * 100)}% · {done}/{total}
            </span>
          )}
          {n.tags.map((t) => (
            <span key={t} className="tag-chip small">
              #{t}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
