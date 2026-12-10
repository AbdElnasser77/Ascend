import { Router } from "express";
import { requireAuth } from "../auth/requireAuth.js";
import { pool } from "../db/pool.js";
import { HttpError, date, isUuid, param } from "../http.js";

/**
 * The planner: notes and a daily log. It's a place to think and plan, so nothing here earns or costs XP.
 */

export const NOTE_COLORS = ["none", "violet", "blue", "green", "amber", "rose"] as const;
const MAX_CHECKLIST = 200;
const MAX_TAGS = 8;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

type ChecklistItem = { id: string; text: string; done: boolean; heading?: true };

const str = (v: unknown, field: string, max: number) => {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") throw new HttpError(400, `${field} must be text`, field);
  if (v.length > max) throw new HttpError(400, `${field} can be at most ${max} characters`, field);
  return v;
};

function checklist(v: unknown): ChecklistItem[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > MAX_CHECKLIST) throw new HttpError(400, `A checklist can have up to ${MAX_CHECKLIST} items`, "checklist");
  return v.map((raw) => {
    const o = (raw ?? {}) as Record<string, unknown>;
    if (!isUuid(o.id)) throw new HttpError(400, "Checklist items need an id", "checklist");
    const text = str(o.text, "checklist", 200);
    // a heading starts a section; it is never ticked
    return o.heading === true ? { id: o.id, text, done: false, heading: true as const } : { id: o.id, text, done: o.done === true };
  });
}

function tags(v: unknown): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new HttpError(400, "Tags must be a list", "tags");
  const out = [...new Set(v.map((t) => (typeof t === "string" ? t.trim().toLowerCase() : "")).filter(Boolean))];
  if (out.length > MAX_TAGS || out.some((t) => t.length > 24)) throw new HttpError(400, `Up to ${MAX_TAGS} tags, 24 characters each`, "tags");
  return out;
}

function note(body: Record<string, unknown>) {
  const color = body.color ?? "none";
  if (!(NOTE_COLORS as readonly unknown[]).includes(color)) throw new HttpError(400, "Unknown colour", "color");
  const day = body.day === null || body.day === undefined || body.day === "" ? null : date(body.day, "day");
  const time = body.time === null || body.time === undefined || body.time === "" ? null : body.time;
  if (time !== null && (typeof time !== "string" || !TIME_RE.test(time))) throw new HttpError(400, "Time must be HH:MM", "time");
  if (time && !day) throw new HttpError(400, "Pick a day for the time", "time");
  const n = {
    title: str(body.title, "title", 120).trim(),
    body: str(body.body, "body", 20000),
    checklist: checklist(body.checklist),
    color: color as string,
    tags: tags(body.tags),
    pinned: body.pinned === true,
    day,
    time: time as string | null,
    done: body.done === true,
  };
  if (!n.title && !n.body.trim() && n.checklist.length === 0) throw new HttpError(400, "A note needs a title, some text or a checklist", "title");
  return n;
}

const NOTE_COLUMNS = `id, title, body, checklist, color, tags, pinned, to_char(day, 'YYYY-MM-DD') AS day, time, done,
  created_at AS "createdAt", updated_at AS "updatedAt"`;

export const plannerRouter = Router();
plannerRouter.use(requireAuth);

// ---------- everything at once ----------

plannerRouter.get("/planner", async (req, res) => {
  const userId = req.user!.sub;
  const [notes, logs] = await Promise.all([
    pool.query(`SELECT ${NOTE_COLUMNS} FROM notes WHERE user_id = $1 ORDER BY updated_at DESC`, [userId]),
    pool.query(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, body, mood, updated_at AS "updatedAt"
         FROM day_logs WHERE user_id = $1 ORDER BY day DESC`,
      [userId],
    ),
  ]);
  res.json({ notes: notes.rows, logs: logs.rows });
});

// ---------- notes: create or replace by the client's id ----------

plannerRouter.put("/notes/:id", async (req, res) => {
  const id = param(req, "id");
  const userId = req.user!.sub;
  const n = note(req.body ?? {});
  const { rows } = await pool.query(
    `INSERT INTO notes (id, user_id, title, body, checklist, color, tags, pinned, day, time, done)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (id) DO UPDATE SET
       title = EXCLUDED.title, body = EXCLUDED.body, checklist = EXCLUDED.checklist, color = EXCLUDED.color,
       tags = EXCLUDED.tags, pinned = EXCLUDED.pinned, day = EXCLUDED.day, time = EXCLUDED.time, done = EXCLUDED.done,
       updated_at = now()
     WHERE notes.user_id = EXCLUDED.user_id
     RETURNING ${NOTE_COLUMNS}`,
    [id, userId, n.title, n.body, JSON.stringify(n.checklist), n.color, n.tags, n.pinned, n.day, n.time, n.done],
  );
  if (!rows[0]) throw new HttpError(404, "Not found");
  res.json(rows[0]);
});

plannerRouter.delete("/notes/:id", async (req, res) => {
  await pool.query(`DELETE FROM notes WHERE id = $1 AND user_id = $2`, [param(req, "id"), req.user!.sub]);
  res.status(204).end();
});

// ---------- the daily log: one entry per day; an empty one is removed ----------

plannerRouter.put("/logs/:day", async (req, res) => {
  const day = date(req.params.day, "day");
  const userId = req.user!.sub;
  const body = str(req.body?.body, "log", 5000);
  const mood = req.body?.mood === null || req.body?.mood === undefined ? null : Number(req.body.mood);
  if (mood !== null && !(Number.isInteger(mood) && mood >= 1 && mood <= 5)) throw new HttpError(400, "Mood must be 1–5", "mood");

  if (!body.trim() && mood === null) {
    await pool.query(`DELETE FROM day_logs WHERE user_id = $1 AND day = $2`, [userId, day]);
    res.status(204).end();
    return;
  }
  const { rows } = await pool.query(
    `INSERT INTO day_logs (user_id, day, body, mood) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, day) DO UPDATE SET body = EXCLUDED.body, mood = EXCLUDED.mood, updated_at = now()
     RETURNING to_char(day, 'YYYY-MM-DD') AS day, body, mood, updated_at AS "updatedAt"`,
    [userId, day, body, mood],
  );
  res.json(rows[0]);
});
