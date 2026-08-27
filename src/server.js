// Server entry — Express + EJS + SQLite
const path = require('path');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 4000;
const DB_PATH = path.join(__dirname, '..', 'data', 'portfolio.db');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'change-me-please-bosku',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 8, httpOnly: true },
  })
);

// --- Database setup ---
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS profile (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    tags TEXT NOT NULL,
    link TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS experience (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    company TEXT NOT NULL,
    period TEXT NOT NULL,
    description TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    read INTEGER DEFAULT 0
  );
`);

// --- Seed defaults on first boot ---
const seedKV = db.prepare('INSERT OR IGNORE INTO profile (key, value) VALUES (?, ?)');
const defaults = {
  name: 'Bosku',
  title: 'Full-Stack Tinkerer · Bot Operator',
  tagline: 'I ship bots, farm protocols, and occasionally touch grass.',
  location: 'Indonesia',
  email: 'you@example.com',
  github: 'https://github.com/',
  twitter: 'https://x.com/',
  about: 'Ayo. I build automation that turns hours of manual grind into minutes — multi-wallet farms, airdrop claim flows, scraping pipelines, and the dashboard to keep an eye on all of it.',
  skills: JSON.stringify(['Node.js', 'Python', 'Solidity', 'Reverse Engineering', 'Browser Automation', 'Proxy Networks']),
  accent: '#7c3aed',
};
for (const [k, v] of Object.entries(defaults)) seedKV.run(k, v);

// Seed admin user (bosku / bosku123) on first run
const adminRow = db.prepare('SELECT id FROM users WHERE username = ?').get('bosku');
if (!adminRow) {
  const hash = bcrypt.hashSync('bosku123', 10);
  db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)').run(
    'bosku', hash, Date.now()
  );
  console.log('  → seeded admin user: bosku / bosku123 (change after first login)');
}

if (db.prepare('SELECT COUNT(*) AS c FROM projects').get().c === 0) {
  const now = Date.now();
  const seedProjects = db.prepare(
    'INSERT INTO projects (title, description, tags, link, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  seedProjects.run('AFK Heroes Farm', 'Multi-wallet AFK Heroes bot with auto-claim, ancient appraisal & inventory filter.', 'Python,Proxy,Game', '#', 1, now);
  seedProjects.run('WOLF Airdrop Claimer', 'Verifies on-chain state, fetches Merkle proof, submits claim — no private key ever stored.', 'Solidity,Base,Web3', '#', 2, now);
  seedProjects.run('Interlink Auto-Login', 'Handles device fingerprint, OTP polling, and rotation across 4 accounts.', 'Python,Telegram', '#', 3, now);
  seedProjects.run('Gram Network Bot', 'Multi-account session manager with proxy rotation and device spoofing.', 'Python,Bot', '#', 4, now);
}

if (db.prepare('SELECT COUNT(*) AS c FROM experience').get().c === 0) {
  const seedExp = db.prepare(
    'INSERT INTO experience (role, company, period, description, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  seedExp.run('Bot Operator & Automation Engineer', 'Independent', '2024 — Present', 'Build & operate multi-wallet farming and airdrop automation at scale. Reverse-engineer game protocols, manage proxy fleets, and ship monitoring dashboards.', 1);
  seedExp.run('Full-Stack Developer', 'Various', '2022 — 2024', 'Shipped production Node.js + Postgres apps, designed internal tooling, ran on-call.', 2);
}

// --- Helpers ---
function getProfile() {
  const rows = db.prepare('SELECT key, value FROM profile').all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  // Display skills as comma-separated in admin form
  if (out.skills) {
    try { out.skills = JSON.parse(out.skills).join(', '); } catch { /* keep as-is */ }
  }
  return out;
}
function requireAdmin(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.redirect('/admin/login');
}

// --- Public routes ---
app.get('/', (req, res) => {
  const profile = getProfile();
  // Template does JSON.parse(profile.skills) — must be a JSON string
  try {
    profile.skills = db.prepare("SELECT value FROM profile WHERE key='skills'").get().value || '[]';
  } catch { profile.skills = '[]'; }
  const projects = db.prepare('SELECT * FROM projects ORDER BY sort_order ASC, id ASC').all();
  const experience = db.prepare('SELECT * FROM experience ORDER BY sort_order ASC, id ASC').all();
  res.render('public/index', { profile, projects, experience, query: req.query });
});

app.post('/contact', (req, res) => {
  const { name, email, body } = req.body;
  if (!name || !email || !body) return res.status(400).send('Missing fields');
  db.prepare('INSERT INTO messages (name, email, body, created_at) VALUES (?, ?, ?, ?)').run(
    name, email, body, Date.now()
  );
  res.redirect('/?ok=1#contact');
});

// --- Admin routes ---
app.get('/admin/login', (req, res) => {
  res.render('admin/login', { error: null });
});
app.post('/admin/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).render('admin/login', { error: 'Invalid credentials' });
  }
  req.session.userId = user.id;
  res.redirect('/admin');
});

app.get('/admin/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/admin/login'));
});

app.get('/admin', requireAdmin, (req, res) => {
  const profile = getProfile();
  const projects = db.prepare('SELECT * FROM projects ORDER BY sort_order ASC, id ASC').all();
  const experience = db.prepare('SELECT * FROM experience ORDER BY sort_order ASC, id ASC').all();
  const messages = db.prepare('SELECT * FROM messages ORDER BY created_at DESC LIMIT 50').all();
  res.render('admin/dashboard', {
    profile,
    projects,
    experience,
    messages,
    query: req.query,
  });
});

app.post('/admin/profile', requireAdmin, (req, res) => {
  const allowed = ['name', 'title', 'tagline', 'location', 'email', 'github', 'twitter', 'about', 'accent'];
  const upd = db.prepare('INSERT OR REPLACE INTO profile (key, value) VALUES (?, ?)');
  for (const k of allowed) {
    if (req.body[k] !== undefined) upd.run(k, String(req.body[k]));
  }
  // Skills: accept either JSON array OR comma-separated list, normalize to JSON
  if (req.body.skills !== undefined) {
    const raw = String(req.body.skills).trim();
    let arr;
    if (raw.startsWith('[')) {
      try { arr = JSON.parse(raw); } catch { arr = raw.split(',').map(s => s.trim()).filter(Boolean); }
    } else {
      arr = raw.split(',').map(s => s.trim()).filter(Boolean);
    }
    upd.run('skills', JSON.stringify(arr));
  }
  res.redirect('/admin?ok=profile');
});

app.post('/admin/projects', requireAdmin, (req, res) => {
  const { id, title, description, tags, link, sort_order } = req.body;
  if (id) {
    db.prepare('UPDATE projects SET title=?, description=?, tags=?, link=?, sort_order=? WHERE id=?').run(
      title, description, tags, link || '', parseInt(sort_order) || 0, parseInt(id)
    );
  } else {
    db.prepare('INSERT INTO projects (title, description, tags, link, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      title, description, tags, link || '', parseInt(sort_order) || 0, Date.now()
    );
  }
  res.redirect('/admin?ok=project');
});

app.post('/admin/projects/delete', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM projects WHERE id = ?').run(parseInt(req.body.id));
  res.redirect('/admin?ok=delete');
});

app.post('/admin/experience', requireAdmin, (req, res) => {
  const { id, role, company, period, description, sort_order } = req.body;
  if (id) {
    db.prepare('UPDATE experience SET role=?, company=?, period=?, description=?, sort_order=? WHERE id=?').run(
      role, company, period, description, parseInt(sort_order) || 0, parseInt(id)
    );
  } else {
    db.prepare('INSERT INTO experience (role, company, period, description, sort_order) VALUES (?, ?, ?, ?, ?)').run(
      role, company, period, description, parseInt(sort_order) || 0
    );
  }
  res.redirect('/admin?ok=exp');
});

app.post('/admin/experience/delete', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM experience WHERE id = ?').run(parseInt(req.body.id));
  res.redirect('/admin?ok=delete');
});

app.post('/admin/messages/:id/read', requireAdmin, (req, res) => {
  db.prepare('UPDATE messages SET read = 1 WHERE id = ?').run(parseInt(req.params.id));
  res.redirect('/admin');
});

app.post('/admin/messages/:id/delete', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM messages WHERE id = ?').run(parseInt(req.params.id));
  res.redirect('/admin');
});

app.post('/admin/password', requireAdmin, (req, res) => {
  const { current, next } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
  if (!user || !bcrypt.compareSync(current, user.password_hash)) {
    return res.redirect('/admin?err=pw');
  }
  const hash = bcrypt.hashSync(next, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, user.id);
  res.redirect('/admin?ok=pw');
});

app.listen(PORT, () => {
  console.log(`\n  🟢 Portfolio running → http://localhost:${PORT}`);
  console.log(`     Admin → http://localhost:${PORT}/admin/login  (bosku / bosku123)\n`);
});
