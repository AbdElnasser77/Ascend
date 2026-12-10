import { Annoyed, Frown, Laugh, Meh, Smile, type LucideIcon } from "lucide-react";
import { useLayoutEffect, type RefObject } from "react";
import { addDays } from "../../lib/dates";
import type { Note, NoteColor } from "../../lib/planner";

export const MOODS: { value: number; label: string; icon: LucideIcon; color: string }[] = [
  { value: 1, label: "Rough", icon: Frown, color: "#f87171" },
  { value: 2, label: "Low", icon: Annoyed, color: "#fb923c" },
  { value: 3, label: "Okay", icon: Meh, color: "#fbbf24" },
  { value: 4, label: "Good", icon: Smile, color: "#4ade80" },
  { value: 5, label: "Great", icon: Laugh, color: "#c8a2ff" },
];
export const moodOf = (v: number | null | undefined) => MOODS.find((m) => m.value === v) ?? null;

export const COLOR_HEX: Record<NoteColor, string> = {
  none: "#8a7f9c",
  violet: "#a874f0",
  blue: "#60a5fa",
  green: "#4ade80",
  amber: "#fbbf24",
  rose: "#fb7185",
};
export const COLOR_LABEL: Record<NoteColor, string> = {
  none: "No colour",
  violet: "Violet",
  blue: "Blue",
  green: "Green",
  amber: "Amber",
  rose: "Rose",
};

const local = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const fmt = {
  weekday: (iso: string) => local(iso).toLocaleDateString(undefined, { weekday: "long" }),
  monthDay: (iso: string) => local(iso).toLocaleDateString(undefined, { month: "long", day: "numeric" }),
  short: (iso: string) => local(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
  monthYear: (y: number, m: number) => new Date(y, m, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }),
  time: (t: string) => new Date(`2000-01-01T${t}`).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
  /** "Today", "Tomorrow", "Yesterday", or null */
  relative(iso: string, today: string) {
    if (iso === today) return "Today";
    if (iso === addDays(today, 1)) return "Tomorrow";
    if (iso === addDays(today, -1)) return "Yesterday";
    return null;
  },
  ago(ts: string) {
    const s = (Date.now() - Date.parse(ts)) / 1000;
    if (s < 45) return "just now";
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  },
};

/** the note's title, or its first line of text, or its first checklist item */
export function headline(n: Note) {
  if (n.title.trim()) return n.title.trim();
  const line = n.body.split("\n").find((l) => l.trim());
  if (line) return line.trim();
  return n.checklist[0]?.text.trim() || "Untitled";
}

/** grow a textarea to fit its text */
export function useAutosize(ref: RefObject<HTMLTextAreaElement | null>, value: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [ref, value]);
}

export function MoodPicker({ value, onChange, size = 20 }: { value: number | null; onChange: (v: number | null) => void; size?: number }) {
  return (
    <div className="mood-picker" role="radiogroup" aria-label="Mood">
      {MOODS.map((m) => {
        const on = value === m.value;
        return (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={on}
            title={m.label}
            aria-label={m.label}
            className={on ? "on" : ""}
            style={{ ["--mood" as string]: m.color }}
            onClick={() => onChange(on ? null : m.value)}
          >
            <m.icon size={size} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

export function SaveState({ saving }: { saving: number }) {
  return (
    <span className={`save-state ${saving ? "busy" : ""}`} aria-live="polite">
      <i aria-hidden="true" />
      {saving ? "Saving…" : "Saved"}
    </span>
  );
}
