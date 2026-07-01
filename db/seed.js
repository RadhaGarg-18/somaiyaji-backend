// Seeds the database with a demo Somaiyaji team, projects, and ~14 days of
// realistic time entries / activity / screenshots / app usage so the dashboard
// has something to show on day one. Safe to re-run (wipes and re-seeds).

const db = require('./index');
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');

const APPS = [
  { app: 'Excel', category: 'productive' },
  { app: 'Tally ERP', category: 'productive' },
  { app: 'Zoho CRM', category: 'productive' },
  { app: 'Outlook', category: 'productive' },
  { app: 'Google Chrome — client portfolio review', category: 'productive' },
  { app: 'Slack', category: 'neutral' },
  { app: 'Zoom', category: 'neutral' },
  { app: 'WhatsApp Web', category: 'unproductive' },
  { app: 'YouTube', category: 'unproductive' },
  { app: 'Instagram', category: 'unproductive' },
];

function wipe() {
  const tables = ['app_usage', 'screenshots', 'activity_intervals', 'time_entries', 'app_categories', 'projects', 'users'];
  for (const t of tables) db.prepare(`DELETE FROM ${t}`).run();
}

function seed() {
  wipe();

  const passwordHash = bcrypt.hashSync('Somaiyaji@123', 10);

  const users = [
    { id: uuid(), name: 'Radha Thakkar', email: 'radha@somaiyaji.com', role: 'admin', team: 'Advisory' },
    { id: uuid(), name: 'Aakash Verma', email: 'aakash@somaiyaji.com', role: 'member', team: 'Advisory' },
    { id: uuid(), name: 'Priya Nair', email: 'priya@somaiyaji.com', role: 'member', team: 'Client Ops' },
    { id: uuid(), name: 'Rohit Sharma', email: 'rohit@somaiyaji.com', role: 'manager', team: 'Client Ops' },
    { id: uuid(), name: 'Sneha Iyer', email: 'sneha@somaiyaji.com', role: 'member', team: 'Research' },
  ];
  const insertUser = db.prepare('INSERT INTO users (id,name,email,password_hash,role,team) VALUES (?,?,?,?,?,?)');
  for (const u of users) insertUser.run(u.id, u.name, u.email, passwordHash, u.role, u.team);

  const projects = [
    { id: uuid(), name: 'Client Portfolio Reviews', client: 'Internal', is_billable: 1 },
    { id: uuid(), name: 'Mutual Fund Research', client: 'Internal', is_billable: 0 },
    { id: uuid(), name: 'Onboarding — New Clients', client: 'Internal', is_billable: 1 },
    { id: uuid(), name: 'Tax Planning Season', client: 'Internal', is_billable: 1 },
  ];
  const insertProject = db.prepare('INSERT INTO projects (id,name,client,is_billable) VALUES (?,?,?,?)');
  for (const p of projects) insertProject.run(p.id, p.name, p.client, p.is_billable);

  const insertCat = db.prepare('INSERT OR REPLACE INTO app_categories (app_name, category) VALUES (?,?)');
  for (const a of APPS) insertCat.run(a.app, a.category);

  const insertEntry = db.prepare(`INSERT INTO time_entries
    (id,user_id,project_id,task_note,start_time,end_time,duration_seconds,is_manual_edit) VALUES (?,?,?,?,?,?,?,?)`);
  const insertInterval = db.prepare(`INSERT INTO activity_intervals
    (id,time_entry_id,user_id,interval_start,interval_end,mouse_events,keyboard_events,activity_score,idle_seconds) VALUES (?,?,?,?,?,?,?,?,?)`);
  const insertShot = db.prepare(`INSERT INTO screenshots
    (id,time_entry_id,user_id,captured_at,file_path,activity_score,blurred) VALUES (?,?,?,?,?,?,?)`);
  const insertApp = db.prepare(`INSERT INTO app_usage
    (id,time_entry_id,user_id,app_name,window_title,url,category,started_at,duration_seconds) VALUES (?,?,?,?,?,?,?,?,?)`);

  const now = new Date();
  const DAYS = 14;

  for (const user of users) {
    for (let d = DAYS; d >= 0; d--) {
      // Skip weekends
      const day = new Date(now);
      day.setDate(day.getDate() - d);
      if (day.getDay() === 0 || day.getDay() === 6) continue;

      // Each work day: 2-3 time entries totalling ~6-8 hours
      const numEntries = 2 + Math.floor(Math.random() * 2);
      let dayStartHour = 9 + Math.random() * 0.5;

      for (let e = 0; e < numEntries; e++) {
        const project = projects[Math.floor(Math.random() * projects.length)];
        const start = new Date(day);
        start.setHours(Math.floor(dayStartHour), (dayStartHour % 1) * 60, 0, 0);
        const durationHours = 1.5 + Math.random() * 2;
        const end = new Date(start.getTime() + durationHours * 3600 * 1000);
        dayStartHour = end.getHours() + end.getMinutes() / 60 + 0.25;

        const entryId = uuid();
        insertEntry.run(
          entryId, user.id, project.id,
          ['Client review calls', 'Portfolio rebalancing', 'Research & analysis', 'Client onboarding paperwork'][Math.floor(Math.random() * 4)],
          start.toISOString(), end.toISOString(), Math.round(durationHours * 3600), 0
        );

        // Activity intervals every 10 min
        let t = new Date(start);
        while (t < end) {
          const intervalEnd = new Date(Math.min(t.getTime() + 10 * 60000, end.getTime()));
          const baseActivity = user.role === 'manager' ? 55 : 60 + Math.random() * 35;
          const activityScore = Math.min(100, Math.max(5, Math.round(baseActivity - Math.random() * 20)));
          const idleSeconds = activityScore < 40 ? Math.round((100 - activityScore) * 3) : Math.round(Math.random() * 30);

          insertInterval.run(
            uuid(), entryId, user.id, t.toISOString(), intervalEnd.toISOString(),
            Math.round(activityScore * 3), Math.round(activityScore * 4), activityScore, idleSeconds
          );

          // ~1 screenshot per interval
          insertShot.run(
            uuid(), entryId, user.id, t.toISOString(),
            `/screenshots/${user.id}/${t.getTime()}.jpg`, activityScore, 1
          );

          // App usage sample for this interval
          const appPick = APPS[Math.floor(Math.random() * APPS.length)];
          insertApp.run(
            uuid(), entryId, user.id, appPick.app, appPick.app, null, appPick.category,
            t.toISOString(), 10 * 60
          );

          t = intervalEnd;
        }
      }
    }
  }

  console.log(`Seeded ${users.length} users, ${projects.length} projects, and ${DAYS} days of activity.`);
  console.log('Demo login: radha@somaiyaji.com / Somaiyaji@123 (admin)');
}

module.exports = { seed };

// Only auto-run when called directly (`node db/seed.js`) — when imported by
// server.js for auto-seed-on-boot, the caller decides when to run it.
if (require.main === module) {
  seed();
}
