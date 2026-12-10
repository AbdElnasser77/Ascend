/**
 * Progression rules: every number that shapes the journey lives here.
 *
 * Design intent
 * - Level 100 should mean a real, lasting change in someone's life: about a year of
 *   showing up, five habits that have become part of who you are, one kept for a full
 *   year, and goals actually achieved. Hard, but achievable by anyone who commits.
 * - Habits and goals are what change a life, so they earn far more than tasks.
 *   Tasks earn a little and are capped per day, so spamming tasks can't buy levels.
 * - XP moves you through the levels inside a stage. Crossing into the next stage
 *   needs proof of change (a "gate"), e.g. a habit kept 7 days in a row.
 *   Extra XP isn't lost while a gate is closed: it's banked and counts the moment you pass.
 * - Missing one day happens. Missing two in a row breaks the habit: it loses its status
 *   (a young habit starts over, a strong one drops a step) and you lose the XP that status gave you.
 *   Your level can fall with it, but never below the first level of the stage you've reached.
 * - A missed day can be redeemed: say why you missed it and complete a redemption task.
 *   Limited per month (Second Chance), so it never becomes the norm.
 */

export const MAX_LEVEL = 100;

export const XP = {
  /** each habit check-in */
  habitBase: 5,
  /** +1 XP per `habitStreakStep` days of current streak, up to this much */
  habitStreakBonusMax: 5,
  habitStreakStep: 6,
  /** each completed task */
  task: 1,
  /** only this many tasks per day earn XP */
  tasksPerDayCap: 5,
  /** every habit (and every task) planned for the day done; needs at least one habit. Not paid on Day 1. */
  perfectDay: 5,
  /** an achieved goal */
  goal: 3000,
  /** at most this many goals per calendar month earn XP */
  goalsRewardedPerMonth: 2,
  /** a goal must exist this long before achieving it counts, so goals can't be created and ticked on the spot */
  goalMinAgeDays: 7,
  /** a missed day repaired with Second Chance earns the base habit XP (no streak bonus) */
  redeemedDay: 5,
} as const;

/**
 * Habit milestones. Each one is judged on a rolling window: "done on `need` of the last `window` days".
 * After the first week the standard is "6 days a week" (~86%): missing a day now and then doesn't stop
 * a habit forming (Lally et al., 2009: about 66 days on average), but skipping often does.
 * Milestones are a habit's status: they are earned in order, and lost again (with their XP) when the habit breaks.
 */
export const HABIT_MILESTONES = [
  { key: "hatched", label: "Hatched", window: 7, need: 7, xp: 50, describe: "7 days in a row" },
  { key: "forming", label: "Forming", window: 21, need: 18, xp: 250, describe: "18 of 21 days" },
  { key: "established", label: "Established", window: 66, need: 57, xp: 2000, describe: "57 of 66 days" },
  { key: "mastered", label: "Mastered", window: 180, need: 155, xp: 5000, describe: "155 of 180 days" },
  { key: "lifelong", label: "Lifelong", window: 365, need: 313, xp: 10000, describe: "313 of 365 days" },
] as const;

export type MilestoneKey = (typeof HABIT_MILESTONES)[number]["key"];

/** an established habit still counts as "held" if it was done on at least this share of the last 90 days */
export const HELD = { window: 90, share: 0.8 } as const;

export const SECOND_CHANCE = {
  /** the missed day must be 1 or 2 days before the day you make it up */
  maxDaysBack: 2,
} as const;

/** a day's habits can still be checked off until this hour the next morning */
export const CHECK_IN_GRACE_HOURS = 4;

export const BREAK = {
  /** this many missed days in a row (not redeemed) break a habit */
  missesInARow: 2,
  /** statuses up to this one (Forming) start over from scratch when they break; stronger ones drop one step */
  fragileUpTo: 2,
  /** every break costs at least this much, on top of the XP of the statuses lost */
  penalty: 25,
  /**
   * A missed day can be redeemed for up to `maxDaysBack` days, so a break only becomes final this many days
   * after the second missed day. Until then the habit is "at risk".
   */
  finalAfterDays: SECOND_CHANCE.maxDaysBack + 1,
} as const;

/** why a day was missed, asked when redeeming it */
export const MISS_REASONS = [
  { key: "sick", label: "Sick or hurt" },
  { key: "travel", label: "Travelling" },
  { key: "work", label: "Work or study" },
  { key: "family", label: "Family" },
  { key: "forgot", label: "Forgot" },
  { key: "energy", label: "Low energy" },
  { key: "other", label: "Something else" },
] as const;
export type MissReason = (typeof MISS_REASONS)[number]["key"];

/** Starting, then one status per milestone: 0 = Starting, 1 = Hatched … 5 = Lifelong */
export const HABIT_STATUS_LABELS = ["Starting", "Hatched", "Forming", "Established", "Mastered", "Lifelong"] as const;

/**
 * Total XP needed to reach a level: 10 · (L−1)².
 * Daily XP is small on purpose: Level 2 takes two days, Level 10 about 3–4 weeks of near-daily work.
 * The big jumps come from big things: established habits (+2,000) and achieved goals (+3,000).
 * Level 100 needs 98,010 XP: about a year for someone doing 9 of 10 days, ~15 months at 85%.
 * Balance was simulated: see README.md in this folder.
 */
export const CURVE = 10;

export function xpToReach(level: number): number {
  if (level <= 1) return 0;
  return CURVE * (level - 1) ** 2;
}

/** the level your XP alone would reach, before gates */
export function levelFromXp(xp: number): number {
  return Math.min(MAX_LEVEL, Math.floor(Math.sqrt(Math.max(0, xp) / CURVE)) + 1);
}

/** XP for one habit check-in at a given current streak (including today) */
export function habitXp(streak: number): number {
  return XP.habitBase + Math.min(XP.habitStreakBonusMax, Math.floor(Math.max(0, streak - 1) / XP.habitStreakStep));
}
