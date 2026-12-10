import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api";
import { newId } from "./progress";

/**
 * The planner's notes and daily log. Separate from the journey: nothing here earns XP.
 * Changes show instantly and save in the background; quick edits to the same note are merged into one save.
 */

export const NOTE_COLORS = ["none", "violet", "blue", "green", "amber", "rose"] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];
/** a checklist row; a heading starts a section and is never ticked */
export type ChecklistItem = { id: string; text: string; done: boolean; heading?: boolean };
export type Note = {
  id: string;
  title: string;
  body: string;
  checklist: ChecklistItem[];
  color: NoteColor;
  tags: string[];
  pinned: boolean;
  day: string | null;
  time: string | null;
  done: boolean;
  createdAt: string;
  updatedAt: string;
};
export type DayLog = { day: string; body: string; mood: number | null; updatedAt: string };

type State = { status: "loading" | "ready" | "error"; notes: Note[]; logs: DayLog[]; error: string | null; saving: number };

let state: State = { status: "loading", notes: [], logs: [], error: null, saving: 0 };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

let loading: Promise<void> | null = null;
function load() {
  loading ??= api<{ notes: Note[]; logs: DayLog[] }>("/planner")
    .then((d) => set({ status: "ready", notes: d.notes, logs: d.logs, error: null }))
    .catch((e: Error) => {
      loading = null;
      set({ status: "error", error: e.message });
    });
  return loading;
}

/** forget everything, e.g. when the account signs out */
export function resetPlanner() {
  loading = null;
  state = { status: "loading", notes: [], logs: [], error: null, saving: 0 };
}

const timers = new Map<string, number>();
/** run a save after a short pause; a newer save for the same key replaces it */
function debounce(key: string, ms: number, fn: () => Promise<unknown>) {
  window.clearTimeout(timers.get(key));
  if (!timers.has(key)) set({ saving: state.saving + 1 });
  timers.set(
    key,
    window.setTimeout(async () => {
      timers.delete(key);
      try {
        await fn();
      } catch (e) {
        set({ error: (e as Error).message });
      } finally {
        set({ saving: state.saving - 1 });
      }
    }, ms),
  );
}

const now = () => new Date().toISOString();
const payload = (n: Note) => {
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = n;
  return JSON.stringify(rest);
};
const isEmpty = (n: Note) => !n.title.trim() && !n.body.trim() && n.checklist.length === 0;

export const planner = {
  /** a blank note, not saved until it has something in it */
  blank(patch: Partial<Note> = {}): Note {
    return {
      id: newId(),
      title: "",
      body: "",
      checklist: [],
      color: "none",
      tags: [],
      pinned: false,
      day: null,
      time: null,
      done: false,
      createdAt: now(),
      updatedAt: now(),
      ...patch,
    };
  },

  /** create or update a note; empty notes aren't saved */
  save(note: Note, { delay = 500 }: { delay?: number } = {}) {
    const next = { ...note, updatedAt: now() };
    const exists = state.notes.some((n) => n.id === note.id);
    if (isEmpty(next)) {
      if (exists) planner.remove(note.id);
      return;
    }
    set({ notes: exists ? state.notes.map((n) => (n.id === note.id ? next : n)) : [next, ...state.notes] });
    debounce(`note:${note.id}`, delay, () => api(`/notes/${note.id}`, { method: "PUT", body: payload(next) }));
  },

  patch(id: string, patch: Partial<Note>) {
    const n = state.notes.find((x) => x.id === id);
    if (n) planner.save({ ...n, ...patch }, { delay: 0 });
  },

  remove(id: string) {
    window.clearTimeout(timers.get(`note:${id}`));
    if (timers.delete(`note:${id}`)) set({ saving: state.saving - 1 });
    set({ notes: state.notes.filter((n) => n.id !== id) });
    api(`/notes/${id}`, { method: "DELETE" }).catch((e: Error) => set({ error: e.message }));
  },

  /** write the day's log; an empty one is removed */
  saveLog(day: string, body: string, mood: number | null) {
    const rest = state.logs.filter((l) => l.day !== day);
    const empty = !body.trim() && mood === null;
    set({
      logs: empty ? rest : [{ day, body, mood, updatedAt: now() }, ...rest].sort((a, b) => (a.day < b.day ? 1 : -1)),
    });
    debounce(`log:${day}`, 600, () => api(`/logs/${day}`, { method: "PUT", body: JSON.stringify({ body, mood }) }));
  },

  dismissError: () => set({ error: null }),
};

export function usePlanner() {
  const s = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    load();
  }, []);
  return s;
}
