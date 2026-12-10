import type { HabitProgress } from "@ascend/shared";
import { AlertTriangle, Check, Flame, Hourglass } from "lucide-react";
import { addDays } from "../lib/dates";
import type { Habit, PendingRedeem } from "../lib/progress";
import { HabitIcon } from "./Icons";
import type { RedeemTarget, Redeemable } from "./Redeem";

const DAYS = 7;

type CellState = "none" | "done" | "fixed" | "open" | "missed" | "redeem" | "pending";
const CELL_TEXT: Record<CellState, string> = {
  none: "not started yet",
  done: "done",
  fixed: "redeemed",
  open: "not done yet",
  missed: "missed",
  redeem: "missed. Redeem it",
  pending: "missed, redemption in progress",
};

/**
 * The habits you're doing, at a glance: one row per habit, the last 7 days as columns.
 * Today (and yesterday until 4 AM) can be ticked here; a missed day that can still be redeemed opens the redemption.
 */
export function HabitTable({
  habits,
  today,
  start,
  log,
  redeemed,
  progress,
  graceDay,
  redeemable,
  pending,
  onToggle,
  onRedeem,
}: {
  habits: Habit[];
  today: string;
  start: string;
  log: Record<string, string[]>;
  redeemed: Record<string, string[]>;
  progress: Record<string, HabitProgress>;
  /** yesterday, while it can still be checked off (before 4 AM) */
  graceDay: string | null;
  redeemable: Redeemable[];
  pending: PendingRedeem[];
  onToggle: (id: string, day: string) => void;
  onRedeem: (t: RedeemTarget) => void;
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
                    <span>
                      {d === today ? (
                        <>
                          <span className="ht-long">Today</span>
                          <span className="ht-short">{weekday(d)}</span>
                        </>
                      ) : (
                        weekday(d)
                      )}
                    </span>
                    <b>{dayNum(d)}</b>
                  </th>
                ))}
                <th scope="col" className="ht-num">
                  Streak
                </th>
                <th scope="col" className="ht-next">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => {
                const prog = progress[h.id];
                return (
                  <tr key={h.id} className={prog?.atRisk ? "at-risk" : ""}>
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
                      const tickable = d === today || d === graceDay;
                      const canRedeem = redeemable.some((r) => r.habitId === h.id && r.day === d);
                      const inProgress = canRedeem && pending.some((p) => p.habitId === h.id && p.day === d);
                      const state: CellState = before
                        ? "none"
                        : done
                          ? "done"
                          : fixed
                            ? "fixed"
                            : tickable
                              ? "open"
                              : inProgress
                                ? "pending"
                                : canRedeem
                                  ? "redeem"
                                  : "missed";
                      const label = `${h.name}, ${weekday(d)} ${dayNum(d)}: ${CELL_TEXT[state]}`;
                      const icon =
                        state === "done" || state === "fixed" ? (
                          <Check size={14} strokeWidth={3} aria-hidden="true" />
                        ) : state === "pending" ? (
                          <Hourglass size={12} aria-hidden="true" />
                        ) : null;
                      return (
                        <td key={d} className={`ht-day ${d === today ? "today" : ""}`}>
                          {tickable && !before ? (
                            <button
                              type="button"
                              className={`ht-cell ${state}`}
                              aria-pressed={done}
                              aria-label={`${label}. ${done ? "Undo" : "Mark done"}`}
                              title={d === today ? (done ? "Done today. Click to undo" : "Mark done for today") : "You can still check yesterday off until 4 AM"}
                              onClick={() => onToggle(h.id, d)}
                            >
                              {icon}
                            </button>
                          ) : state === "redeem" || state === "pending" ? (
                            <button
                              type="button"
                              className={`ht-cell ${state}`}
                              aria-label={label}
                              title={state === "pending" ? "Redemption in progress" : "Missed. Click to redeem this day"}
                              onClick={() => onRedeem({ habitId: h.id, day: d })}
                            >
                              {icon}
                            </button>
                          ) : (
                            <span className={`ht-cell ${state}`} role="img" aria-label={label} title={label}>
                              {icon}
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
                      <span className="ht-status">
                        <span className={`status-tag s${prog?.status ?? 0}`}>{prog?.statusLabel ?? "Starting"}</span>
                        {prog?.atRisk ? (
                          <span className="risk-tag" title={`Breaks on ${prog.atRisk.breaksOn} unless you redeem a missed day`}>
                            <AlertTriangle size={12} aria-hidden="true" /> At risk
                          </span>
                        ) : prog?.next ? (
                          <span className="next-ms" title={`${prog.next.label}: done on ${prog.next.need} of the last ${prog.next.window} days`}>
                            <span className="mini-bar">
                              <span style={{ width: `${Math.min(1, prog.next.have / prog.next.need) * 100}%` }} />
                            </span>
                            {prog.next.label} {prog.next.have}/{prog.next.need}
                          </span>
                        ) : null}
                      </span>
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
