/**
 * Deleting a meal or the account also deletes the stored photos (S3 client mocked).
 * Requires a running PostgreSQL instance, like the other route tests.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');

const ENV = { AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test', AWS_S3_BUCKET: 'calorie-bucket', AWS_S3_REGION: 'eu-central-1' };
const savedEnv = Object.fromEntries(Object.keys(ENV).map(k => [k, process.env[k]]));
Object.assign(process.env, ENV);

const app = require('../index');
const prisma = require('../utils/prisma');
const s3 = require('../services/s3');

const BASE = 'https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads';
const email = `del_${crypto.randomUUID().slice(0, 8)}@example.com`;
const deletedKeys = [];
let server;
let baseUrl;
let token;
let userId;

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const res = await fetch(`${baseUrl}/api${path}`, { ...opts, headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  return { status: res.status, data: await res.json().catch(() => null) };
}

before(async () => {
  s3._setS3Client({ send: async (cmd) => { deletedKeys.push(cmd.input.Key); return {}; } });
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  const { status, data } = await api('/auth/register', {
    method: 'POST',
    body: { acceptedTerms: true, email, password: 'TestPass123!', name: 'Delete Me' },
  });
  assert.strictEqual(status, 201);
  token = data.accessToken;
  userId = data.user.id;
});

after(async () => {
  await prisma.user.deleteMany({ where: { email } });
  s3._setS3Client(null);
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  server.close();
});

const meal = (photoUrl) => prisma.meal.create({
  data: { userId, name: 'Toast', calories: 100, proteinG: 1, carbsG: 1, fatG: 1, photoUrl, source: 'manual', consumedAt: new Date() },
});

test('DELETE /meals/:id deletes the meal photo', async () => {
  const m = await meal(`${BASE}/meal-a.jpg`);
  const { status } = await api(`/meals/${m.id}`, { method: 'DELETE', token });
  assert.strictEqual(status, 200);
  assert.deepStrictEqual(deletedKeys, ['uploads/meal-a.jpg']);
});

test('DELETE /users/me deletes the avatar and every meal photo, but not foreign images', async () => {
  deletedKeys.length = 0;
  await meal(`${BASE}/meal-b.jpg`);
  await meal(`${BASE}/meal-c.jpg`);
  await meal('https://images.openfoodfacts.org/images/products/1.jpg');
  await prisma.user.update({ where: { id: userId }, data: { avatarUrl: `${BASE}/avatar.jpg` } });

  const { status } = await api('/users/me', { method: 'DELETE', token });
  assert.strictEqual(status, 200);
  assert.deepStrictEqual(deletedKeys.sort(), ['uploads/avatar.jpg', 'uploads/meal-b.jpg', 'uploads/meal-c.jpg']);
  assert.strictEqual(await prisma.user.findUnique({ where: { id: userId } }), null);
});
