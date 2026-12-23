// Counts the steps before sign-up (backend: POST /public/events). Only the step's name is sent.
const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

/** Report a step at most once per tab. Never throws and never blocks the page. */
export function trackStep(event) {
  const key = `funnel:${event}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch { return; }
  fetch(`${API}/public/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {});
}
