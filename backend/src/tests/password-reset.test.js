/** Forgot password, session length and private-by-default sign-up. Requires PostgreSQL; Resend is stubbed. */
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
process.env.RESEND_API_KEY = 're_test';
process.env.EMAIL_FROM = 'Calorize <hi@example.com>';
process.env.APP_URL = 'https://site.test/';
const app = require('../index');
const prisma = require('../utils/prisma');

const realFetch = globalThis.fetch;
const sent = [];
let server, base, user, session;
const email = `reset_${crypto.randomUUID().slice(0, 8)}@example.com`;

async function call(method, path, { body, token, lang } = {}) {
  const res = await realFetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...(lang && { 'X-Language': lang }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}
const forgot = (e, lang) => call('POST', '/auth/forgot-password', { body: { email: e }, lang });
const reset = (token, password) => call('POST', '/auth/reset-password', { body: { token, password } });
// The email goes out after the response
async function waitForMail(count) {
  for (let i = 0; i < 100 && sent.length < count; i++) await new Promise((r) => setTimeout(r, 20));
  assert.strictEqual(sent.length, count);
  return sent[count - 1];
}
const quiet = () => new Promise((r) => setTimeout(r, 250));
const tokenIn = (mail) => mail.text.match(/https:\/\/site\.test\/reset-password#(\S+)/)[1];
const allowResend = () => prisma.passwordResetToken.updateMany({ where: { userId: user.id }, data: { createdAt: new Date(Date.now() - 120000) } });

before(async () => {
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith('https://api.resend.com/')) {
      sent.push(JSON.parse(opts.body));
      return new Response('{}', { status: 200 });
    }
    return realFetch(url, opts);
  };
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  const reg = await call('POST', '/auth/register', { body: { email, password: 'OldPass123!', name: 'Reset Me', acceptedTerms: true } });
  assert.strictEqual(reg.status, 201);
  session = reg.data;
  user = await prisma.user.findUnique({ where: { email } });
});
after(async () => {
  globalThis.fetch = realFetch;
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
  server.close();
});

describe('sign-up defaults', () => {
  test('a new profile is private: the owner sees it, nobody else does', async () => {
    assert.strictEqual(user.isPublic, false);
    const own = await call('GET', `/public/u/${user.username}`, { token: session.accessToken });
    assert.strictEqual(own.status, 200);
    assert.strictEqual(own.data.isPublic, false);
    for (const path of ['', '/meals', '/followers', '/following']) {
      assert.strictEqual((await call('GET', `/public/u/${user.username}${path}`)).status, 404, path);
    }
    assert.strictEqual((await call('GET', `/public/u/${user.username}/meals`, { token: session.accessToken })).status, 200);
  });
  test('a session lasts 90 days and each refresh extends it', async () => {
    const days = async () => (await prisma.refreshToken.findFirst({ where: { userId: user.id }, orderBy: { expiresAt: 'desc' } })).expiresAt - Date.now();
    assert.ok(Math.abs(await days() / 86400000 - 90) < 0.01);
    const { exp } = JSON.parse(Buffer.from(session.refreshToken.split('.')[1], 'base64url'));
    assert.ok(Math.abs((exp * 1000 - Date.now()) / 86400000 - 90) < 0.01);
    const next = await call('POST', '/auth/refresh', { body: { refreshToken: session.refreshToken } });
    assert.strictEqual(next.status, 200);
    assert.strictEqual((await call('POST', '/auth/refresh', { body: { refreshToken: session.refreshToken } })).status, 401);
    session = next.data;
  });
});

describe('password reset', () => {
  test('unknown emails get the same answer and no email', async () => {
    const known = await forgot(email.toUpperCase(), 'uk');
    const mail = await waitForMail(1);
    const unknown = await forgot(`nobody_${email}`);
    await quiet();
    assert.deepStrictEqual(unknown, known);
    assert.strictEqual(sent.length, 1);
    assert.deepStrictEqual(mail.to, [email]);
    assert.match(mail.subject, /Скидання/);
  });
  test('asking again within a minute sends nothing', async () => {
    assert.strictEqual((await forgot(email)).status, 200);
    await quiet();
    assert.strictEqual(sent.length, 1);
  });
  test('only a hash of the token is stored', async () => {
    const row = await prisma.passwordResetToken.findFirst({ where: { userId: user.id } });
    assert.notStrictEqual(row.tokenHash, tokenIn(sent[0]));
  });
  test('expired and made-up tokens are refused', async () => {
    await allowResend();
    await forgot(email);
    const token = tokenIn(await waitForMail(2));
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await prisma.passwordResetToken.update({ where: { tokenHash }, data: { expiresAt: new Date(Date.now() - 1000) } });
    for (const t of [token, 'made-up']) {
      const res = await reset(t, 'NewPass123!');
      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.code, 'RESET_INVALID');
    }
  });
  test('a valid link works once, signs in here and signs out other devices', async () => {
    const token = tokenIn(sent[0]);
    const results = await Promise.all([reset(token, 'NewPass123!'), reset(token, 'NewPass123!')]);
    assert.deepStrictEqual(results.map((r) => r.status).sort(), [200, 400]);
    const ok = results.find((r) => r.status === 200).data;
    assert.strictEqual((await call('GET', '/auth/me', { token: ok.accessToken })).data.email, email);
    assert.strictEqual((await call('POST', '/auth/refresh', { body: { refreshToken: session.refreshToken } })).status, 401);
    assert.strictEqual((await call('POST', '/auth/login', { body: { email, password: 'OldPass123!' } })).status, 401);
    assert.strictEqual((await call('POST', '/auth/login', { body: { email, password: 'NewPass123!' } })).status, 200);
    assert.strictEqual(await prisma.passwordResetToken.count({ where: { userId: user.id } }), 0);
  });
  test('without an email key it says so', async () => {
    delete process.env.RESEND_API_KEY;
    const res = await forgot(email);
    assert.strictEqual(res.status, 503);
    assert.strictEqual(res.data.code, 'EMAIL_OFF');
    process.env.RESEND_API_KEY = 're_test';
  });
});
