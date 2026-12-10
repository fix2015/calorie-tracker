/**
 * Owner alerts in Telegram (sign-ups, subscriptions, content reports, errors). Off unless both
 * ALERT_TELEGRAM_BOT_TOKEN and ALERT_TELEGRAM_CHAT_ID are set. Never throws; a send waits at most 5 s.
 * `key`: the same key is sent at most once per 10 minutes, so a broken endpoint can't flood the phone.
 */
const APP = '[Calorize]';
const QUIET_MS = 10 * 60 * 1000;
const lastSent = new Map();

async function notifyAdmin(text, opts = {}) {
  try {
    const token = process.env.ALERT_TELEGRAM_BOT_TOKEN;
    const chatId = process.env.ALERT_TELEGRAM_CHAT_ID;
    if (!token || !chatId) return false;
    const now = opts.now ?? Date.now();
    if (opts.key) {
      const last = lastSent.get(opts.key);
      if (last !== undefined && now - last < QUIET_MS) return false;
      lastSent.set(opts.key, now);
    }
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: `${APP} ${text}`.slice(0, 3500), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error('[telegram]', res.status, await res.text().catch(() => ''));
    return res.ok;
  } catch (err) {
    console.error('[telegram]', err && err.message);
    return false;
  }
}

/** j***@gmail.com: enough to recognise a sign-up, not enough to identify the person from the chat. */
function maskEmail(email) {
  if (typeof email !== 'string' || !email.includes('@')) return '';
  const at = email.lastIndexOf('@');
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (/privaterelay\.appleid\.com$/i.test(domain)) return `***@${domain}`;
  return `${local.slice(0, 1)}***@${domain}`;
}

/** An error alert: the same place + error type is sent once per 10 minutes. */
function notifyError(where, err) {
  const e = err instanceof Error ? err : new Error(String(err));
  return notifyAdmin(`🔥 ${where}: ${e.name}: ${e.message}`, { key: `${where}:${e.name}` });
}

const RC_EVENTS = {
  INITIAL_PURCHASE: '💷 New Pro subscription',
  NON_RENEWING_PURCHASE: '💷 Pro purchase',
  RENEWAL: '🔁 Pro renewed',
  PRODUCT_CHANGE: '🔀 Pro plan changed',
  CANCELLATION: '😿 Pro cancelled (auto-renew off)',
  UNCANCELLATION: '🙂 Pro re-enabled',
  EXPIRATION: '⌛ Pro expired',
  BILLING_ISSUE: '⚠️ Pro billing issue',
};

/** One line for a RevenueCat webhook event, or null for events not worth a message. */
function revenueCatMessage(event, email) {
  const title = RC_EVENTS[event && event.type];
  if (!title) return null;
  const price = typeof event.price_in_purchased_currency === 'number' && event.price_in_purchased_currency > 0
    ? ` ${event.price_in_purchased_currency.toFixed(2)} ${event.currency || ''}`.trimEnd()
    : '';
  const trial = event.period_type === 'TRIAL' ? ' (trial)' : '';
  const sandbox = event.environment === 'SANDBOX' ? ' · SANDBOX' : '';
  const store = event.store ? ` · ${event.store}` : '';
  return `${title}: ${event.product_id || ''}${price}${trial}${store}${sandbox}${email ? ` · ${maskEmail(email)}` : ''}`;
}

function resetTelegramDedupe() {
  lastSent.clear();
}

module.exports = { notifyAdmin, notifyError, revenueCatMessage, maskEmail, resetTelegramDedupe };
