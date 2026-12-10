import { CalendarClock, ChevronLeft, ChevronRight, Clock, ListChecks, NotebookPen, Plus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { addDays } from "../../lib/dates";
import { planner, type DayLog, type Note } from "../../lib/planner";
import type { Task } from "../../lib/progress";
import { progress } from "./checklist";
import { COLOR_HEX, MoodPicker, fmt, headline, moodOf, useAutosize } from "./shared";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
// 1 Jan 2023 was a Sunday
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: "short" }));

/** sort a day's items: all-day first, then by time */
const byTime = (a: Note, b: Note) => (a.time ?? "").localeCompare(b.time ?? "") || a.createdAt.localeCompare(b.createdAt);

type Props = {
  notes: Note[];
  logs: DayLog[];
  tasks: Task[];
  today: string;
  start: string;
  selected: string;
  onSelect: (day: string) => void;
  onOpen: (n: Note) => void;
};

export function CalendarView({ notes, logs, tasks, today, start, selected, onSelect, onOpen }: Props) {
  const [month, setMonth] = useState(() => ({ y: Number(selected.slice(0, 4)), m: Number(selected.slice(5, 7)) - 1 }));

  const byDay = useMemo(() => {
    const m = new Map<string, Note[]>();
    notes.forEach((n) => n.day && m.set(n.day, [...(m.get(n.day) ?? []), n]));
    m.forEach((list) => list.sort(byTime));
    return m;
  }, [notes]);
  const logByDay = useMemo(() => new Map(logs.map((l) => [l.day, l])), [logs]);
  const tasksByDay = useMemo(() => {
    const m = new Map<string, Task[]>();
    tasks.forEach((t) => m.set(t.date, [...(m.get(t.date) ?? []), t]));
    return m;
  }, [tasks]);

  // six weeks, starting on the Sunday on or before the 1st
  const first = new Date(month.y, month.m, 1);
  const gridStart = addDays(iso(month.y, month.m, 1), -first.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const monthKey = iso(month.y, month.m, 1).slice(0, 7);

  const shift = (n: number) => {
    const d = new Date(month.y, month.m + n, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
  };
  const goToday = () => {
    setMonth({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });
    onSelect(today);
  };
  const pick = (day: string) => {
    onSelect(day);
    if (day.slice(0, 7) !== monthKey) setMonth({ y: Number(day.slice(0, 4)), m: Number(day.slice(5, 7)) - 1 });
  };

  // keyboard: arrows move a day / a week
  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addDays(selected, step);
    pick(next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus());
  };

  const overdue = notes.filter((n) => n.day && n.day < today && !n.done).sort((a, b) => a.day!.localeCompare(b.day!));
  const upcoming = notes
    .filter((n) => n.day && n.day > today && n.day <= addDays(today, 14) && !n.done)
    .sort((a, b) => a.day!.localeCompare(b.day!) || byTime(a, b));

  return (
    <div className="cal-layout">
      <div className="cal-main">
        <section className="card cal-card">
          <div className="cal-head">
            <h2>{fmt.monthYear(month.y, month.m)}</h2>
            <div className="cal-nav">
              <button type="button" className="ghost-btn small" onClick={goToday}>
                Today
              </button>
              <button type="button" className="plan-icon-btn" aria-label="Previous month" onClick={() => shift(-1)}>
                <ChevronLeft size={18} />
              </button>
              <button type="button" className="plan-icon-btn" aria-label="Next month" onClick={() => shift(1)}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div className="cal-grid" role="grid" aria-label={fmt.monthYear(month.y, month.m)} onKeyDown={onKey}>
            {WEEKDAYS.map((w) => (
              <span key={w} className="cal-wd" role="columnheader">
                {w}
              </span>
            ))}
            {cells.map((d) => {
              const items = byDay.get(d) ?? [];
              const log = logByDay.get(d);
              const mood = moodOf(log?.mood);
              const taskCount = tasksByDay.get(d)?.length ?? 0;
              const label = [
                fmt.weekday(d),
                fmt.monthDay(d),
                items.length ? `${items.length} planned` : "",
                taskCount ? `${taskCount} task${taskCount > 1 ? "s" : ""}` : "",
                log ? "has a log entry" : "",
              ]
                .filter(Boolean)
                .join(", ");
              return (
                <button
                  key={d}
                  type="button"
                  role="gridcell"
                  data-day={d}
                  tabIndex={d === selected ? 0 : -1}
                  aria-selected={d === selected}
                  aria-label={label}
                  className={[
                    "cal-cell",
                    d.slice(0, 7) !== monthKey && "out",
                    d === today && "today",
                    d === selected && "on",
                    d < today && "past",
                    d === start && "start",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => pick(d)}
                >
                  <span className="cal-num">{Number(d.slice(8))}</span>
                  {d === start && <span className="cal-flag">Day 1</span>}
                  <span className="cal-items" aria-hidden="true">
                    {items.slice(0, 2).map((n) => (
                      <span key={n.id} className={`cal-pill ${n.done ? "done" : ""}`} style={{ ["--c" as string]: COLOR_HEX[n.color] }}>
                        {n.time && <b>{n.time}</b>}
                        {headline(n)}
                      </span>
                    ))}
                    {items.length > 2 && <span className="cal-more">+{items.length - 2} more</span>}
                  </span>
                  <span className="cal-dots" aria-hidden="true">
                    {items.slice(0, 4).map((n) => (
                      <i key={n.id} style={{ background: COLOR_HEX[n.color === "none" ? "violet" : n.color] }} />
                    ))}
                    {taskCount > 0 && <i className="task" />}
                  </span>
                  {mood && <span className="cal-mood" style={{ background: mood.color }} aria-hidden="true" />}
                  {!mood && log && <span className="cal-mood plain" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <div className="cal-legend" aria-hidden="true">
            <span>
              <i className="lg-note" /> Planned
            </span>
            <span>
              <i className="lg-task" /> Task
            </span>
            <span>
              <i className="lg-mood" /> Day log
            </span>
          </div>
        </section>

        {(overdue.length > 0 || upcoming.length > 0) && (
          <section className="card upcoming-card">
            {overdue.length > 0 && (
              <>
                <div className="plan-head">
                  <h2 className="late-h">Not done yet</h2>
                  <span className="plan-count">{overdue.length}</span>
                </div>
                <ul className="agenda">
                  {overdue.slice(0, 6).map((n) => (
                    <AgendaRow key={n.id} note={n} onOpen={onOpen} dayLabel={fmt.relative(n.day!, today) ?? fmt.short(n.day!)} late />
                  ))}
                </ul>
              </>
            )}
            {upcoming.length > 0 && (
              <>
                <div className="plan-head">
                  <h2>Coming up</h2>
                  <span className="muted small">Next 2 weeks</span>
                </div>
                <ul className="agenda">
                  {upcoming.slice(0, 8).map((n) => (
                    <AgendaRow key={n.id} note={n} onOpen={onOpen} dayLabel={fmt.relative(n.day!, today) ?? fmt.short(n.day!)} />
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
      </div>

      <DayPanel
        key={selected}
        day={selected}
        today={today}
        items={byDay.get(selected) ?? []}
        tasks={tasksByDay.get(selected) ?? []}
        log={logByDay.get(selected)}
        onOpen={onOpen}
      />
    </div>
  );
}

function AgendaRow({ note: n, onOpen, dayLabel, late }: { note: Note; onOpen: (n: Note) => void; dayLabel?: string; late?: boolean }) {
  const { done, total } = progress(n.checklist);
  return (
    <li className={`agenda-row ${n.done ? "done" : ""}`} style={{ ["--c" as string]: COLOR_HEX[n.color === "none" ? "violet" : n.color] }}>
      <button
        type="button"
        className="ne-check"
        role="checkbox"
        aria-checked={n.done}
        aria-label={`Done: ${headline(n)}`}
        onClick={() => planner.patch(n.id, { done: !n.done })}
      />
      <button type="button" className="agenda-main" onClick={() => onOpen(n)}>
        <span className="agenda-title">{headline(n)}</span>
        <span className="agenda-meta">
          {dayLabel && <span className={late ? "late" : ""}>{dayLabel}</span>}
          {n.time ? (
            <span>
              <Clock size={12} aria-hidden="true" /> {fmt.time(n.time)}
            </span>
          ) : (
            !dayLabel && <span>All day</span>
          )}
          {total > 0 && (
            <span>
              <ListChecks size={12} aria-hidden="true" /> {done}/{total}
            </span>
          )}
          {n.tags.slice(0, 2).map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </span>
      </button>
    </li>
  );
}

function DayPanel({
  day,
  today,
  items,
  tasks,
  log,
  onOpen,
}: {
  day: string;
  today: string;
  items: Note[];
  tasks: Task[];
  log: DayLog | undefined;
  onOpen: (n: Note) => void;
}) {
  const rel = fmt.relative(day, today);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const add = () => {
    const t = title.trim();
    if (!t) return;
    planner.save(planner.blank({ title: t, day, time: time || null }), { delay: 0 });
    setTitle("");
    setTime("");
  };

  // the day's log, saved as you type
  const [body, setBody] = useState(log?.body ?? "");
  const [mood, setMood] = useState<number | null>(log?.mood ?? null);
  const logRef = useRef<HTMLTextAreaElement>(null);
  useAutosize(logRef, body);
  const saveLog = (b: string, m: number | null) => planner.saveLog(day, b, m);
  const done = items.filter((n) => n.done).length;

  return (
    <aside className="card day-panel" aria-label={`${fmt.weekday(day)}, ${fmt.monthDay(day)}`}>
      <div className="day-head">
        <div>
          <p className="eyebrow">{rel ?? fmt.weekday(day)}</p>
          <h2>{rel ? `${fmt.weekday(day)}, ${fmt.monthDay(day)}` : fmt.monthDay(day)}</h2>
        </div>
        {items.length > 0 && (
          <span className="day-ring" style={{ ["--p" as string]: `${(done / items.length) * 360}deg` }} aria-label={`${done} of ${items.length} done`}>
            <b>
              {done}/{items.length}
            </b>
          </span>
        )}
      </div>

      <form
        className="quick-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Plus size={16} aria-hidden="true" />
        <input
          value={title}
          maxLength={120}
          placeholder={`Add to ${rel?.toLowerCase() ?? fmt.short(day)}…`}
          aria-label="New item"
          onChange={(e) => setTitle(e.target.value)}
        />
        <input type="time" className="quick-time" value={time} aria-label="Time (optional)" onChange={(e) => setTime(e.target.value)} />
        <button type="submit" className="primary-btn small" disabled={!title.trim()}>
          Add
        </button>
      </form>

      {items.length === 0 ? (
        <p className="empty day-empty">
          <CalendarClock size={15} aria-hidden="true" /> Nothing planned. Add something above, or give any note this day.
        </p>
      ) : (
        <ul className="agenda">
          {items.map((n) => (
            <AgendaRow key={n.id} note={n} onOpen={onOpen} />
          ))}
        </ul>
      )}

      {tasks.length > 0 && (
        <div className="day-tasks">
          <h3>Tasks</h3>
          <ul>
            {tasks.map((t) => (
              <li key={t.id} className={t.done ? "done" : ""}>
                <i aria-hidden="true" />
                {t.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="day-log">
        <div className="day-log-head">
          <h3>
            <NotebookPen size={15} aria-hidden="true" /> Day log
          </h3>
          <MoodPicker
            value={mood}
            size={18}
            onChange={(m) => {
              setMood(m);
              saveLog(body, m);
            }}
          />
        </div>
        <textarea
          ref={logRef}
          value={body}
          rows={3}
          maxLength={5000}
          placeholder={day > today ? "Write down what this day is for…" : "How did the day go? What did you learn?"}
          aria-label="Day log"
          onChange={(e) => {
            setBody(e.target.value);
            saveLog(e.target.value, mood);
          }}
        />
      </div>
    </aside>
  );
}
