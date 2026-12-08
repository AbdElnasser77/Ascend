import type { HabitProgress } from "@ascend/shared";
import { Check, Flame, Undo2 } from "lucide-react";
import { addDays } from "../lib/dates";
import type { Habit } from "../lib/progress";
import { HabitIcon } from "./Icons";

const DAYS = 7;

/**
 * The habits you're doing, at a glance: one row per habit, the last 7 days as columns.
 * Today's cell can be ticked right here.
 */
export function HabitTable({
  habits,
  today,
  start,
  log,
  redeemed,
  progress,
  onToggle,
}: {
  habits: Habit[];
  today: string;
  start: string;
  log: Record<string, string[]>;
  redeemed: Record<string, string[]>;
  progress: Record<string, HabitProgress>;
  onToggle: (id: string) => void;
}) {
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i - (DAYS - 1)));
  const weekday = (iso: string) => new Date(iso + "T00:00").toLocaleDateString(undefined, { weekday: "short" });
  const dayNum = (iso: string) => Number(iso.slice(8, 10));

  return (
    <section className="card habit-table-card" aria-labelledby="ht-title">
      <div className="card-head">
        <h2 id="ht-title">Your habits</h2>
        <span className="muted small">Last 7 days</span>
      </div>

      {habits.length === 0 ? (
        <p className="empty">No habits yet. Add one below to start.</p>
      ) : (
        <div className="ht-scroll">
          <table className="habit-table">
            <thead>
              <tr>
                <th scope="col" className="ht-name">
                  Habit
                </th>
                {days.map((d) => (
                  <th key={d} scope="col" className={`ht-day ${d === today ? "today" : ""}`}>
                    <span>{d === today ? (<><span className="ht-long">Today</span><span className="ht-short">{weekday(d)}</span></>) : weekday(d)}</span>
                    <b>{dayNum(d)}</b>
                  </th>
                ))}
                <th scope="col" className="ht-num">
                  Streak
                </th>
                <th scope="col" className="ht-next">
                  Next milestone
                </th>
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => {
                const prog = progress[h.id];
                return (
                  <tr key={h.id}>
                    <th scope="row" className="ht-name">
                      <span className="ht-habit">
                        <span className="ht-icon" aria-hidden="true">
                          <HabitIcon name={h.icon} />
                        </span>
                        <span className="ht-title">{h.name}</span>
                      </span>
                    </th>
                    {days.map((d) => {
                      const before = d < start || d < h.createdAt;
                      const done = (log[d] ?? []).includes(h.id);
                      const fixed = (redeemed[d] ?? []).includes(h.id);
                      const isToday = d === today;
                      const state = before ? "none" : done ? "done" : fixed ? "fixed" : isToday ? "open" : "missed";
                      const label = `${h.name}, ${weekday(d)} ${dayNum(d)}: ${
                        { none: "not started yet", done: "done", fixed: "repaired with Second Chance", open: "not done yet", missed: "missed" }[state]
                      }`;
                      return (
                        <td key={d} className={`ht-day ${isToday ? "today" : ""}`}>
                          {isToday ? (
                            <button
                              type="button"
                              className={`ht-cell ${state}`}
                              aria-pressed={done}
                              aria-label={`${label}. ${done ? "Undo" : "Mark done"}`}
                              title={done ? "Done today. Click to undo" : "Mark done for today"}
                              onClick={() => onToggle(h.id)}
                            >
                              {done && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                            </button>
                          ) : (
                            <span className={`ht-cell ${state}`} role="img" aria-label={label} title={label}>
                              {done && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                              {fixed && <Undo2 size={13} aria-hidden="true" />}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="ht-num">
                      <span className="meta-ico">
                        <Flame size={13} aria-hidden="true" /> {prog?.streak ?? 0}
                      </span>
                    </td>
                    <td className="ht-next">
                      {prog?.next ? (
                        <span className="next-ms" title={`${prog.next.label}: done on ${prog.next.need} of the last ${prog.next.window} days`}>
                          <span className="mini-bar">
                            <span style={{ width: `${Math.min(1, prog.next.have / prog.next.need) * 100}%` }} />
                          </span>
                          {prog.next.label} {prog.next.have}/{prog.next.need}
                        </span>
                      ) : (
                        <span className="muted small">All reached</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
