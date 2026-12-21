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

// ---------- Middleware ----------
app.use(express.json()); // lets the server read JSON sent by the browser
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

// ---------- Start ----------
app.listen(PORT, () => {
  console.log(`Daily Helper running at http://localhost:${PORT}`);
});
