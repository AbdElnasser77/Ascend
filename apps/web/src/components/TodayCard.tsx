import { Flame, Sprout, Target, X } from "lucide-react";
import { forwardRef, type ReactNode } from "react";

/**
 * The top of Home: who you're becoming, the goal that gets you there,
 * and today's habit to tick off, all in one place.
 */
export const TodayCard = forwardRef<
  HTMLElement,
  {
    done: number;
    total: number;
    streak: number;
    xpToday: number;
    vision: ReactNode;
    goal: ReactNode;
    children: ReactNode;
  }
>(function TodayCard({ done, total, streak, xpToday, vision, goal, children }, ref) {
  const all = total > 0 && done >= total;
  return (
    <section className={`card today-card ${all ? "all-done" : ""}`} ref={ref} aria-labelledby="today-title">
      <div className="today-head">
        <div>
          <p className="today-kicker">Today</p>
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
