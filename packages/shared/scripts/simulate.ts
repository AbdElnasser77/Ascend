// Balance simulation: npx tsx packages/shared/scripts/simulate.ts [days]
import { evaluateJourney, type JourneyInput } from "../src/progression/engine";
import { TIERS } from "../src/progression/tiers";

const START = "2027-01-01";
const DAY = 864e5;
const plus = (n: number) => new Date(Date.parse(START + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function sim(rate: number, days: number, seed = 7) {
  const r = rng(seed);
  const input: JourneyInput = { start: START, today: START, habits: [], habitLog: {}, tasks: [], goals: [], redeems: [] };
  let goalOpen: { id: string; due: number } | null = null;
  let gid = 0;
  const reached: Record<string, number> = {};
  const levelAt: Record<number, number> = {};
  for (let d = 0; d < days; d++) {
    const date = plus(d);
    input.today = date;
    let s = evaluateJourney(input);
    const slots = Math.max(s.unlocks.habitSlots, 1);
    while (input.habits.filter((h) => !h.archivedAt).length < Math.min(slots, 5)) input.habits.push({ id: "h" + input.habits.length, createdAt: date });
    const done = input.habits.filter(() => r() < rate).map((h) => h.id);
    if (done.length) input.habitLog[date] = done;
    // redeem yesterday's miss when a Second Chance is left (the redemption task is done today)
    if (d > 0) {
      const y = plus(d - 1);
      for (const h of input.habits) {
        if (h.archivedAt || h.createdAt > y || (input.habitLog[y] ?? []).includes(h.id)) continue;
        const left = s.secondChancesLeft - input.redeems.filter((r) => r.on === date).length;
        if (left > 0) input.redeems.push({ habitId: h.id, day: y, on: date });
      }
    }
    if (s.unlocks.tasks) for (let t = 0; t < 3; t++) input.tasks.push({ date, done: r() < rate });
    if (s.unlocks.goals) {
      if (!goalOpen) {
        goalOpen = { id: "g" + gid++, due: d + 40 };
        input.goals.push({ id: goalOpen.id, createdAt: date });
      } else if (d >= goalOpen.due) {
        input.goals.find((g) => g.id === goalOpen!.id)!.achievedAt = date;
        goalOpen = null;
      }
    }
    s = evaluateJourney(input);
    for (const t of TIERS) if (s.level >= t.level && reached[t.name] === undefined) reached[t.name] = d + 1;
    for (const L of [2, 3, 5, 10]) if (s.level >= L && levelAt[L] === undefined) levelAt[L] = d + 1;
  }
  const s = evaluateJourney(input);
  const breaks = s.days.flatMap((x) => x.events).filter((e) => e.type === "break").length;
  return { breaks, level: s.level, xpLevel: s.xpLevel, xp: s.xp, reached, levelAt };
}

const DAYS = Number(process.argv[2] ?? 450);
for (const [name, rate] of [["Committed", 0.93], ["Solid", 0.85], ["Average", 0.72], ["Casual", 0.5]] as const) {
  const out = sim(rate, DAYS);
  const stages = Object.entries(out.reached).filter(([n]) => n !== "Egg").map(([n, d]) => `${n} ${d}`).join(", ");
  console.log(`${name} (${rate}): L2 d${out.levelAt[2]} L3 d${out.levelAt[3]} L5 d${out.levelAt[5]} L10 d${out.levelAt[10] ?? "-"} | ${stages} | ${out.breaks} breaks | end L${out.level} (xp L${out.xpLevel}, ${out.xp} XP)`);
}
