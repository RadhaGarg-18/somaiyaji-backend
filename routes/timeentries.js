const express = require('express');
const { v4: uuid } = require('uuid');
const db = require('../db');

const router = express.Router();

// Start a new time entry (agent calls this when user hits "start timer")
router.post('/start', (req, res) => {
  const { user_id, project_id, task_note } = req.body;
  if (!user_id) return res.status(400).json({ error: 'user_id required' });

  const id = uuid();
  db.prepare(`INSERT INTO time_entries (id,user_id,project_id,task_note,start_time)
              VALUES (?,?,?,?,datetime('now'))`).run(id, user_id, project_id || null, task_note || null);

  res.status(201).json(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id));
});

// Stop a running time entry
router.post('/:id/stop', (req, res) => {
  const entry = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'not found' });

  const end = new Date();
  const duration = Math.round((end - new Date(entry.start_time)) / 1000);
  db.prepare(`UPDATE time_entries SET end_time = ?, duration_seconds = ? WHERE id = ?`)
    .run(end.toISOString(), duration, entry.id);

  res.json(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(entry.id));
});

// Manual edit (with required reason, for audit trail / anti-fraud)
router.patch('/:id', (req, res) => {
  const { start_time, end_time, edit_reason } = req.body;
  if (!edit_reason) return res.status(400).json({ error: 'edit_reason is required for manual edits' });

  const entry = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'not found' });

  const newStart = start_time || entry.start_time;
  const newEnd = end_time || entry.end_time;
  const duration = newEnd ? Math.round((new Date(newEnd) - new Date(newStart)) / 1000) : entry.duration_seconds;

  db.prepare(`UPDATE time_entries SET start_time=?, end_time=?, duration_seconds=?, is_manual_edit=1, edit_reason=? WHERE id=?`)
    .run(newStart, newEnd, duration, edit_reason, entry.id);

  res.json(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(entry.id));
});

// Timesheet: entries for a user within a date range
router.get('/', (req, res) => {
  const { user_id, from, to } = req.query;
  let query = 'SELECT * FROM time_entries WHERE 1=1';
  const params = [];
  if (user_id) { query += ' AND user_id = ?'; params.push(user_id); }
  if (from) { query += ' AND start_time >= ?'; params.push(from); }
  if (to) { query += ' AND start_time <= ?'; params.push(to); }
  query += ' ORDER BY start_time DESC';
  res.json(db.prepare(query).all(...params));
});

module.exports = router;
