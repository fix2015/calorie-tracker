/**
 * Who may read, change or delete what: chats, stories, followers-only meals. Requires PostgreSQL.
 * The microservices are replaced by stubs on the `ms` module.
 */
process.env.ADMIN_PASS ||= 'test:admin:pass'; // contains ':' on purpose
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const app = require('../index');
const prisma = require('../utils/prisma');
const ms = require('../services/microservices');
const { signAccessToken } = require('../utils/jwt');

let server, base, alice, bob, eve;
const original = {};
const stub = (fns) => { for (const [k, fn] of Object.entries(fns)) { original[k] ??= ms[k]; ms[k] = fn; } };

async function call(method, path, user, body) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user && { Authorization: `Bearer ${signAccessToken(user.id)}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null), headers: res.headers };
}
const makeUser = (name, extra = {}) => prisma.user.create({
  data: { email: `${name}_${crypto.randomUUID().slice(0, 8)}@example.com`, name, username: `${name}_${crypto.randomUUID().slice(0, 6)}`, isPublic: true, ...extra },
});

before(async () => {
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  [alice, bob, eve] = await Promise.all([makeUser('alice'), makeUser('bob', { followersOnly: true }), makeUser('eve')]);
});
after(async () => {
  Object.assign(ms, original);
  await prisma.user.deleteMany({ where: { id: { in: [alice, bob, eve].map((u) => u.id) } } });
  await prisma.$disconnect();
  server.close();
});

describe('messages', () => {
  let sent, blocked;
  before(() => {
    blocked = false; sent = 0;
    stub({
      getUserConversations: async (id) => ({
        conversations: id === alice.id ? [{ id: 'c1', otherUserId: bob.id }] : id === bob.id ? [{ id: 'c1', otherUserId: alice.id }] : [],
      }),
      getMessages: async () => ({ messages: [{ id: 'm1', senderId: alice.id, text: 'secret' }], nextCursor: null }),
      sendMessage: async (id, senderId, text) => { sent++; return { id: 'm2', senderId, text }; },
      markConversationRead: async () => ({}),
      checkBlocked: async () => ({ blocked }),
      sendNotification: async () => null,
    });
  });
  test('participants can read and write', async () => {
    assert.strictEqual((await call('GET', '/messages/c1', alice)).data.messages.length, 1);
    assert.strictEqual((await call('POST', '/messages/c1', bob, { text: 'hi' })).status, 201);
  });
  test('an outsider can neither read, write nor mark as read', async () => {
    const before = sent;
    assert.strictEqual((await call('GET', '/messages/c1', eve)).status, 404);
    assert.strictEqual((await call('POST', '/messages/c1', eve, { text: 'hi' })).status, 404);
    assert.strictEqual((await call('PATCH', '/messages/c1/read', eve)).status, 404);
    assert.strictEqual(sent, before);
  });
  test('a blocked person cannot send', async () => {
    blocked = true;
    assert.strictEqual((await call('POST', '/messages/c1', bob, { text: 'hi' })).status, 403);
    blocked = false;
  });
});

describe('stories', () => {
  test('only the author can delete a story or see its viewers', async () => {
    let deleted = 0;
    stub({
      getUserStories: async (id) => ({ stories: id === alice.id ? [{ id: 's1' }] : [] }),
      deleteStory: async () => { deleted++; return { deleted: true }; },
      getStoryViewers: async () => ({ viewers: [] }),
    });
    assert.strictEqual((await call('DELETE', '/stories/s1', eve)).status, 404);
    assert.strictEqual((await call('GET', '/stories/s1/viewers', eve)).status, 404);
    assert.strictEqual(deleted, 0);
    assert.strictEqual((await call('DELETE', '/stories/s1', alice)).status, 200);
    assert.strictEqual(deleted, 1);
  });
});

describe('followers-only and private meals', () => {
  let meal, privateMeal;
  before(async () => {
    const data = { userId: bob.id, name: 'Soup', calories: 300, proteinG: 1, carbsG: 1, fatG: 1, consumedAt: new Date() };
    meal = await prisma.meal.create({ data });
    privateMeal = await prisma.meal.create({ data: { ...data, userId: alice.id, isPublic: false } });
    stub({ getUserFollowStats: async (id, viewer) => ({ isFollowing: viewer === alice.id }) });
  });
  test('followers-only meals: follower yes, stranger and visitor no', async () => {
    assert.strictEqual((await call('GET', `/public/meals/${meal.id}`, alice)).status, 200);
    assert.strictEqual((await call('GET', `/public/meals/${meal.id}`, eve)).status, 404);
    assert.strictEqual((await call('GET', `/public/meals/${meal.id}`)).status, 404);
    assert.strictEqual((await call('POST', `/public/meals/${meal.id}/like`, eve)).status, 404);
    const trending = await call('GET', '/public/trending?limit=48');
    assert.ok(!trending.data.meals.some((m) => m.id === meal.id));
  });
  test('a private meal cannot be liked, commented on or have its comments read by others', async () => {
    for (const [m, p, b] of [['POST', 'like'], ['POST', 'save'], ['POST', 'comments', { text: 'x' }], ['GET', 'comments']]) {
      assert.strictEqual((await call(m, `/public/meals/${privateMeal.id}/${p}`, eve, b)).status, 404, p);
    }
  });
});

describe('errors, admin and sign-in', () => {
  test('a wrong upload type is a 400', async () => {
    const form = new FormData();
    form.append('avatar', new Blob(['<script>'], { type: 'text/html' }), 'x.html');
    const res = await fetch(`${base}/api/users/avatar`, { method: 'POST', body: form, headers: { Authorization: `Bearer ${signAccessToken(alice.id)}` } });
    assert.strictEqual(res.status, 400);
  });
  test('bad dates are a 400 and responses carry nosniff', async () => {
    const r = await call('GET', '/reports/daily?date=nope', alice);
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.headers.get('x-content-type-options'), 'nosniff');
  });
  test('an admin password containing ":" works, a wrong one does not', async () => {
    const stats = (pass) => fetch(`${base}/api/admin/stats`, { headers: { Authorization: 'Basic ' + Buffer.from(`${process.env.ADMIN_USER || 'admin'}:${pass}`).toString('base64') } });
    assert.strictEqual((await stats(process.env.ADMIN_PASS)).status, 200);
    assert.strictEqual((await stats('nope')).status, 401);
  });
  test('email case does not matter', async () => {
    const email = `Case_${crypto.randomUUID().slice(0, 8)}@Example.com`;
    const reg = await call('POST', '/auth/register', null, { email, password: 'TestPass123!', name: 'Case', acceptedTerms: true });
    assert.strictEqual(reg.status, 201);
    assert.strictEqual((await call('POST', '/auth/login', null, { email: email.toUpperCase(), password: 'TestPass123!' })).status, 200);
    assert.strictEqual((await call('POST', '/auth/register', null, { email: email.toLowerCase(), password: 'TestPass123!', name: 'Case', acceptedTerms: true })).status, 409);
    await prisma.user.delete({ where: { email: email.toLowerCase() } });
  });
  test('funnel events: known ones are counted, unknown ones refused', async () => {
    const where = { day_event: { day: new Date().toISOString().slice(0, 10), event: 'plan_used' } };
    const start = (await prisma.funnelCount.findUnique({ where }))?.count || 0;
    await Promise.all([1, 2, 3].map(() => call('POST', '/public/events', null, { event: 'plan_used' })));
    assert.strictEqual((await prisma.funnelCount.findUnique({ where })).count, start + 3);
    assert.strictEqual((await call('POST', '/public/events', null, { event: 'x' })).status, 400);
  });
});
