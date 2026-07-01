const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuid } = require('uuid');
const db = require('../db');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'screenshots');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, `${uuid()}${path.extname(file.originalname) || '.jpg'}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Agent uploads a screenshot captured during an interval
router.post('/', upload.single('screenshot'), (req, res) => {
  const { time_entry_id, user_id, captured_at, activity_score } = req.body;
  if (!req.file || !time_entry_id || !user_id) {
    return res.status(400).json({ error: 'screenshot file, time_entry_id, user_id required' });
  }

  const id = uuid();
  const filePath = `/uploads/screenshots/${req.file.filename}`;
  db.prepare(`INSERT INTO screenshots (id,time_entry_id,user_id,captured_at,file_path,activity_score,blurred)
              VALUES (?,?,?,?,?,?,1)`)
    .run(id, time_entry_id, user_id, captured_at || new Date().toISOString(), filePath, activity_score || null);

  res.status(201).json({ id, file_path: filePath });
});

router.get('/', (req, res) => {
  const { user_id, from, to } = req.query;
  let query = 'SELECT * FROM screenshots WHERE 1=1';
  const params = [];
  if (user_id) { query += ' AND user_id = ?'; params.push(user_id); }
  if (from) { query += ' AND captured_at >= ?'; params.push(from); }
  if (to) { query += ' AND captured_at <= ?'; params.push(to); }
  query += ' ORDER BY captured_at DESC LIMIT 200';
  res.json(db.prepare(query).all(...params));
});

// Delete a screenshot (employee/admin privacy control)
router.delete('/:id', (req, res) => {
  const shot = db.prepare('SELECT * FROM screenshots WHERE id = ?').get(req.params.id);
  if (!shot) return res.status(404).json({ error: 'not found' });
  const filePath = path.join(__dirname, '..', shot.file_path);
  fs.unlink(filePath, () => {});
  db.prepare('DELETE FROM screenshots WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

module.exports = router;
