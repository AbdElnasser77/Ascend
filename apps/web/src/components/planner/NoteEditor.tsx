import { CalendarDays, Clock, Heading, ListTodo, Pin, Plus, RotateCcw, Tag, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { newId } from "../../lib/progress";
import { NOTE_COLORS, planner, usePlanner, type ChecklistItem, type Note } from "../../lib/planner";
import { MAX_CHECKLIST, parseChecklist, progress } from "./checklist";
import { COLOR_HEX, COLOR_LABEL, SaveState, fmt, useAutosize } from "./shared";

/**
 * A note in a dialog. Every change saves on its own after a short pause, so there's no Save button.
 * A note that's still empty when you close it is simply not kept.
 */
export function NoteEditor({ note, onClose, allTags }: { note: Note; onClose: () => void; allTags: string[] }) {
  const { saving, notes } = usePlanner();
  const [draft, setDraft] = useState(note);
  const edited = notes.find((n) => n.id === draft.id)?.updatedAt;
  const [confirming, setConfirming] = useState(false);
  const [showList, setShowList] = useState(note.checklist.length > 0);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useAutosize(bodyRef, draft.body);

  const update = (patch: Partial<Note>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    planner.save(next);
  };

  // Escape closes; focus goes back to where it was
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.classList.add("modal-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("modal-open");
      before?.focus?.();
    };
  }, [onClose]);

  // ---- checklist ----
  const setItems = (checklist: ChecklistItem[]) => update({ checklist });
  const listRefs = useRef(new Map<string, HTMLInputElement>());
  const [focusId, setFocusId] = useState<string | null>(null);
  useEffect(() => {
    if (focusId) listRefs.current.get(focusId)?.focus();
  }, [focusId]);
  /** insert rows after the given row (or at the end), and focus the last one */
  const insert = (rows: ChecklistItem[], after?: string, replace = false) => {
    const items = [...draft.checklist];
    const at = after ? items.findIndex((c) => c.id === after) : -1;
    const i = at === -1 ? items.length : at + 1;
    items.splice(replace && at !== -1 ? at : i, replace && at !== -1 ? 1 : 0, ...rows);
    setItems(items.slice(0, MAX_CHECKLIST));
    setShowList(true);
    setFocusId(rows[rows.length - 1]?.id ?? null);
  };
  const addItem = (after?: string, heading = false) =>
    insert([heading ? { id: newId(), text: "", done: false, heading: true } : { id: newId(), text: "", done: false }], after);
  const itemKey = (e: KeyboardEvent<HTMLInputElement>, item: ChecklistItem, i: number) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addItem(item.id);
    } else if (e.key === "Backspace" && !item.text) {
      e.preventDefault();
      setItems(draft.checklist.filter((c) => c.id !== item.id));
      setFocusId(draft.checklist[i - 1]?.id ?? null);
    }
  };
  const { done: doneCount, total } = progress(draft.checklist);

  // pasting a list ("[ ] item" lines, or bullets) turns it into checklist rows, with its headings as sections
  const pasteList = (e: ClipboardEvent<HTMLElement>, after?: ChecklistItem) => {
    const rows = parseChecklist(e.clipboardData.getData("text"));
    if (!rows) return;
    e.preventDefault();
    insert(rows, after?.id, Boolean(after && !after.text));
  };

  // reset unticks everything; it asks once first
  const [resetting, setResetting] = useState(false);
  useEffect(() => {
    if (!resetting) return;
    const id = window.setTimeout(() => setResetting(false), 3000);
    return () => window.clearTimeout(id);
  }, [resetting]);
  const reset = () => {
    if (!resetting) return setResetting(true);
    setItems(draft.checklist.map((c) => ({ ...c, done: false })));
    setResetting(false);
  };
  /** the item count under each heading */
  const sectionCount = (i: number) => {
    let done = 0;
    let n = 0;
    for (let j = i + 1; j < draft.checklist.length && !draft.checklist[j].heading; j++) {
      n++;
      if (draft.checklist[j].done) done++;
    }
    return { done, n };
  };

  // ---- tags ----
  const [tag, setTag] = useState("");
  const addTag = (raw: string) => {
    const t = raw.trim().replace(/^#/, "").toLowerCase().slice(0, 24);
    if (t && !draft.tags.includes(t) && draft.tags.length < 8) update({ tags: [...draft.tags, t] });
    setTag("");
  };
  const suggestions = allTags.filter((t) => !draft.tags.includes(t) && (!tag || t.startsWith(tag.toLowerCase()))).slice(0, 6);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        className="note-editor"
        role="dialog"
        aria-modal="true"
        aria-label={draft.title || "Note"}
        style={{ ["--note" as string]: COLOR_HEX[draft.color] }}
      >
        <div className="ne-top">
          <div className="ne-colors" role="radiogroup" aria-label="Colour">
            {NOTE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={draft.color === c}
                aria-label={COLOR_LABEL[c]}
                title={COLOR_LABEL[c]}
                className={`ne-color ${c} ${draft.color === c ? "on" : ""}`}
                style={{ ["--c" as string]: COLOR_HEX[c] }}
                onClick={() => update({ color: c })}
              />
            ))}
          </div>
          <div className="ne-actions">
            <button
              type="button"
              className={`plan-icon-btn ${draft.pinned ? "pinned" : ""}`}
              aria-pressed={draft.pinned}
              title={draft.pinned ? "Unpin" : "Pin to the top"}
              aria-label={draft.pinned ? "Unpin" : "Pin"}
              onClick={() => update({ pinned: !draft.pinned })}
            >
              <Pin size={17} />
            </button>
            <button type="button" className="plan-icon-btn danger" title="Delete note" aria-label="Delete note" onClick={() => setConfirming(true)}>
              <Trash2 size={17} />
            </button>
            <button type="button" className="plan-icon-btn" title="Close (Esc)" aria-label="Close" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        {confirming && (
          <div className="plan-confirm ne-confirm" role="alert">
            <span>Delete this note? This can't be undone.</span>
            <button
              type="button"
              className="ghost-btn small danger"
              onClick={() => {
                planner.remove(draft.id);
                onClose();
              }}
            >
              Delete
            </button>
            <button type="button" className="ghost-btn small" onClick={() => setConfirming(false)}>
              Keep
            </button>
          </div>
        )}

        <div className="ne-scroll">
          <input
            className="ne-title"
            value={draft.title}
            maxLength={120}
            placeholder="Title"
            aria-label="Title"
            autoFocus={!draft.title}
            onChange={(e) => update({ title: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && bodyRef.current?.focus()}
          />
          <textarea
            ref={bodyRef}
            className="ne-body"
            value={draft.body}
            maxLength={20000}
            placeholder="Write anything: ideas, plans, what's on your mind…"
            aria-label="Note"
            rows={4}
            onChange={(e) => update({ body: e.target.value })}
            onPaste={(e) => pasteList(e)}
          />

          {(showList || draft.checklist.length > 0) && (
            <div className="ne-list">
              <div className="ne-list-head">
                <span>
                  <ListTodo size={15} aria-hidden="true" /> Checklist
                </span>
                {total > 0 && (
                  <span className="ne-progress" aria-label={`${doneCount} of ${total} done`}>
                    <span className="ne-track">
                      <i style={{ width: `${(doneCount / total) * 100}%` }} />
                    </span>
                    <b>
                      {doneCount}/{total}
                    </b>
                  </span>
                )}
              </div>
              <ul>
                {draft.checklist.map((item, i) => {
                  const ref = (el: HTMLInputElement | null) => {
                    if (el) listRefs.current.set(item.id, el);
                    else listRefs.current.delete(item.id);
                  };
                  const setText = (text: string) => setItems(draft.checklist.map((c) => (c.id === item.id ? { ...c, text } : c)));
                  const remove = (
                    <button
                      type="button"
                      className="ne-x"
                      aria-label={item.heading ? "Remove section heading" : "Remove item"}
                      onClick={() => setItems(draft.checklist.filter((c) => c.id !== item.id))}
                    >
                      <X size={14} />
                    </button>
                  );
                  if (item.heading) {
                    const sc = sectionCount(i);
                    return (
                      <li key={item.id} className={`ne-section ${sc.n && sc.done === sc.n ? "complete" : ""}`}>
                        <input
                          ref={ref}
                          value={item.text}
                          maxLength={200}
                          placeholder="Section"
                          aria-label="Section heading"
                          onChange={(e) => setText(e.target.value)}
                          onKeyDown={(e) => itemKey(e, item, i)}
                          onPaste={(e) => pasteList(e, item)}
                        />
                        {sc.n > 0 && (
                          <span className="ne-section-count">
                            {sc.done}/{sc.n}
                          </span>
                        )}
                        {remove}
                      </li>
                    );
                  }
                  return (
                    <li key={item.id} className={item.done ? "done" : ""}>
                      <button
                        type="button"
                        className="ne-check"
                        role="checkbox"
                        aria-checked={item.done}
                        aria-label={item.text || "Item"}
                        onClick={() => setItems(draft.checklist.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)))}
                      />
                      <input
                        ref={ref}
                        value={item.text}
                        maxLength={200}
                        placeholder="List item"
                        aria-label="List item"
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => itemKey(e, item, i)}
                        onPaste={(e) => pasteList(e, item)}
                      />
                      {remove}
                    </li>
                  );
                })}
              </ul>
              <div className="ne-list-actions">
                {draft.checklist.length < MAX_CHECKLIST && (
                  <>
                    <button type="button" className="ne-add-item" onClick={() => addItem()}>
                      <Plus size={15} aria-hidden="true" /> Add item
                    </button>
                    <button type="button" className="ne-add-item" onClick={() => addItem(undefined, true)}>
                      <Heading size={15} aria-hidden="true" /> Add section
                    </button>
                  </>
                )}
                {doneCount > 0 && (
                  <button type="button" className={`ne-add-item ne-reset ${resetting ? "armed" : ""}`} onClick={reset}>
                    <RotateCcw size={14} aria-hidden="true" /> {resetting ? `Untick all ${doneCount}?` : "Reset checklist"}
                  </button>
                )}
              </div>
              {draft.checklist.length === 0 && <p className="ne-hint">Tip: paste a list with “[ ]” lines and it sets itself up, sections included.</p>}
            </div>
          )}

          <div className="ne-fields">
            <label className="ne-field">
              <CalendarDays size={15} aria-hidden="true" />
              <input
                type="date"
                value={draft.day ?? ""}
                aria-label="Day"
                onChange={(e) => update({ day: e.target.value || null, time: e.target.value ? draft.time : null })}
              />
              {draft.day && (
                <button type="button" className="ne-x" aria-label="Clear day" onClick={() => update({ day: null, time: null })}>
                  <X size={13} />
                </button>
              )}
            </label>
            {draft.day && (
              <label className="ne-field">
                <Clock size={15} aria-hidden="true" />
                <input type="time" value={draft.time ?? ""} aria-label="Time" onChange={(e) => update({ time: e.target.value || null })} />
                {draft.time && (
                  <button type="button" className="ne-x" aria-label="Clear time" onClick={() => update({ time: null })}>
                    <X size={13} />
                  </button>
                )}
              </label>
            )}
            {!showList && draft.checklist.length === 0 && (
              <button
                type="button"
                className="ne-field ne-field-btn"
                onClick={() => {
                  setShowList(true);
                  addItem();
                }}
              >
                <ListTodo size={15} aria-hidden="true" /> Add a checklist
              </button>
            )}
          </div>

          <div className="ne-tags">
            <Tag size={15} aria-hidden="true" />
            {draft.tags.map((t) => (
              <span key={t} className="tag-chip">
                #{t}
                <button type="button" aria-label={`Remove tag ${t}`} onClick={() => update({ tags: draft.tags.filter((x) => x !== t) })}>
                  <X size={12} />
                </button>
              </span>
            ))}
            {draft.tags.length < 8 && (
              <input
                value={tag}
                maxLength={25}
                placeholder={draft.tags.length ? "Add tag" : "Add a tag, e.g. work"}
                aria-label="Add tag"
                onChange={(e) => (e.target.value.endsWith(",") ? addTag(e.target.value.slice(0, -1)) : setTag(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag(tag);
                  } else if (e.key === "Backspace" && !tag && draft.tags.length) update({ tags: draft.tags.slice(0, -1) });
                }}
                onBlur={() => tag && addTag(tag)}
              />
            )}
          </div>
          {suggestions.length > 0 && draft.tags.length < 8 && (
            <div className="ne-suggest">
              {suggestions.map((t) => (
                <button key={t} type="button" className="tag-chip ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => addTag(t)}>
                  #{t}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ne-foot">
          <SaveState saving={saving} />
          <span className="muted small">
            {draft.day ? `${fmt.short(draft.day)}${draft.time ? ` · ${fmt.time(draft.time)}` : ""} · ` : ""}
            {edited ? `Edited ${fmt.ago(edited)}` : "New note"}
          </span>
          <button type="button" className="primary-btn small" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
