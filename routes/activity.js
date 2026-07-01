const express = require('express');
const { v4: uuid } = require('uuid');
const db = require('../db');

const router = express.Router();

// Agent posts one activity interval (default every 10 min) — counts only, never raw input content
router.post('/', (req, res) => {
  const { time_entry_id, user_id, interval_start, interval_end, mouse_events, keyboard_events, idle_seconds } = req.body;
  if (!time_entry_id || !user_id || !interval_start || !interval_end) {
    return res.status(400).json({ error: 'time_entry_id, user_id, interval_start, interval_end required' });
  }

  const intervalSeconds = (new Date(interval_end) - new Date(interval_start)) / 1000;
  const eventDensity = (mouse_events || 0) + (keyboard_events || 0) * 1.5;
  const expectedBusyDensity = intervalSeconds * 0.8; // calibration constant
  const activity_score = Math.max(0, Math.min(100, Math.round((eventDensity / expectedBusyDensity) * 100)));

  const id = uuid();
  db.prepare(`INSERT INTO activity_intervals
    (id,time_entry_id,user_id,interval_start,interval_end,mouse_events,keyboard_events,activity_score,idle_seconds)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(id, time_entry_id, user_id, interval_start, interval_end, mouse_events || 0, keyboard_events || 0, activity_score, idle_seconds || 0);

  res.status(201).json({ id, activity_score });
});

router.get('/', (req, res) => {
  const { user_id, from, to } = req.query;
  let query = 'SELECT * FROM activity_intervals WHERE 1=1';
  const params = [];
  if (user_id) { query += ' AND user_id = ?'; params.push(user_id); }
  if (from) { query += ' AND interval_start >= ?'; params.push(from); }
  if (to) { query += ' AND interval_start <= ?'; params.push(to); }
  query += ' ORDER BY interval_start ASC';
  res.json(db.prepare(query).all(...params));
});

module.exports = router;
