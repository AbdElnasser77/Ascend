import type { ChecklistItem } from "../../lib/planner";
import { newId } from "../../lib/progress";

export const MAX_CHECKLIST = 200;

// "[ ] x", "- [x] x", "* [ ] x", "☐ x", "☑ x", "✅ x"
const BOX = /^\s*(?:[-*+•]\s*)?(?:\[( |x|X|✓|✔)?\]|(☐|☑|☒|✅|✔️|✔))\s*(.*)$/u;
const BULLET = /^\s*[-*+•]\s+(.+)$/u;

/** the item counts, ignoring section headings */
export function progress(list: ChecklistItem[]) {
  const items = list.filter((c) => !c.heading);
  return { done: items.filter((c) => c.done).length, total: items.length };
}

/** split a checklist into its sections; items before the first heading form a section with no heading */
export function sections(list: ChecklistItem[]) {
  const out: { heading: ChecklistItem | null; items: ChecklistItem[] }[] = [];
  for (const c of list) {
    if (c.heading) out.push({ heading: c, items: [] });
    else if (out.length) out[out.length - 1].items.push(c);
    else out.push({ heading: null, items: [c] });
  }
  return out;
}

const cleanHeading = (s: string) =>
  s
    .trim()
    .replace(/^#{1,6}\s*/, "")
    .replace(/:$/, "")
    .trim();

/**
 * Turns pasted text into a checklist when it looks like one:
 * at least two "[ ]" lines, or a list made only of bullets.
 * Other lines between them become section headings; a heading with nothing under it is dropped.
 * Returns null for ordinary text.
 */
export function parseChecklist(text: string): ChecklistItem[] | null {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+$/, "")).filter((l) => l.trim());
  const boxes = lines.filter((l) => BOX.test(l)).length;
  const bullets = lines.filter((l) => BULLET.test(l)).length;
  if (boxes < 2 && !(bullets >= 2 && bullets === lines.length)) return null;

  const out: ChecklistItem[] = [];
  for (const line of lines) {
    const box = line.match(BOX);
    const bullet = !box && line.match(BULLET);
    if (box) {
      const text = box[3].trim();
      const done = Boolean((box[1] && box[1] !== " ") || (box[2] && box[2] !== "☐"));
      if (text) out.push({ id: newId(), text: text.slice(0, 200), done });
    } else if (bullet) {
      out.push({ id: newId(), text: bullet[1].trim().slice(0, 200), done: false });
    } else {
      const h = cleanHeading(line);
      if (h) out.push({ id: newId(), text: h.slice(0, 200), done: false, heading: true });
    }
  }
  // drop headings that have no items under them (e.g. a trailing "Reset checklist" copied from a page)
  const kept = out.filter((c, i) => !c.heading || (out[i + 1] && !out[i + 1].heading));
  return kept.some((c) => !c.heading) ? kept.slice(0, MAX_CHECKLIST) : null;
}
