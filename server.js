const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Database ----------
// This creates the file "daily-helper.db" if it doesn't exist yet
const db = new Database(path.join(__dirname, "daily-helper.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0
    
  )
    
`);
db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS people (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    relation TEXT NOT NULL,
    photo TEXT NOT NULL DEFAULT ''
  );

  
  CREATE TABLE IF NOT EXISTS journal (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    mood TEXT NOT NULL,
    tags TEXT NOT NULL DEFAULT '[]',
    note TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS emergency (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL
  );
`);

// ---------- Middleware ----------
// ---------- Daily reset ----------
// Set TIMEZONE in the environment to your own, e.g. "Asia/Manila".
// If it isn't set, the computer's own timezone is used.
const TIMEZONE =
  process.env.TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone;

function todayKey() {
  // "en-CA" gives the format 2026-12-26
  return new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE });
}

function resetIfNewDay() {
  const today = todayKey();
  const row = db
    .prepare("SELECT value FROM settings WHERE key = 'last_reset'")
    .get();

  if (row && row.value === today) return; // already done today

  // First run ever: just remember today. Otherwise, uncheck every task.
  if (row) db.prepare("UPDATE tasks SET done = 0").run();

  db.prepare(
    `INSERT INTO settings (key, value) VALUES ('last_reset', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(today);
}

resetIfNewDay(); // when the server starts

// Also check on every tasks request, in case the server stays on for days
app.use("/api/tasks", (req, res, next) => {
  resetIfNewDay();
  next();
});

app.use(express.json({ limit: "2mb" }));
app.use((req, res, next) => {
  if (!req.body) req.body = {}; // Express 5 leaves it undefined when there is no JSON body
  next();
});
app.use(express.static(path.join(__dirname, "public"))); // serves your frontend files

// ---------- API routes ----------
// SQLite has no true/false, so done is stored as 0 or 1. This converts it back.
function formatTask(row) {
  return { id: row.id, text: row.text, done: Boolean(row.done) };
}

// GET: read all tasks
app.get("/api/tasks", (req, res) => {
  const rows = db.prepare("SELECT id, text, done FROM tasks ORDER BY id").all();
  res.json(rows.map(formatTask));
});

// POST: create a task
app.post("/api/tasks", (req, res) => {
  const text = String(req.body.text || "").trim();
  if (text === "") {
    return res.status(400).json({ error: "Text is required" });
  }
  const result = db.prepare("INSERT INTO tasks (text) VALUES (?)").run(text);
  res.status(201).json({ id: result.lastInsertRowid, text: text, done: false });
});

// PUT: check or uncheck a task
app.put("/api/tasks/:id", (req, res) => {
  const result = db
    .prepare("UPDATE tasks SET done = ? WHERE id = ?")
    .run(req.body.done ? 1 : 0, req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Task not found" });
  }
  res.json({ id: Number(req.params.id), done: Boolean(req.body.done) });
});

// DELETE: remove a task
app.delete("/api/tasks/:id", (req, res) => {
  const result = db
    .prepare("DELETE FROM tasks WHERE id = ?")
    .run(req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Task not found" });
  }
  res.status(204).end(); // 204 = success, nothing to send back
});
// ===== People =====
app.get("/api/people", (req, res) => {
  const rows = db
    .prepare("SELECT id, name, relation, photo FROM people ORDER BY id")
    .all();
  res.json(rows);
});

app.post("/api/people", (req, res) => {
  const name = String(req.body.name || "").trim();
  const relation = String(req.body.relation || "").trim();
  const photo = String(req.body.photo || "");
  if (name === "" || relation === "") {
    return res.status(400).json({ error: "Name and relation are required" });
  }
  const result = db
    .prepare("INSERT INTO people (name, relation, photo) VALUES (?, ?, ?)")
    .run(name, relation, photo);
  res.status(201).json({ id: result.lastInsertRowid, name, relation, photo });
});

app.delete("/api/people/:id", (req, res) => {
  const result = db
    .prepare("DELETE FROM people WHERE id = ?")
    .run(req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Person not found" });
  }
  res.status(204).end();
});

// ===== Journal =====
const MOODS = ["Good", "Okay", "Hard"];

function formatEntry(row) {
  return {
    id: row.id,
    date: row.date,
    mood: row.mood,
    tags: JSON.parse(row.tags), // text back into a list
    note: row.note,
  };
}

app.get("/api/journal", (req, res) => {
  const rows = db.prepare("SELECT * FROM journal ORDER BY date DESC").all();
  res.json(rows.map(formatEntry));
});

app.post("/api/journal", (req, res) => {
  const mood = String(req.body.mood || "");
  const note = String(req.body.note || "").trim();
  const tags = Array.isArray(req.body.tags) ? req.body.tags.map(String) : [];

  if (!MOODS.includes(mood)) {
    return res.status(400).json({ error: "Mood must be Good, Okay, or Hard" });
  }
  if (tags.length === 0 && note === "") {
    return res.status(400).json({ error: "Add a tag or a note" });
  }

  // The SERVER stamps the time, so it can't be faked or forgotten
  const date = new Date().toISOString();
  const result = db
    .prepare("INSERT INTO journal (date, mood, tags, note) VALUES (?, ?, ?, ?)")
    .run(date, mood, JSON.stringify(tags), note);
  res.status(201).json({ id: result.lastInsertRowid, date, mood, tags, note });
});

app.delete("/api/journal/:id", (req, res) => {
  const result = db
    .prepare("DELETE FROM journal WHERE id = ?")
    .run(req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Entry not found" });
  }
  res.status(204).end();
});

// ===== Emergency info =====
const EMERGENCY_FIELDS = [
  "name",
  "address",
  "conditions",
  "doctor",
  "doctorPhone",
  "contact1Name",
  "contact1Phone",
  "contact2Name",
  "contact2Phone",
  "number",
];

function readEmergency() {
  const row = db.prepare("SELECT data FROM emergency WHERE id = 1").get();
  const saved = row ? JSON.parse(row.data) : {};
  const info = {};
  EMERGENCY_FIELDS.forEach((field) => {
    info[field] = saved[field] || "";
  });
  return info;
}

app.get("/api/emergency", (req, res) => {
  res.json(readEmergency());
});

app.put("/api/emergency", (req, res) => {
  // Only accept the fields we know about, and only as text
  const info = {};
  EMERGENCY_FIELDS.forEach((field) => {
    info[field] = String(req.body[field] || "").trim();
  });
  db.prepare(
    `INSERT INTO emergency (id, data) VALUES (1, ?)
     ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
  ).run(JSON.stringify(info));
  res.json(info);
});
// ---------- Start ----------
app.listen(PORT, "127.0.0.1", () => {
  console.log(`Daily Helper running at http://localhost:${PORT}`);
});
