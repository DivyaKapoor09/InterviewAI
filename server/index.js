import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Role, Question, Attempt } from './models.js';
import { seed } from './seed.js';
import { scoreAnswer } from './scoring.js';

const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '50kb' }));

const fail = (res, status, error) => res.status(status).json({ error });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });
const session = (u) => ({ token: jwt.sign({ id: u._id }, SECRET, { expiresIn: '7d' }), user: publicUser(u) });
const isId = (v) => mongoose.isValidObjectId(v);

async function auth(req, res, next) {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET);
    req.user = await User.findById(id);
    if (!req.user) throw new Error();
    next();
  } catch {
    fail(res, 401, 'Please sign in again.');
  }
}
const admin = (req, res, next) => (req.user.role === 'admin' ? next() : fail(res, 403, 'Admins only.'));

// ---------- accounts ----------
app.post('/api/auth/register', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || name.length > 60) return fail(res, 400, 'Enter your name (up to 60 characters).');
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail(res, 400, 'Enter a valid email address.');
  if (password.length < 6) return fail(res, 400, 'Password needs at least 6 characters.');
  if (await User.exists({ email })) return fail(res, 409, 'This email already has an account. Sign in instead.');
  res.json(session(await User.create({ name, email, password: await bcrypt.hash(password, 10) })));
});

app.post('/api/auth/login', async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email || '').trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.password))) {
    return fail(res, 401, 'Email or password is incorrect.');
  }
  res.json(session(user));
});
app.get('/api/auth/me', auth, (req, res) => res.json(publicUser(req.user)));

// ---------- practice and interview ----------
app.get('/api/roles', async (req, res) => {
  const counts = await Question.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]);
  const map = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  const roles = await Role.find().sort({ name: 1 }).lean();
  res.json(roles.map((r) => ({ slug: r.slug, name: r.name, icon: r.icon, about: r.about, questions: map[r.slug] || 0 })));
});

// What the candidate may see. Model answer and keywords stay hidden until answered.
const view = (a) => ({
  id: a._id, role: a.role, roleName: a.roleName, mode: a.mode, score: a.score, finished: a.finished, createdAt: a.createdAt,
  items: a.items.map((i) => (i.score == null && !a.finished
    ? { id: i._id, text: i.text, difficulty: i.difficulty }
    : { id: i._id, text: i.text, difficulty: i.difficulty, answer: i.answer || '', score: i.score ?? 0,
        coverage: i.coverage, detail: i.detail, clarity: i.clarity, matched: i.matched, missed: i.missed,
        feedback: i.score == null ? ['Not answered.'] : i.feedback, modelAnswer: i.modelAnswer })),
});

app.post('/api/attempts', auth, async (req, res) => {
  const role = await Role.findOne({ slug: String(req.body.role) });
  if (!role) return fail(res, 404, 'Choose a role.');
  const mode = req.body.mode === 'interview' ? 'interview' : 'practice';
  const count = Math.min(30, Math.max(1, Number.parseInt(req.body.count, 10) || 5));
  const filter = { role: role.slug };
  if (['easy', 'medium', 'hard'].includes(req.body.difficulty)) filter.difficulty = req.body.difficulty;

  // A role has a small bank, so shuffle in code (Fisher-Yates).
  const pool = await Question.find(filter).lean();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, count);
  if (mode === 'interview') {
    // A real interview warms up first and gets harder.
    const order = { easy: 0, medium: 1, hard: 2 };
    picked.sort((a, b) => order[a.difficulty] - order[b.difficulty]);
  }
  if (!picked.length) return fail(res, 404, 'No questions for this choice yet.');
  const attempt = await Attempt.create({
    user: req.user._id, role: role.slug, roleName: role.name, mode,
    items: picked.map((q) => ({ text: q.text, difficulty: q.difficulty, modelAnswer: q.answer, keywords: q.keywords })),
  });
  res.json(view(attempt));
});

const own = async (req) => (isId(req.params.id) ? Attempt.findOne({ _id: req.params.id, user: req.user._id }) : null);
const average = (items) => Math.round(items.reduce((s, i) => s + (i.score || 0), 0) / items.length);

app.post('/api/attempts/:id/answer', auth, async (req, res) => {
  const attempt = await own(req);
  if (!attempt) return fail(res, 404, 'Session not found.');
  if (attempt.finished) return fail(res, 409, 'This session is already finished.');
  const item = attempt.items.id(req.body.itemId);
  if (!item) return fail(res, 404, 'Question not found.');
  // Practice answers lock once scored (the model answer is shown). Interviews allow one follow-up.
  if (attempt.mode === 'practice' && item.score != null) return fail(res, 409, 'You already answered this question.');
  const answer = String(req.body.answer || '').slice(0, 4000);
  const category = attempt.role === 'hr' ? 'hr' : 'tech';
  Object.assign(item, { answer }, scoreAnswer(answer, item.keywords, category));
  attempt.score = average(attempt.items);
  await attempt.save();
  res.json(view(attempt).items.find((i) => String(i.id) === String(item._id)));
});

app.post('/api/attempts/:id/finish', auth, async (req, res) => {
  const attempt = await own(req);
  if (!attempt) return fail(res, 404, 'Session not found.');
  attempt.finished = true;
  attempt.score = average(attempt.items);
  await attempt.save();
  res.json(view(attempt));
});

app.get('/api/attempts/:id', auth, async (req, res) => {
  const attempt = await own(req);
  return attempt ? res.json(view(attempt)) : fail(res, 404, 'Session not found.');
});

// ---------- progress and leaderboard ----------
app.get('/api/progress', auth, async (req, res) => {
  const list = await Attempt.find({ user: req.user._id, finished: true }).sort({ createdAt: 1 }).lean();
  const byRole = {};
  const byLevel = {};
  const gaps = {};
  const add = (map, key, score) => { (map[key] ||= { total: 0, n: 0 }); map[key].total += score; map[key].n += 1; };
  for (const a of list) {
    add(byRole, a.roleName, a.score);
    for (const i of a.items) {
      add(byLevel, i.difficulty, i.score || 0);
      for (const k of i.missed || []) gaps[k] = (gaps[k] || 0) + 1;
    }
  }
  const avg = (map) => Object.entries(map).map(([name, v]) => ({ name, score: Math.round(v.total / v.n), count: v.n }));

  // Streak: consecutive days with a finished session, ending today or yesterday.
  const day = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const days = new Set(list.map((a) => day(a.createdAt)));
  let cursor = Date.now();
  if (!days.has(day(cursor))) cursor -= 864e5;
  let streak = 0;
  while (days.has(day(cursor))) { streak += 1; cursor -= 864e5; }

  res.json({
    sessions: list.length,
    answered: list.reduce((s, a) => s + a.items.filter((i) => i.answer).length, 0),
    average: list.length ? Math.round(list.reduce((s, a) => s + a.score, 0) / list.length) : 0,
    best: list.reduce((m, a) => Math.max(m, a.score), 0),
    streak,
    byRole: avg(byRole).sort((a, b) => b.score - a.score),
    byLevel: avg(byLevel),
    gaps: Object.entries(gaps).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([word, n]) => ({ word, n })),
    history: list.map((a) => ({ id: a._id, roleName: a.roleName, mode: a.mode, score: a.score, date: a.createdAt, questions: a.items.length })),
  });
});

app.get('/api/leaderboard', auth, async (req, res) => {
  const totals = await Attempt.aggregate([
    { $match: { finished: true } },
    { $group: { _id: '$user', total: { $sum: '$score' }, sessions: { $sum: 1 } } },
  ]);
  const rows = totals.map((r) => ({ ...r, average: r.total / r.sessions }))
    .sort((a, b) => b.average - a.average || b.sessions - a.sessions)
    .slice(0, 20);
  const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }).lean();
  const names = Object.fromEntries(users.map((u) => [String(u._id), u.name]));
  res.json(rows.filter((r) => names[String(r._id)]).map((r) => ({
    name: names[String(r._id)], average: Math.round(r.average), sessions: r.sessions, you: String(r._id) === String(req.user._id),
  })));
});

// ---------- admin ----------
const adminApi = express.Router();
app.use('/api/admin', auth, admin, adminApi);

adminApi.get('/stats', async (req, res) => {
  const [users, questions, sessions, recent, people] = await Promise.all([
    User.countDocuments(),
    Question.countDocuments(),
    Attempt.countDocuments({ finished: true }),
    Attempt.find({ finished: true }).sort({ createdAt: -1 }).limit(15).populate('user', 'name').lean(),
    User.find().sort({ createdAt: -1 }).limit(200).lean(),
  ]);
  res.json({
    users, questions, sessions,
    recent: recent.map((a) => ({ id: a._id, user: a.user?.name || 'Deleted user', roleName: a.roleName, mode: a.mode, score: a.score, date: a.createdAt })),
    people: people.map((u) => ({ ...publicUser(u), joined: u.createdAt })),
  });
});

adminApi.get('/questions', async (req, res) => res.json(await Question.find({ role: String(req.query.role) }).lean()));

function readQuestion(body) {
  const keywords = String(body.keywords || '').split(',').map((k) => k.trim()).filter(Boolean);
  const q = {
    role: String(body.role || ''), difficulty: String(body.difficulty || ''),
    text: String(body.text || '').trim(), answer: String(body.answer || '').trim(), keywords,
  };
  const ok = q.role && q.text && q.answer && keywords.length && ['easy', 'medium', 'hard'].includes(q.difficulty);
  return ok ? q : null;
}

adminApi.post('/questions', async (req, res) => {
  const q = readQuestion(req.body);
  if (!q || !(await Role.exists({ slug: q.role }))) return fail(res, 400, 'Fill in the question, model answer and keywords.');
  res.json(await Question.create(q));
});
adminApi.put('/questions/:id', async (req, res) => {
  const q = readQuestion(req.body);
  if (!q || !isId(req.params.id)) return fail(res, 400, 'Fill in the question, model answer and keywords.');
  const saved = await Question.findByIdAndUpdate(req.params.id, q, { returnDocument: 'after' });
  return saved ? res.json(saved) : fail(res, 404, 'Question not found.');
});
adminApi.delete('/questions/:id', async (req, res) => {
  if (isId(req.params.id)) await Question.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});
adminApi.post('/roles', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!slug) return fail(res, 400, 'Enter a role name.');
  if (await Role.exists({ slug })) return fail(res, 409, 'That role already exists.');
  res.json(await Role.create({ slug, name, icon: '🎯', about: String(req.body.about || '').trim() }));
});
adminApi.delete('/users/:id', async (req, res) => {
  if (!isId(req.params.id)) return fail(res, 404, 'User not found.');
  if (String(req.user._id) === req.params.id) return fail(res, 400, 'You cannot delete your own account.');
  await Attempt.deleteMany({ user: req.params.id });
  await User.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

// ---------- built React app ----------
app.use('/api', (req, res) => fail(res, 404, 'Not found.'));
const dist = path.join(import.meta.dirname, '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use((err, req, res, next) => { console.error(err); fail(res, err.status || 500, 'Something went wrong on the server.'); });

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mockmate';
const port = process.env.PORT || 5000;
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
} catch (e) {
  console.error(`\nCould not connect to MongoDB: ${e.message}\nStart MongoDB, or set MONGO_URI in server/.env (see README).\n`);
  process.exit(1);
}
await seed();
app.listen(port, () => console.log(`MockMate running at http://localhost:${port}`));
