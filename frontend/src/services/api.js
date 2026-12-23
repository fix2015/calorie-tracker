import { withCache, clearOfflineCache } from './offlineCache';

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

let accessToken = localStorage.getItem('accessToken');
let refreshToken = localStorage.getItem('refreshToken');
let onAuthError = null;

export function setAuthErrorHandler(fn) { onAuthError = fn; }

export function setTokens(access, refresh) {
  accessToken = access;
  refreshToken = refresh;
  localStorage.setItem('accessToken', access);
  localStorage.setItem('refreshToken', refresh);
}

export function clearTokens() {
  accessToken = null;
  refreshToken = null;
  clearOfflineCache();
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

// Refresh tokens work once, so requests that expire together must share one refresh. Separate refreshes
// would invalidate each other and sign the user out.
let refreshing = null;

/** Resolves when new tokens are stored; throws { status: 401 } when the session is really over. */
function refreshSession() {
  refreshing ??= (async () => {
    const res = await fetch(`${API}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (res.ok) {
      const data = await res.json();
      setTokens(data.accessToken, data.refreshToken);
      return;
    }
    // Another tab may have refreshed first: use the tokens it stored
    const stored = localStorage.getItem('refreshToken');
    if (stored && stored !== refreshToken) {
      refreshToken = stored;
      accessToken = localStorage.getItem('accessToken');
      return;
    }
    const over = res.status === 401 || res.status === 400;
    throw Object.assign(new Error(over ? 'Session expired' : 'Request failed'), { status: res.status, sessionOver: over });
  })().finally(() => { refreshing = null; });
  return refreshing;
}

async function request(path, options = {}) {
  const headers = { ...options.headers };
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const lang = localStorage.getItem('appLanguage');
  if (lang) headers['X-Language'] = lang;

  const usedToken = accessToken;
  let res = await fetch(`${API}${path}`, { ...options, headers });

  if (res.status === 401 && usedToken && refreshToken) {
    try {
      if (accessToken === usedToken) await refreshSession(); // else: refreshed while this request was in flight
    } catch (err) {
      // Only an expired session signs out; a server hiccup or lost connection keeps it
      if (err.sessionOver) {
        clearTokens();
        if (onAuthError) onAuthError();
      }
      throw err;
    }
    headers['Authorization'] = `Bearer ${accessToken}`;
    res = await fetch(`${API}${path}`, { ...options, headers });
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Request failed' }));
    const err = new Error(body.error || 'Request failed');
    err.status = res.status;
    err.data = body;
    throw err;
  }

  return res.json();
}

export const auth = {
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => withCache('me', () => request('/auth/me')),
  providers: () => request('/auth/providers'),
  social: (data) => request('/auth/social', { method: 'POST', body: JSON.stringify(data) }),
  setPassword: (data) => request('/auth/password', { method: 'POST', body: JSON.stringify(data) }),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (data) => request('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),
  acceptTerms: () => request('/auth/terms', { method: 'POST', body: JSON.stringify({ acceptedTerms: true }) }),
};

export const users = {
  updateProfile: (data) => request('/users/me', { method: 'PATCH', body: JSON.stringify(data) }),
  deleteAccount: () => request('/users/me', { method: 'DELETE' }),
  uploadAvatar: (file) => {
    const fd = new FormData();
    fd.append('avatar', file);
    return request('/users/avatar', { method: 'POST', body: fd });
  },
};

export const meals = {
  manual: (data) => request('/meals/manual', { method: 'POST', body: JSON.stringify(data) }),
  photo: (formData) => request('/meals/photo', { method: 'POST', body: formData }),
  voice: (formData) => request('/meals/voice', { method: 'POST', body: formData }),
  voiceLimit: () => request('/meals/voice/limit'),
  barcode: (data) => request('/meals/barcode', { method: 'POST', body: JSON.stringify(data) }),
  list: (from, to) => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return request(`/meals?${params}`);
  },
  update: (id, data) => request(`/meals/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  uploadPhoto: (id, blob) => {
    const fd = new FormData();
    fd.append('photo', blob, 'filtered.jpg');
    return request(`/meals/${id}/photo`, { method: 'POST', body: fd });
  },
  remove: (id) => request(`/meals/${id}`, { method: 'DELETE' }),
};

export const reports = {
  daily: (date) => withCache(`daily:${date || 'today'}`, () => request(`/reports/daily${date ? `?date=${date}` : ''}`)),
  weekly: (offset = 0) => withCache(`weekly:${offset}`, () => request(`/reports/weekly?offset=${offset}`)),
  suggestion: () => request('/reports/suggestion'),
  analyze: () => request('/reports/analyze'),
  mealIdeas: () => request('/reports/meal-ideas', { method: 'POST' }),
  streak: () => withCache('streak', () => request('/reports/streak')),
  backfill: () => request('/reports/backfill-stats', { method: 'POST' }),
  weightHistory: () => withCache('weightHistory', () => request('/reports/weight-history')),
};

// Calorize Pro: tier, daily AI usage and limits (backend/src/routes/billing.js)
export const billing = {
  status: () => request('/billing/status'),
  sync: () => request('/billing/sync', { method: 'POST' }),
};

// Content reports (App Store guideline 1.2) — targetType: MEAL | COMMENT | USER | MESSAGE
export const reportsApi = {
  create: (data) => request('/reports', { method: 'POST', body: JSON.stringify(data) }),
};

export const storiesApi = {
  feed: () => request('/stories/feed'),
  userStories: (userId) => request(`/stories/user/${userId}`),
  upload: (file) => {
    const form = new FormData();
    form.append('video', file);
    return request('/stories', { method: 'POST', body: form });
  },
  view: (id) => request(`/stories/${id}/view`, { method: 'POST' }),
  remove: (id) => request(`/stories/${id}`, { method: 'DELETE' }),
  viewers: (id) => request(`/stories/${id}/viewers`),
};

export const publicApi = {
  search: (q) => request(`/public/search?q=${encodeURIComponent(q)}`),
  popularUsers: (offset = 0, limit = 10) => request(`/public/popular-users?offset=${offset}&limit=${limit}`),
  trending: (cursor, limit = 12, tag) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    params.set('limit', limit);
    if (tag) params.set('tag', tag);
    return request(`/public/trending?${params}`);
  },
  suggestions: () => request('/public/suggestions'),
  feed: (cursor, limit = 12) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    params.set('limit', limit);
    return request(`/public/feed?${params}`);
  },
  follow: (username) => request(`/public/u/${username}/follow`, { method: 'POST' }),
  getFollowers: (username, cursor) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    return request(`/public/u/${username}/followers?${params}`);
  },
  getFollowing: (username, cursor) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    return request(`/public/u/${username}/following?${params}`);
  },
  blockUser: (username) => request(`/public/u/${username}/block`, { method: 'POST' }),
  blockedList: () => request('/public/blocked'),
  getProfile: (username) => request(`/public/u/${username}`),
  getMeals: (username, cursor, limit = 12, date) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    params.set('limit', limit);
    if (date) params.set('date', date);
    return request(`/public/u/${username}/meals?${params}`);
  },
  getMealDetail: (mealId) => request(`/public/meals/${mealId}`),
  toggleLike: (mealId) => request(`/public/meals/${mealId}/like`, { method: 'POST' }),
  addComment: (mealId, text) => request(`/public/meals/${mealId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  }),
  toggleSave: (mealId) => request(`/public/meals/${mealId}/save`, { method: 'POST' }),
  savedMeals: (cursor) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    return request(`/public/saved?${params}`);
  },
  toggleCommentLike: (commentId) => request(`/public/comments/${commentId}/like`, { method: 'POST' }),
  getComments: (mealId, cursor) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    return request(`/public/meals/${mealId}/comments?${params}`);
  },
};

export const productsApi = {
  search: (q, page = 1, pageSize = 24) => {
    const params = new URLSearchParams({ q, page, pageSize });
    return request(`/products/search?${params}`);
  },
};

export const notificationsApi = {
  list: (cursor) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    return request(`/notifications?${params}`);
  },
  unreadCount: () => request('/notifications/unread-count'),
  readAll: () => request('/notifications/read-all', { method: 'PATCH' }),
  read: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
};

export const messagesApi = {
  list: () => request('/messages'),
  start: (userId) => request('/messages', { method: 'POST', body: JSON.stringify({ userId }) }),
  getMessages: (convId, cursor) => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    return request(`/messages/${convId}?${params}`);
  },
  send: (convId, text) => request(`/messages/${convId}`, { method: 'POST', body: JSON.stringify({ text }) }),
  markRead: (convId) => request(`/messages/${convId}/read`, { method: 'PATCH' }),
};
