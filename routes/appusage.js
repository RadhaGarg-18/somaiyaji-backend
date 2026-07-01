const express = require('express');
const { v4: uuid } = require('uuid');
const db = require('../db');

const router = express.Router();

// Agent logs foreground app/window usage
router.post('/', (req, res) => {
  const { time_entry_id, user_id, app_name, window_title, url, started_at, duration_seconds } = req.body;
  if (!time_entry_id || !user_id || !app_name || !started_at) {
    return res.status(400).json({ error: 'time_entry_id, user_id, app_name, started_at required' });
  }

  const catRow = db.prepare('SELECT category FROM app_categories WHERE app_name = ?').get(app_name);
  const category = catRow ? catRow.category : 'unclassified';

  const id = uuid();
  db.prepare(`INSERT INTO app_usage (id,time_entry_id,user_id,app_name,window_title,url,category,started_at,duration_seconds)
              VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(id, time_entry_id, user_id, app_name, window_title || null, url || null, category, started_at, duration_seconds || 0);

  res.status(201).json({ id, category });
});

router.get('/', (req, res) => {
  const { user_id, from, to } = req.query;
  let query = 'SELECT * FROM app_usage WHERE 1=1';
  const params = [];
  if (user_id) { query += ' AND user_id = ?'; params.push(user_id); }
  if (from) { query += ' AND started_at >= ?'; params.push(from); }
  if (to) { query += ' AND started_at <= ?'; params.push(to); }
  query += ' ORDER BY started_at DESC LIMIT 500';
  res.json(db.prepare(query).all(...params));
});

// Admin: set/update category for an app (productive / neutral / unproductive)
router.put('/categories/:app_name', (req, res) => {
  const { category } = req.body;
  if (!['productive', 'neutral', 'unproductive'].includes(category)) {
    return res.status(400).json({ error: 'category must be productive, neutral, or unproductive' });
  }
  db.prepare('INSERT OR REPLACE INTO app_categories (app_name, category) VALUES (?,?)')
    .run(req.params.app_name, category);
  res.json({ app_name: req.params.app_name, category });
});

router.get('/categories', (req, res) => {
  res.json(db.prepare('SELECT * FROM app_categories ORDER BY app_name').all());
});

module.exports = router;
