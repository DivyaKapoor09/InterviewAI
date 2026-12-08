import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { Role, Question, User } from './models.js';

const dir = path.join(import.meta.dirname, 'data');
const LEVEL = { e: 'easy', m: 'medium', h: 'hard' };

export function loadBank() {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).map((file) => {
    const slug = file.replace('.txt', '');
    const [head, ...lines] = fs.readFileSync(path.join(dir, file), 'utf8').trim().split(/\r?\n/);
    const [name, icon, about] = head.replace('# ', '').split('|');
    const questions = lines.filter(Boolean).map((line) => {
      const [level, text, answer, keys] = line.split('|');
      return { role: slug, difficulty: LEVEL[level], text, answer, keywords: keys.split(',') };
    });
    return { role: { slug, name, icon, about }, questions };
  });
}

export async function seed() {
  // Only fills a role that is not there yet, so admin edits survive restarts.
  for (const { role, questions } of loadBank()) {
    if (await Role.exists({ slug: role.slug })) continue;
    await Question.deleteMany({ role: role.slug });
    await Question.insertMany(questions);
    await Role.create(role);
  }
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD && !(await User.exists({ email: ADMIN_EMAIL.toLowerCase() }))) {
    await User.create({ name: 'Admin', email: ADMIN_EMAIL, role: 'admin', password: await bcrypt.hash(ADMIN_PASSWORD, 10) });
    console.log(`Admin account created: ${ADMIN_EMAIL}`);
  }
}
