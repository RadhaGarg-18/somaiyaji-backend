require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const { router: authRouter } = require('./routes/auth');
const usersRouter = require('./routes/users');
const timeEntriesRouter = require('./routes/timeentries');
const activityRouter = require('./routes/activity');
const screenshotsRouter = require('./routes/screenshots');
const appUsageRouter = require('./routes/appusage');
const reportsRouter = require('./routes/reports');
const db = require('./db');

// Auto-seed on first boot only — if there are no users yet (fresh deploy),
// create the demo Somaiyaji team so the dashboard has something to show.
// Once real employees exist, this never runs again and never wipes data.
const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
if (userCount === 0) {
  console.log('No users found — seeding demo Somaiyaji team...');
  require('./db/seed').seed();
}

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'somaiyaji-time-backend' }));

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/time-entries', timeEntriesRouter);
app.use('/api/activity', activityRouter);
app.use('/api/screenshots', screenshotsRouter);
app.use('/api/app-usage', appUsageRouter);
app.use('/api/reports', reportsRouter);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Somaiyaji Time backend running at http://localhost:${PORT}`);
  console.log(`Run "npm run seed" first if you haven't already, then log in with radha@somaiyaji.com / Somaiyaji@123`);
});
