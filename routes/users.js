const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const db = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT id,name,email,role,team,created_at FROM users ORDER BY name').all());
});

// Admin creates a login for a new team member
router.post('/', (req, res) => {
  const { name, email, password, role, team } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email, password required' });

  const id = uuid();
  const password_hash = bcrypt.hashSync(password, 10);
  try {
    db.prepare('INSERT INTO users (id,name,email,password_hash,role,team) VALUES (?,?,?,?,?,?)')
      .run(id, name, email, password_hash, role || 'member', team || null);
  } catch (e) {
    return res.status(409).json({ error: 'A user with that email already exists' });
  }
  res.status(201).json({ id, name, email, role: role || 'member', team });
});

module.exports = router;
