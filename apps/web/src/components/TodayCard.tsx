import { Flame, Sparkles, Sprout, Target, Undo2, X } from "lucide-react";
import { forwardRef, useState, type ReactNode } from "react";
import type { Habit } from "../lib/progress";

/**
 * The top of Home: who you're becoming, the goal that gets you there,
 * and today's habit to tick off, all in one place.
 */
export const TodayCard = forwardRef<
  HTMLElement,
  {
    journeyDay: number;
    done: number;
    total: number;
    streak: number;
    xpToday: number;
    notice?: ReactNode;
    vision: ReactNode;
    goal: ReactNode;
    children: ReactNode;
  }
>(function TodayCard({ journeyDay, done, total, streak, xpToday, notice, vision, goal, children }, ref) {
  const all = total > 0 && done >= total;
  return (
    <section className={`card today-card ${all ? "all-done" : ""}`} ref={ref} aria-labelledby="today-title">
      <div className="today-head">
        <div>
          <p className="today-kicker">Day {journeyDay} of your ascent</p>
          <h2 id="today-title">{all ? "Done for today. See you tomorrow." : "Today, show up for who you’re becoming."}</h2>
        </div>
        <div className="today-stats">
          <span className="today-stat" title="Done today">
            <Ring value={total ? done / total : 0} />
            <b>
              {done}/{total}
            </b>{" "}
            done
          </span>
          <span className="today-stat ts-flame" title="Day streak">
            <Flame size={16} aria-hidden="true" />
            <b>{streak}</b> day streak
          </span>
          <span className="today-stat ts-xp" title="XP earned today">
            <b>+{xpToday}</b> XP
          </span>
        </div>
      </div>

      {notice}

      <ol className="ascent-chain">
        <li className="chain-step vision">{vision}</li>
        <li className="chain-step goal">{goal}</li>
        <li className="chain-step habits">
          <p className="chain-label">Today’s step</p>
          {children}
        </li>
      </ol>
    </section>
  );
});

/** Shown once when an untouched Day 1 moved to today. */
export function DayOneMoved({ onClose }: { onClose: () => void }) {
  return (
    <div className="today-notice fresh" role="status">
      <Sprout size={18} aria-hidden="true" />
      <p>
        <b>Your Day 1 is today.</b> A journey starts the day you first show up, so the days before don’t count against you.
      </p>
      <button type="button" className="today-notice-x" onClick={onClose} aria-label="Dismiss">
        <X size={16} />
      </button>
    </div>
  );
}

/**
 * "Never miss twice": after a missed day, the next one matters most.
 * If a Second Chance is left, doing the habit twice today repairs yesterday.
 */
export function MissedYesterday({
  missed,
  doneToday,
  chancesLeft,
  inARow,
  onRepair,
}: {
  missed: Habit[];
  doneToday: Set<string>;
  chancesLeft: number;
  /** missed more than one day in a row */
  inARow: boolean;
  onRepair: (habitId: string) => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const names = missed.map((h) => `“${h.name}”`).join(" and ");

  return (
    <div className="today-notice miss" role="status">
      <Sparkles size={18} aria-hidden="true" />
      <div className="today-notice-body">
        <p>
          <b>{inARow ? "Welcome back." : "You missed yesterday. Don’t miss twice."}</b>{" "}
          {inARow
            ? `Missing days happens. What matters is today: do ${names} and start again.`
            : chancesLeft > 0
              ? `Do ${names} today, then once more, and yesterday is repaired with your Second Chance.`
              : `Do ${names} today and your streak starts again.`}
        </p>
        {chancesLeft > 0 && (
          <div className="today-notice-actions">
            {missed.map((h) =>
              !doneToday.has(h.id) ? (
                <span key={h.id} className="muted small">
                  First, tick off “{h.name}” below.
                </span>
              ) : confirming === h.id ? (
                <span key={h.id} className="redeem-confirm">
                  <span>Did you do “{h.name}” a second time today?</span>
                  <button className="primary-btn small" onClick={() => onRepair(h.id)}>
                    Yes, repair yesterday
                  </button>
                  <button className="ghost-btn small" onClick={() => setConfirming(null)}>
                    Not yet
                  </button>
                </span>
              ) : (
                <button key={h.id} className="redeem-btn" onClick={() => setConfirming(h.id)}>
                  <Undo2 size={14} aria-hidden="true" /> Repair yesterday ({chancesLeft} Second Chance left this month)
                </button>
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** No main goal open (achieved or removed): point to the Plan page. */
export function NoGoal() {
  return (
    <a className="main-goal empty" href="#/plan">
      <Target size={16} className="main-goal-icon" aria-hidden="true" />
      <span className="muted">Your goal:</span> <span className="future-chip-cta">Set your next goal</span>
    </a>
  );
}

function Ring({ value }: { value: number }) {
  const r = 8;
  const c = 2 * Math.PI * r;
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r={r} fill="none" stroke="rgba(167,139,250,.22)" strokeWidth="3" />
      <circle
        cx="10"
        cy="10"
        r={r}
        fill="none"
        stroke="#a78bfa"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={`${c * value} ${c}`}
        transform="rotate(-90 10 10)"
      />
    </svg>
  );
}
