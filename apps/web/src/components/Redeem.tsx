import { MISS_REASONS, type HabitProgress } from "@ascend/shared";
import { AlertTriangle, Check, HeartCrack, Sparkles, Undo2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { addDays, daysBetween } from "../lib/dates";
import type { Habit, PendingRedeem } from "../lib/progress";

const weekday = (iso: string) => new Date(iso + "T00:00").toLocaleDateString(undefined, { weekday: "long" });
const shortDay = (iso: string, today: string) => {
  const back = daysBetween(iso, today);
  return back === 1 ? "yesterday" : back === 0 ? "today" : weekday(iso);
};
/** "Forming → Starting", or "starts over" when it was only starting */
const drop = (from: string, to: string) => (from === to ? <>it starts over from Day 0</> : <><b>{from}</b> → <b>{to}</b></>);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export type RedeemTarget = { habitId: string; day: string };

/** A missed day still redeemable: within the window, not done, not repaired, past the 4 AM grace. */
export type Redeemable = RedeemTarget & { habit: Habit };

/**
 * The warnings above Home, one per habit that needs attention:
 * a redemption in progress, a habit about to break, a missed day, or a habit that just broke.
 */
export function HabitAlerts({
  habits,
  progress,
  today,
  redeemable,
  pending,
  chancesLeft,
  open,
  onOpen,
  onClose,
  onStart,
  onComplete,
  onCancel,
}: {
  habits: Habit[];
  progress: Record<string, HabitProgress>;
  today: string;
  redeemable: Redeemable[];
  pending: PendingRedeem[];
  chancesLeft: number;
  open: RedeemTarget | null;
  onOpen: (t: RedeemTarget) => void;
  onClose: () => void;
  onStart: (t: RedeemTarget, reason: string, task: string, note?: string) => void;
  onComplete: (t: RedeemTarget) => void;
  onCancel: (t: RedeemTarget) => void;
}) {
  const alerts = habits.flatMap((h) => {
    const prog = progress[h.id];
    const mine = redeemable.filter((r) => r.habitId === h.id);
    const inProgress = pending.filter((p) => p.habitId === h.id && mine.some((r) => r.day === p.day));
    const brokeRecently = prog?.lastBreak && daysBetween(prog.lastBreak.on, today) <= 2 ? prog.lastBreak : undefined;
    if (!prog?.atRisk && !mine.length && !inProgress.length && !brokeRecently) return [];
    return [{ h, prog, mine, inProgress, brokeRecently }];
  });
  if (!alerts.length) return null;

  return (
    <div className="habit-alerts">
      {alerts.map(({ h, prog, mine, inProgress, brokeRecently }) => {
        const risk = prog?.atRisk;
        const formOpen = open && open.habitId === h.id && mine.some((r) => r.day === open.day) ? open : null;
        const canStart = mine.filter((r) => !inProgress.some((p) => p.day === r.day));
        const tone = risk ? "risk" : brokeRecently && !mine.length ? "broke" : "miss";
        const Icon = tone === "risk" ? AlertTriangle : tone === "broke" ? HeartCrack : Sparkles;

        return (
          <section key={h.id} className={`today-notice habit-alert ${tone}`} role="status">
            <Icon size={18} aria-hidden="true" />
            <div className="today-notice-body">
              <p>
                {risk ? (
                  <>
                    <b>“{h.name}” is about to break.</b> You missed {list(risk.missed.map((d) => shortDay(d, today)))}. Redeem a missed day
                    before {weekday(risk.breaksOn)} or it breaks: {drop(risk.from, risk.to)}, <b className="xp-loss">−{risk.xp} XP</b>.
                  </>
                ) : mine.length ? (
                  <>
                    <b>You missed “{h.name}” {shortDay(mine[mine.length - 1].day, today)}.</b> One miss is fine. Don’t miss twice: two in a row break the
                    habit.
                  </>
                ) : brokeRecently ? (
                  <>
                    <b>
                      “{h.name}” broke {shortDay(brokeRecently.on, today) === "today" ? "today" : `on ${weekday(brokeRecently.on)}`}.
                    </b>{" "}
                    {brokeRecently.from === brokeRecently.to ? "It started over from Day 0" : `It went from ${brokeRecently.from} to ${brokeRecently.to}`},{" "}
                    <b className="xp-loss">−{brokeRecently.xp} XP</b>. Start the climb again today.
                  </>
                ) : null}
              </p>

              {inProgress.map((p) => (
                <div key={p.day} className="redeem-task">
                  <span className="redeem-task-label">Redeem {shortDay(p.day, today)}</span>
                  <span className="redeem-task-text">{p.task}</span>
                  <div className="redeem-task-actions">
                    <button type="button" className="primary-btn small" onClick={() => onComplete({ habitId: h.id, day: p.day })}>
                      <Check size={14} aria-hidden="true" /> Done, repair {shortDay(p.day, today)}
                    </button>
                    <button type="button" className="ghost-btn small" onClick={() => onCancel({ habitId: h.id, day: p.day })}>
                      Cancel
                    </button>
                  </div>
                </div>
              ))}

              {formOpen ? (
                <RedeemForm habit={h} day={formOpen.day} today={today} onClose={onClose} onSubmit={(reason, task, note) => onStart(formOpen, reason, task, note)} />
              ) : canStart.length > 0 ? (
                <div className="today-notice-actions">
                  {chancesLeft > 0 ? (
                    canStart.map((r) => (
                      <button key={r.day} type="button" className="redeem-btn" onClick={() => onOpen(r)}>
                        <Undo2 size={14} aria-hidden="true" /> Redeem {shortDay(r.day, today)}
                      </button>
                    ))
                  ) : (
                    <span className="muted small">No Second Chances left this month. Do it today to keep it alive.</span>
                  )}
                  {chancesLeft > 0 && (
                    <span className="muted small">
                      {chancesLeft} Second Chance{chancesLeft === 1 ? "" : "s"} left this month
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Why it was missed, and the task that redeems it. */
function RedeemForm({
  habit,
  day,
  today,
  onClose,
  onSubmit,
}: {
  habit: Habit;
  day: string;
  today: string;
  onClose: () => void;
  onSubmit: (reason: string, task: string, note?: string) => void;
}) {
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [task, setTask] = useState(`Do “${habit.name}” twice today`);
  const [error, setError] = useState<string | null>(null);
  const lastDay = addDays(day, 2);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason) return setError("Pick what happened");
    if (task.trim().length < 3) return setError("Write the task that redeems this day");
    onSubmit(reason, task.trim(), note.trim() || undefined);
  };

  return (
    <form className="redeem-form" onSubmit={submit}>
      <div className="redeem-form-head">
        <b>Redeem {shortDay(day, today)}</b>
        <button type="button" className="today-notice-x" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <fieldset className="redeem-reasons">
        <legend>What happened?</legend>
        {MISS_REASONS.map((r) => (
          <button
            key={r.key}
            type="button"
            className={`chip ${reason === r.key ? "on" : ""}`}
            aria-pressed={reason === r.key}
            onClick={() => (setReason(r.key), setError(null))}
          >
            {r.label}
          </button>
        ))}
      </fieldset>
      <input
        className="ob-input wide"
        placeholder="Anything to add? (optional)"
        aria-label="Note"
        maxLength={200}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      <label className="redeem-label" htmlFor="redeem-task">
        Your redemption task
      </label>
      <input
        id="redeem-task"
        className="ob-input wide"
        maxLength={120}
        value={task}
        onChange={(e) => (setTask(e.target.value), setError(null))}
      />
      <p className="muted small">
        Finish it by {daysBetween(today, lastDay) === 0 ? "the end of today" : `${weekday(lastDay)}`}, tick it off, and {shortDay(day, today)} is checked again.
        Uses 1 Second Chance.
      </p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="danger-actions">
        <button type="submit" className="primary-btn small">
          Start redemption
        </button>
        <button type="button" className="ghost-btn small" onClick={onClose}>
          Not now
        </button>
      </div>
    </form>
  );
}
