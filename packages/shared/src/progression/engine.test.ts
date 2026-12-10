import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateJourney, type JourneyInput } from "./engine";
import { BREAK, HABIT_MILESTONES, XP, habitXp, levelFromXp, xpToReach } from "./rules";
import { breakCost } from "./engine";

const plus = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const START = "2026-01-01";

/** a journey where habit `h` is done on the given day offsets */
function journey(days: number, doneOn: (i: number) => boolean, extra: Partial<JourneyInput> = {}): JourneyInput {
  const habitLog: Record<string, string[]> = {};
  for (let i = 0; i < days; i++) if (doneOn(i)) habitLog[plus(START, i)] = ["h"];
  return {
    start: START,
    today: plus(START, days - 1),
    habits: [{ id: "h", createdAt: START }],
    habitLog,
    tasks: [],
    goals: [],
    redeems: [],
    ...extra,
  };
}

test("level curve: daily XP is small, Level 2 takes two days, Level 100 needs 98,010 XP", () => {
  assert.equal(levelFromXp(habitXp(1)), 1);
  assert.equal(levelFromXp(habitXp(1) + habitXp(2) + XP.perfectDay), 2);
  assert.equal(xpToReach(100), 98_010);
  assert.equal(levelFromXp(98_009), 99);
  assert.equal(levelFromXp(98_010), 100);
});

test("no perfect-day bonus on Day 1", () => {
  const s = evaluateJourney(journey(2, () => true));
  assert.equal(s.days[0].xp, habitXp(1));
  assert.equal(s.days[1].xp, habitXp(2) + XP.perfectDay);
});

test("a habit kept 7 days in a row hatches once, with its bonus", () => {
  const s = evaluateJourney(journey(14, () => true));
  const hatched = s.days.flatMap((d) => d.events).filter((e) => e.type === "milestone" && e.milestone === "hatched");
  assert.equal(hatched.length, 1);
  assert.deepEqual(s.habits.h.reached, ["hatched"]);
  assert.equal(s.habits.h.streak, 14);
});

test("today not done yet doesn't break the streak", () => {
  const s = evaluateJourney(journey(10, (i) => i < 9));
  assert.equal(s.habits.h.streak, 9);
});

test("gate: without a hatched habit you stay below Level 10, and the extra XP is banked", () => {
  // every other day: plenty of XP over 200 days, but never 7 in a row
  const s = evaluateJourney(journey(200, (i) => i % 2 === 0));
  assert.ok(s.xpLevel >= 10, `xpLevel ${s.xpLevel}`);
  assert.equal(s.level, 9);
  assert.equal(s.tier.name, "Egg");
  assert.equal(s.blocked, true);
  assert.equal(s.gate?.requirements[0].met, false);
});

test("habit slots and tasks unlock with level", () => {
  assert.equal(evaluateJourney(journey(1, () => false)).unlocks.habitSlots, 1);
  const s = evaluateJourney(journey(60, () => true));
  assert.ok(s.level >= 10, `level ${s.level}`);
  assert.equal(s.unlocks.tasks, true);
  assert.equal(s.unlocks.secondChances, 2);
});

test("never miss twice: a Second Chance is there from Day 1", () => {
  // Day 1 done, Day 2 missed, Day 3 done and Day 2 repaired
  const base = journey(3, (i) => i !== 1);
  const s = evaluateJourney({ ...base, redeems: [{ habitId: "h", day: plus(START, 1), on: plus(START, 2) }] });
  assert.equal(s.unlocks.secondChances, 1);
  assert.deepEqual(s.redeemed[plus(START, 1)], ["h"]);
  assert.equal(s.habits.h.streak, 3);
  assert.equal(s.secondChancesLeft, 0);
});

test("Second Chance repairs a missed day when its redemption task is done", () => {
  const missed = 20;
  const base = journey(22, (i) => i !== missed);
  const day = plus(START, missed);
  const on = plus(START, missed + 1);

  const ok = evaluateJourney({ ...base, redeems: [{ habitId: "h", day, on }] });
  assert.deepEqual(ok.redeemed[day], ["h"]);
  assert.equal(ok.habits.h.streak, 22);
  assert.equal(ok.secondChancesLeft, ok.unlocks.secondChances - 1);

  // more than 2 days back → rejected
  const late = evaluateJourney({ ...base, redeems: [{ habitId: "h", day, on: plus(START, missed + 3) }] });
  assert.equal(late.redeemed[day], undefined);
});

test("Second Chance is limited per month and to 2 days back", () => {
  // misses on days 3 and 5 in January, still at a level with 1 chance a month
  const base = journey(8, (i) => i !== 3 && i !== 5);
  const s = evaluateJourney({
    ...base,
    redeems: [
      { habitId: "h", day: plus(START, 3), on: plus(START, 4) },
      { habitId: "h", day: plus(START, 5), on: plus(START, 6) },
    ],
  });
  assert.equal(s.unlocks.secondChances, 1);
  assert.equal(Object.keys(s.redeemed).length, 1);

  const tooLate = evaluateJourney({ ...base, redeems: [{ habitId: "h", day: plus(START, 15), on: plus(START, 18 + 1) }] });
  assert.equal(Object.keys(tooLate.redeemed).length, 0);
});

test("goals: must be a week old to count, and only a few earn XP each month", () => {
  const goals = [
    { id: "young", createdAt: plus(START, 40), achievedAt: plus(START, 42) },
    { id: "a", createdAt: START, achievedAt: plus(START, 40) },
    { id: "b", createdAt: START, achievedAt: plus(START, 41) },
    { id: "c", createdAt: START, achievedAt: plus(START, 42) },
  ];
  const s = evaluateJourney(journey(45, () => true, { goals }));
  const goalEvents = s.days.flatMap((d) => d.events).filter((e) => e.type === "goal");
  assert.equal(goalEvents.length, 3, "the young goal doesn't count");
  assert.deepEqual(
    goalEvents.map((e) => (e.type === "goal" ? e.xp : 0)),
    [XP.goal, XP.goal, 0],
    "February pays out for 2 goals",
  );
});

test("tasks are capped per day", () => {
  const tasks = Array.from({ length: 10 }, () => ({ date: START, done: true }));
  const s = evaluateJourney({ ...journey(1, () => false), tasks });
  assert.equal(s.days[0].xp, XP.tasksPerDayCap * XP.task);
});

test("one missed day doesn't break a habit", () => {
  const s = evaluateJourney(journey(30, (i) => i % 2 === 0 || i < 10));
  // misses on odd days from day 11: never two in a row
  assert.equal(s.days.flatMap((d) => d.events).filter((e) => e.type === "break").length, 0);
});

test("two missed days in a row break a habit once they can't be redeemed, and take its XP", () => {
  // 25 days done (Hatched + Forming), then days 25 and 26 missed, then done again
  const s = evaluateJourney(journey(40, (i) => i !== 25 && i !== 26));
  const breaks = s.days.flatMap((d) => d.events).filter((e) => e.type === "break");
  assert.equal(breaks.length, 1);
  const b = breaks[0];
  assert.ok(b.type === "break");
  assert.equal(b.from, "Forming");
  assert.equal(b.to, "Starting");
  assert.equal(b.xp, BREAK.penalty + HABIT_MILESTONES[0].xp + HABIT_MILESTONES[1].xp);
  // final only after the redemption window: second miss (day 26) + finalAfterDays
  const brokeOn = s.days.findIndex((d) => d.events.some((e) => e.type === "break"));
  assert.equal(brokeOn, 26 + BREAK.finalAfterDays);
  // climbing again counts only days after the break: 13 days since → Hatched again, not Forming
  assert.equal(s.habits.h.statusLabel, "Hatched");
});

test("a strong habit drops one status instead of starting over", () => {
  assert.deepEqual(breakCost(3), { to: 2, xp: BREAK.penalty + HABIT_MILESTONES[2].xp });
  assert.deepEqual(breakCost(2), { to: 0, xp: BREAK.penalty + HABIT_MILESTONES[0].xp + HABIT_MILESTONES[1].xp });
});

test("before the break is final the habit is at risk", () => {
  // done for 10 days, then yesterday and the day before missed; today open
  const s = evaluateJourney(journey(13, (i) => i < 10));
  const risk = s.habits.h.atRisk;
  assert.ok(risk);
  assert.deepEqual(risk.missed, [plus(START, 10), plus(START, 11)]);
  assert.equal(risk.breaksOn, plus(START, 11 + BREAK.finalAfterDays));
  assert.equal(risk.from, "Hatched");
});

test("redeeming a missed day prevents the break", () => {
  const base = journey(40, (i) => i !== 25 && i !== 26);
  const s = evaluateJourney({ ...base, redeems: [{ habitId: "h", day: plus(START, 26), on: plus(START, 27) }] });
  assert.equal(s.days.flatMap((d) => d.events).filter((e) => e.type === "break").length, 0);
  assert.deepEqual(s.redeemed[plus(START, 26)], ["h"]);
});

test("breaks can take levels away, but never below the stage checkpoint", () => {
  // Caterpillar reached, then the habit is dropped for good
  const s = evaluateJourney(journey(110, (i) => i < 50));
  const levels = s.days.map((d) => d.level);
  assert.ok(s.days.some((d) => d.events.some((e) => e.type === "break")));
  assert.equal(s.tier.name, "Caterpillar");
  assert.ok(s.level >= s.checkpoint && s.checkpoint === 10, `level ${s.level}, checkpoint ${s.checkpoint}`);
  assert.ok(Math.min(...levels.slice(levels.indexOf(10))) >= 10);
});
