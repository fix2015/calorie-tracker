const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert');
const { notifyAdmin, notifyError, revenueCatMessage, maskEmail, resetTelegramDedupe } = require('../services/telegram');

const realFetch = global.fetch;
beforeEach(() => {
  resetTelegramDedupe();
  process.env.ALERT_TELEGRAM_BOT_TOKEN = '123:abc';
  process.env.ALERT_TELEGRAM_CHAT_ID = '42';
});
afterEach(() => {
  global.fetch = realFetch;
  delete process.env.ALERT_TELEGRAM_BOT_TOKEN;
  delete process.env.ALERT_TELEGRAM_CHAT_ID;
});

test('is off without a token and chat id', async () => {
  delete process.env.ALERT_TELEGRAM_CHAT_ID;
  global.fetch = mock.fn();
  assert.strictEqual(await notifyAdmin('hi'), false);
  assert.strictEqual(global.fetch.mock.callCount(), 0);
});

test('sends with the app name and dedupes by key for 10 minutes', async () => {
  global.fetch = mock.fn(async () => new Response('{}'));
  assert.strictEqual(await notifyAdmin('🎉 New sign-up', { key: 'k', now: 0 }), true);
  await notifyAdmin('again', { key: 'k', now: 60_000 });
  await notifyAdmin('later', { key: 'k', now: 11 * 60_000 });
  assert.strictEqual(global.fetch.mock.callCount(), 2);
  const [url, init] = global.fetch.mock.calls[0].arguments;
  assert.strictEqual(url, 'https://api.telegram.org/bot123:abc/sendMessage');
  assert.deepStrictEqual(JSON.parse(init.body).text, '[Calorize] 🎉 New sign-up');
});

test('never throws when Telegram is down', async () => {
  global.fetch = mock.fn(async () => { throw new Error('network'); });
  assert.strictEqual(await notifyError('POST /api/x', new TypeError('boom')), false);
});

test('RevenueCat events become one readable line', () => {
  assert.strictEqual(
    revenueCatMessage({ type: 'INITIAL_PURCHASE', product_id: 'calorize.pro.monthly', price_in_purchased_currency: 4.99, currency: 'GBP', store: 'APP_STORE', environment: 'PRODUCTION' }, 'a@b.c'),
    '💷 New Pro subscription: calorize.pro.monthly 4.99 GBP · APP_STORE · a***@b.c',
  );
  assert.match(revenueCatMessage({ type: 'INITIAL_PURCHASE', product_id: 'p', period_type: 'TRIAL', environment: 'SANDBOX' }), /\(trial\).*SANDBOX/);
  assert.strictEqual(revenueCatMessage({ type: 'TEST' }), null);
});

test('maskEmail keeps the first letter and the domain only', () => {
  assert.strictEqual(maskEmail('john.doe@gmail.com'), 'j***@gmail.com');
  assert.strictEqual(maskEmail('abc123@privaterelay.appleid.com'), '***@privaterelay.appleid.com');
  assert.strictEqual(maskEmail(null), '');
  assert.strictEqual(maskEmail('not-an-email'), '');
});
