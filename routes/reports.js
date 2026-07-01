const express = require('express');
const db = require('../db');

const router = express.Router();

// Team summary for a date range: hours worked, avg activity, productive % per user
router.get('/team-summary', (req, res) => {
  const { from, to } = req.query;
  const users = db.prepare('SELECT id,name,team FROM users').all();

  const summary = users.map(u => {
    const timeRow = db.prepare(`
      SELECT COALESCE(SUM(duration_seconds),0) as total_seconds
      FROM time_entries WHERE user_id = ? AND start_time >= ? AND start_time <= ?
    `).get(u.id, from || '2000-01-01', to || '2100-01-01');

    const activityRow = db.prepare(`
      SELECT AVG(activity_score) as avg_activity, SUM(idle_seconds) as idle_seconds
      FROM activity_intervals WHERE user_id = ? AND interval_start >= ? AND interval_start <= ?
    `).get(u.id, from || '2000-01-01', to || '2100-01-01');

    const appRows = db.prepare(`
      SELECT category, SUM(duration_seconds) as seconds
      FROM app_usage WHERE user_id = ? AND started_at >= ? AND started_at <= ?
      GROUP BY category
    `).all(u.id, from || '2000-01-01', to || '2100-01-01');

    const totalAppSeconds = appRows.reduce((s, r) => s + r.seconds, 0) || 1;
    const productiveSeconds = appRows.find(r => r.category === 'productive')?.seconds || 0;

    return {
      user_id: u.id,
      name: u.name,
      team: u.team,
      total_hours: +(timeRow.total_seconds / 3600).toFixed(1),
      avg_activity: activityRow.avg_activity ? Math.round(activityRow.avg_activity) : 0,
      idle_hours: +((activityRow.idle_seconds || 0) / 3600).toFixed(1),
      productive_pct: Math.round((productiveSeconds / totalAppSeconds) * 100)
    };
  });

  res.json(summary);
});

// Top apps/sites across the team for a date range
router.get('/top-apps', (req, res) => {
  const { from, to, user_id } = req.query;
  let query = `SELECT app_name, category, SUM(duration_seconds) as total_seconds, COUNT(*) as sessions
               FROM app_usage WHERE started_at >= ? AND started_at <= ?`;
  const params = [from || '2000-01-01', to || '2100-01-01'];
  if (user_id) { query += ' AND user_id = ?'; params.push(user_id); }
  query += ' GROUP BY app_name ORDER BY total_seconds DESC LIMIT 15';
  res.json(db.prepare(query).all(...params));
});

// Daily activity trend for one user (for line/area charts)
router.get('/activity-trend', (req, res) => {
  const { user_id, from, to } = req.query;
  if (!user_id) return res.status(400).json({ error: 'user_id required' });
  const rows = db.prepare(`
    SELECT substr(interval_start,1,10) as day, AVG(activity_score) as avg_activity, SUM(idle_seconds) as idle_seconds
    FROM activity_intervals
    WHERE user_id = ? AND interval_start >= ? AND interval_start <= ?
    GROUP BY day ORDER BY day ASC
  `).all(user_id, from || '2000-01-01', to || '2100-01-01');
  res.json(rows.map(r => ({ ...r, avg_activity: Math.round(r.avg_activity) })));
});

module.exports = router;
