# Progression module

Ascend's leveling system: XP, levels 1–100, the 10 stages from Egg to Eternal Flight, the gates between them, habit milestones, Second Chance, and feature unlocks.

The module is pure TypeScript with no I/O. The web app runs it for instant feedback, and the API should run the same `evaluateJourney()` to compute the official numbers.

| File | What it holds |
|---|---|
| `rules.ts` | Every number: XP values, the level curve, habit milestones, Second Chance limits |
| `tiers.ts` | The 10 stages, what each one means, and the proof of change needed to enter it |
| `unlocks.ts` | Features that open as you level up |
| `engine.ts` | `evaluateJourney(input)`: replays the history day by day and returns the full state |
| `engine.test.ts` | Rule tests (`npm test -w @ascend/shared`) |

## Principles

1. **Level 100 means a changed life.** It takes a full year on the journey, five established habits still being kept, one habit kept for a year (313 of 365 days), and six goals achieved. It's hard, but anyone who commits can get there.
2. **Habits and goals change lives; tasks support them.**
   - Daily XP is small on purpose. XP is hard to earn day to day; the big rewards are for big things.
   - Habit check-in: 5 XP, plus 1 more per 6 days of streak (up to +5).
   - Perfect day (everything planned done): 5 XP, from Day 2.
   - Task: 1 XP, and only 5 tasks a day count.
   - Habit milestones: 50 to 10,000 XP.
   - Goal: 3,000 XP, the biggest single reward.
3. **XP alone can't buy a stage.** XP moves you through the levels inside a stage. Entering the next stage needs a gate, which is real proof of change. While a gate is closed, extra XP is banked and counts the moment it opens.
4. **Habit milestones use a rolling window.** The first week is strict: 7 days in a row. After that the standard is about 6 days a week:

   | Milestone | Requirement | Bonus |
   |---|---|---|
   | Forming | 18 of 21 days | +250 XP |
   | Established | 57 of 66 days | +2,000 XP |
   | Mastered | 155 of 180 days | +5,000 XP |
   | Lifelong | 313 of 365 days | +10,000 XP |

5. **Habits have a live status, and two missed days in a row break them.**
   - Status: Starting → Hatched → Forming → Established → Mastered → Lifelong, earned in order. Milestones only count days since the habit's last break.
   - Missing one day is fine. Missing two in a row (not redeemed) breaks the habit: up to Forming it starts over, stronger habits drop one step.
   - A break takes back the XP of every status lost, plus 25. Your level can fall, but never below the first level of the stage you've reached (a checkpoint). Stages are never lost.
   - Evolution gates count habits that hold a status *now*.
   - A break only becomes final 3 days after the second miss, once neither day can be redeemed. Until then the habit is "at risk".
   - Habits can be checked off on the day, or until 4 AM the next morning.
6. **Second Chance redeems a missed day.** Say why you missed it, take on a redemption task (by default: do the habit twice), and when the task is done the day is checked again. Up to 2 days back; 1 a month from Level 1, 2 from Level 10, 3 from Level 30.
7. **History is the source of truth.** XP is never stored; it's recomputed from check-ins every time. That means the rules can be rebalanced and everyone's level recomputes fairly.
8. **Momentum**, the last 7 days, dims or brightens the stage art.
9. **Anti-gaming rules:**
   - Habits can only be checked off on the day itself (or until 4 AM).
   - Goals must exist for 7 days before achieving them counts.
   - Only 2 goals a month earn XP.
   - Habit slots are limited by level.
   - The API must enforce the "on the day" rule on the server.

## Stages

| Level | Stage | Gate (in addition to reaching the level) | Opens |
|---|---|---|---|
| 1 | Egg | (none) | 1 habit slot (2 at Level 3) |
| 10 | Caterpillar | A habit kept 7 days in a row | Tasks, Second Chance (1 a month), 3rd habit slot |
| 20 | Cocoon | A habit kept 18 of 21 days | Goals, 30-day stats |
| 30 | Transformation | A habit established | 4th habit slot, 2 Second Chances a month, 90-day stats |
| 40 | Emergence | 2 habits established, 1 goal achieved | 5th habit slot |
| 50 | Awakening | 3 habits established, 2 goals, 120 days | 6th habit slot |
| 60 | Ascension | A habit mastered, 3 established | 7th habit slot |
| 70 | Radiance | 4 habits established, 4 goals, 210 days | 8th habit slot |
| 80 | Transcendence | 5 habits established, 2 mastered, 5 goals | (none) |
| 100 | Eternal Flight | 365 days, a lifelong habit, 5 established habits still kept (80% of the last 90 days), 6 goals | (none) |

## Balance (simulated)

Assumptions for each simulated user:
- Up to 5 habits, adding a new one whenever a slot opens.
- 3 tasks a day from Level 10.
- One goal at a time, achieved about 40 days after it's set.
- Every habit done on its day with the given chance; a miss is redeemed the next day while Second Chances last.

| User | Days a habit is done | Day each stage is reached | After 500 days |
|---|---|---|---|
| Committed | 93% | Level 10 on day 24. Caterpillar 24, Cocoon 59, Transformation 100, Emergence 141, Awakening 161, Ascension 217, Radiance 264, Transcendence 333, **Eternal Flight 446** | Level 100 (5 breaks) |
| Solid | 85% | Level 10 on day 36. Caterpillar 36, Cocoon 71, Transformation 112, Emergence 182, Awakening 244, Ascension 377, Radiance 399 | Level 79 (32 breaks) |
| Average | 72% | Level 10 on day 55. Caterpillar 55, Cocoon 226, Transformation 274 | Level 39 (86 breaks) |
| Casual | 50% | Never reaches Level 10 | Level 4 (140 breaks) |

The simulation script is `scripts/simulate.ts`: `npx tsx packages/shared/scripts/simulate.ts 500`.
When you change a number in `rules.ts`, rerun a simulation like this and update the table.
