/** Calorie plan parity with the sign-up calculator, streaks, Pro meal ideas. Requires PostgreSQL. */
const { describe, test, before, after, afterEach } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const app = require('../index');
const prisma = require('../utils/prisma');
const vision = require('../services/vision');
const { computeDailyCalorieTarget } = require('../utils/calories');
const { streakFromDates } = require('../utils/dailyStats');
const { signAccessToken } = require('../utils/jwt');

test('the sign-up calculator shows the target the backend will store', async () => {
  const { dailyTarget } = await import('../../../frontend/src/services/plan.js');
  for (const gender of ['male', 'female', 'other'])
    for (const goal of ['lose', 'maintain', 'gain'])
      for (const activityLevel of ['sedentary', 'light', 'moderate', 'active', 'very_active'])
        for (const [age, heightCm, weightKg] of [[18, 185, 95], [35, 170, 70], [75, 150, 42]]) {
          const p = { gender, goal, activityLevel, age, heightCm, weightKg };
          assert.strictEqual(dailyTarget(p), computeDailyCalorieTarget(p), JSON.stringify(p));
        }
});

test('a weight-loss target never goes below the safe floor or above maintenance', () => {
  const p = { gender: 'female', age: 60, heightCm: 155, weightKg: 52, activityLevel: 'sedentary' };
  assert.strictEqual(computeDailyCalorieTarget({ ...p, goal: 'lose' }), 1200);
  const tiny = { ...p, age: 80, heightCm: 145, weightKg: 38 };
  assert.strictEqual(computeDailyCalorieTarget({ ...tiny, goal: 'lose' }), computeDailyCalorieTarget({ ...tiny, goal: 'maintain' }));
});

test('streak counts back from today, or from yesterday when nothing is logged yet', () => {
  const now = new Date('2026-12-23T10:00:00Z');
  assert.deepStrictEqual(streakFromDates(['2026-12-23', '2026-12-22', '2026-12-20'], now), { days: 2, loggedToday: true });
  assert.deepStrictEqual(streakFromDates(['2026-12-22', '2026-12-21'], now), { days: 2, loggedToday: false });
  assert.deepStrictEqual(streakFromDates(['2026-12-20'], now), { days: 0, loggedToday: false });
});

test('meal ideas are cleaned: valid, within budget, at most 3', () => {
  const idea = (name, calories) => ({ name, calories, protein_g: 10, carbs_g: 'x', fat_g: 5 });
  const out = vision.normalizeMealIdeas({ ideas: [idea('A', 300), idea('Big', 900), idea('', 100), idea('B', 200), idea('C', 250), idea('D', 100)] }, 400);
  assert.deepStrictEqual(out.map((i) => i.name), ['A', 'B', 'C']);
  assert.strictEqual(out[0].carbsG, 0);
});

describe('POST /reports/meal-ideas', () => {
  let server, base, user;
  const realSuggest = vision.suggestMeals;
  let calls = 0;
  const ask = async () => {
    const r = await fetch(`${base}/api/reports/meal-ideas`, { method: 'POST', headers: { Authorization: `Bearer ${signAccessToken(user.id)}` } });
    return { status: r.status, data: await r.json() };
  };
  const used = async () => (await prisma.aiUsage.findFirst({ where: { userId: user.id } }))?.analyses || 0;
  before(async () => {
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
    user = await prisma.user.create({ data: { email: `ideas_${crypto.randomUUID().slice(0, 8)}@example.com`, name: 'Ideas', dailyCalorieTarget: 2000 } });
    vision.suggestMeals = async () => { calls++; return [{ name: 'Omelette', calories: 300, proteinG: 20, carbsG: 2, fatG: 20 }]; };
  });
  afterEach(() => { delete process.env.AI_PAYWALL_ENABLED; });
  after(async () => {
    vision.suggestMeals = realSuggest;
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
    server.close();
  });

  test('free users get the paywall and no AI call is made', async () => {
    process.env.AI_PAYWALL_ENABLED = 'true';
    const { status, data } = await ask();
    assert.strictEqual(status, 429);
    assert.strictEqual(data.kind, 'mealIdeas');
    assert.strictEqual(data.limit_reached, true);
    assert.strictEqual(calls, 0);
  });
  test('Pro users get ideas, charged to the shared analyses cap', async () => {
    const { status, data } = await ask();
    assert.strictEqual(status, 200);
    assert.strictEqual(data.remaining, 2000);
    assert.strictEqual(data.ideas.length, 1);
    assert.strictEqual(await used(), 1);
  });
  test('a failed AI call is not charged', async () => {
    const ok = vision.suggestMeals;
    vision.suggestMeals = async () => { throw new Error('boom'); };
    assert.strictEqual((await ask()).status, 502);
    assert.strictEqual(await used(), 1);
    vision.suggestMeals = ok;
  });
  test('no AI call when the day is already full', async () => {
    await prisma.dailyStat.create({ data: { userId: user.id, date: new Date().toISOString().slice(0, 10), calories: 1950, mealCount: 3 } });
    const before = calls;
    assert.deepStrictEqual((await ask()).data, { ideas: [], remaining: 50 });
    assert.strictEqual(calls, before);
  });
});
