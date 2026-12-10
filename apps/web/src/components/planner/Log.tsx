import { BookOpen, Flame, PenLine, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { addDays } from "../../lib/dates";
import { planner, type DayLog } from "../../lib/planner";
import { MOODS, MoodPicker, fmt, moodOf, useAutosize } from "./shared";

const WEEKS = 26;

/** a journal: today's entry on top, a mood map of the last weeks, and every past entry */
export function LogView({ logs, today, onPickDay }: { logs: DayLog[]; today: string; onPickDay: (day: string) => void }) {
  const [q, setQ] = useState("");
  const byDay = useMemo(() => new Map(logs.map((l) => [l.day, l])), [logs]);

  // days in a row with an entry, counting back from today (or yesterday, if today is still empty)
  const streak = useMemo(() => {
    let d = byDay.has(today) ? today : addDays(today, -1);
    let n = 0;
    while (byDay.has(d)) {
      n++;
      d = addDays(d, -1);
    }
    return n;
  }, [byDay, today]);
  const recent = logs.filter((l) => l.day > addDays(today, -30) && l.mood);
  const avg = recent.length ? recent.reduce((s, l) => s + l.mood!, 0) / recent.length : null;

  // the mood map: WEEKS columns of 7 days, ending this week
  const end = addDays(today, 6 - new Date(today + "T00:00").getDay());
  const mapStart = addDays(end, -(WEEKS * 7 - 1));
  const mapDays = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(mapStart, i));

  const query = q.trim().toLowerCase();
  const past = logs.filter((l) => l.day !== today && (!query || l.body.toLowerCase().includes(query)));
  const groups = new Map<string, DayLog[]>();
  past.forEach((l) => {
    const k = l.day.slice(0, 7);
    groups.set(k, [...(groups.get(k) ?? []), l]);
  });

  return (
    <div className="log-view">
      <Entry key={today} day={today} today={today} log={byDay.get(today)} big />

      <section className="card log-stats">
        <div className="log-stat">
          <span className="log-stat-icon" aria-hidden="true">
            <Flame size={18} />
          </span>
          <b>{streak}</b>
          <span>day{streak === 1 ? "" : "s"} in a row</span>
        </div>
        <div className="log-stat">
          <span className="log-stat-icon" aria-hidden="true">
            <BookOpen size={18} />
          </span>
          <b>{logs.length}</b>
          <span>entr{logs.length === 1 ? "y" : "ies"}</span>
        </div>
        <div className="log-stat">
          {avg ? (
            <>
              <span className="log-stat-icon" aria-hidden="true" style={{ color: moodOf(Math.round(avg))!.color }}>
                {(() => {
                  const M = moodOf(Math.round(avg))!.icon;
                  return <M size={18} />;
                })()}
              </span>
              <b>{moodOf(Math.round(avg))!.label}</b>
              <span>mood, last 30 days</span>
            </>
          ) : (
            <>
              <span className="log-stat-icon muted-icon" aria-hidden="true">
                {(() => {
                  const M = MOODS[2].icon;
                  return <M size={18} />;
                })()}
              </span>
              <b>–</b>
              <span>pick a mood to see trends</span>
            </>
          )}
        </div>

        <div className="mood-map-wrap">
          <div className="mood-map" role="img" aria-label={`Mood over the last ${WEEKS} weeks`}>
            {mapDays.map((d) => {
              const l = byDay.get(d);
              const m = moodOf(l?.mood);
              return (
                <button
                  key={d}
                  type="button"
                  tabIndex={-1}
                  className={`mm-cell ${d > today ? "future" : ""} ${l ? "has" : ""} ${d === today ? "today" : ""}`}
                  style={m ? { background: m.color } : undefined}
                  title={`${fmt.short(d)}${m ? ` · ${m.label}` : l ? " · entry" : ""}`}
                  disabled={d > today}
                  onClick={() => onPickDay(d)}
                />
              );
            })}
          </div>
          <div className="mood-key" aria-hidden="true">
            {MOODS.map((m) => (
              <span key={m.value}>
                <i style={{ background: m.color }} />
                {m.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="log-list-head">
        <h2>Past entries</h2>
        {logs.length > 1 && (
          <label className="search-field small">
            <Search size={15} aria-hidden="true" />
            <input value={q} placeholder="Search your log" aria-label="Search your log" onChange={(e) => setQ(e.target.value)} />
            {q && (
              <button type="button" aria-label="Clear search" onClick={() => setQ("")}>
                <X size={14} />
              </button>
            )}
          </label>
        )}
      </div>

      {past.length === 0 ? (
        <p className="empty">{query ? "Nothing matches that search." : "Your past entries will collect here, one per day."}</p>
      ) : (
        [...groups].map(([month, list]) => (
          <section key={month} className="log-month">
            <h3 className="notes-group">{fmt.monthYear(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1)}</h3>
            <ol className="log-timeline">
              {list.map((l) => (
                <li key={l.day}>
                  <Entry day={l.day} today={today} log={l} />
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </div>
  );
}

/** one day's entry; past ones open for editing on demand */
function Entry({ day, today, log, big }: { day: string; today: string; log: DayLog | undefined; big?: boolean }) {
  const [editing, setEditing] = useState(Boolean(big));
  const [body, setBody] = useState(log?.body ?? "");
  const [mood, setMood] = useState<number | null>(log?.mood ?? null);
  const ref = useRef<HTMLTextAreaElement>(null);
  useAutosize(ref, editing ? body : "");
  const m = moodOf(mood);
  const save = (b: string, md: number | null) => planner.saveLog(day, b, md);
  const rel = fmt.relative(day, today);

  return (
    <article className={`card log-entry ${big ? "big" : ""}`} style={m ? { ["--mood" as string]: m.color } : undefined}>
      <div className="log-entry-head">
        <div className="log-date">
          <span className="log-day">{Number(day.slice(8))}</span>
          <span>
            <b>{rel ?? fmt.weekday(day)}</b>
            <small>{rel ? fmt.monthDay(day) : fmt.short(day)}</small>
          </span>
        </div>
        {editing ? (
          <MoodPicker
            value={mood}
            onChange={(v) => {
              setMood(v);
              save(body, v);
            }}
          />
        ) : (
          <div className="log-entry-tools">
            {m && (
              <span className="mood-badge" style={{ color: m.color }}>
                <m.icon size={16} aria-hidden="true" /> {m.label}
              </span>
            )}
            <button type="button" className="plan-icon-btn" aria-label={`Edit the entry for ${fmt.short(day)}`} title="Edit" onClick={() => setEditing(true)}>
              <PenLine size={16} />
            </button>
          </div>
        )}
      </div>
      {editing ? (
        <>
          <textarea
            ref={ref}
            className="log-text"
            value={body}
            rows={big ? 4 : 3}
            maxLength={5000}
            autoFocus={!big}
            placeholder={big ? "What happened today? What went well, what didn't, what's next?" : "Write about this day…"}
            aria-label={`Log for ${fmt.short(day)}`}
            onChange={(e) => {
              setBody(e.target.value);
              save(e.target.value, mood);
            }}
          />
          {!big && (
            <div className="log-entry-foot">
              <button type="button" className="ghost-btn small" onClick={() => setEditing(false)}>
                Done
              </button>
            </div>
          )}
        </>
      ) : (
        body.trim() && <p className="log-body">{body}</p>
      )}
    </article>
  );
}
