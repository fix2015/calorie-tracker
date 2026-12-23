const { Router } = require('express');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const prisma = require('../utils/prisma');

const router = Router();

// Admin credentials come from the environment only; without ADMIN_PASS the admin API stays locked.
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS;

const sameText = (a, b) => {
  const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
};

// Slows down password guessing; successful requests don't count
router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 401,
  message: { error: 'Too many attempts, try again in 15 minutes' },
}));

// Simple admin auth middleware
function adminAuth(req, res, next) {
  if (!ADMIN_PASS) {
    return res.status(503).json({ error: 'Admin access is not configured' });
  }
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Basic ')) {
    return res.status(401).json({ error: 'Admin auth required' });
  }
  const decoded = Buffer.from(auth.slice(6), 'base64').toString();
  const colon = decoded.indexOf(':'); // the password itself may contain ':'
  if (!sameText(decoded.slice(0, colon), ADMIN_USER) || !sameText(decoded.slice(colon + 1), ADMIN_PASS)) {
    return res.status(401).json({ error: 'Invalid admin credentials' });
  }
  next();
}

router.use(adminAuth);

// GET /stats — dashboard overview
router.get('/stats', async (req, res, next) => {
  try {
    const [
      userCount,
      mealCount,
      likeCount,
      commentCount,
      followCount,
      suggestionCount,
      notificationCount,
      messageCount,
      savedMealCount,
      weightLogCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.meal.count(),
      prisma.like.count(),
      prisma.comment.count(),
      prisma.follow.count(),
      prisma.suggestionCache.count(),
      prisma.notification.count(),
      prisma.message.count(),
      prisma.savedMeal.count(),
      prisma.weightLog.count(),
    ]);

    // AI usage: count suggestion cache entries as proxy for AI calls
    const aiCallsToday = await prisma.suggestionCache.count({
      where: { createdAt: { gte: new Date(new Date().toISOString().split('T')[0]) } },
    });

    // Meals by source
    const photoAiMeals = await prisma.meal.count({ where: { source: 'photo_ai' } });
    const manualMeals = await prisma.meal.count({ where: { source: 'manual' } });

    // Users registered today
    const usersToday = await prisma.user.count({
      where: { createdAt: { gte: new Date(new Date().toISOString().split('T')[0]) } },
    });

    // Meals created today
    const mealsToday = await prisma.meal.count({
      where: { createdAt: { gte: new Date(new Date().toISOString().split('T')[0]) } },
    });

    // Sign-up funnel, last 30 days (counted by POST /api/public/events; no personal data)
    const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const funnelRows = await prisma.funnelCount.groupBy({ by: ['event'], where: { day: { gte: since } }, _sum: { count: true } });
    const funnel = Object.fromEntries(funnelRows.map((r) => [r.event, r._sum.count]));
    funnel.registered = await prisma.user.count({ where: { isDemo: false, createdAt: { gte: new Date(since) } } });

    res.json({
      funnel,
      users: userCount,
      meals: mealCount,
      likes: likeCount,
      comments: commentCount,
      follows: followCount,
      suggestions: suggestionCount,
      notifications: notificationCount,
      messages: messageCount,
      savedMeals: savedMealCount,
      weightLogs: weightLogCount,
      aiCallsToday,
      photoAiMeals,
      manualMeals,
      usersToday,
      mealsToday,
    });
  } catch (err) {
    next(err);
  }
});

// GET /users — list all users
router.get('/users', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, email: true, name: true, username: true,
        avatarUrl: true, isPublic: true, followersOnly: true, isDemo: true,
        weightKg: true, targetWeightKg: true, goal: true,
        dailyCalorieTarget: true, createdAt: true,
        _count: { select: { meals: true, followers: true, following: true, likes: true, comments: true } },
      },
    });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

// PATCH /users/:id — update user profile (admin)
router.patch('/users/:id', async (req, res, next) => {
  try {
    const { isPublic, followersOnly, username, name, bio, email } = req.body;
    const data = {};
    if (isPublic !== undefined) data.isPublic = isPublic;
    if (followersOnly !== undefined) data.followersOnly = followersOnly;
    if (username !== undefined) data.username = username;
    if (name !== undefined) data.name = name;
    if (bio !== undefined) data.bio = bio;
    if (email !== undefined) data.email = email;

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data,
      select: { id: true, email: true, name: true, username: true, isPublic: true, followersOnly: true },
    });
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// DELETE /users/:id — delete user
router.delete('/users/:id', async (req, res, next) => {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ message: 'User deleted' });
  } catch (err) {
    next(err);
  }
});

// GET /suggestions — list AI suggestion cache entries
router.get('/suggestions', async (req, res, next) => {
  try {
    const suggestions = await prisma.suggestionCache.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true, message: true, createdAt: true,
        user: { select: { id: true, name: true, username: true, email: true } },
      },
    });
    res.json({ suggestions });
  } catch (err) {
    next(err);
  }
});

// GET /meals — list recent meals with optional filters
router.get('/meals', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 200);
    const cursor = req.query.cursor || null;
    const source = req.query.source || null;
    const search = req.query.search || null;

    const where = {};
    if (source) where.source = source;
    if (search) where.name = { contains: search, mode: 'insensitive' };

    const meals = await prisma.meal.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true, name: true, calories: true, proteinG: true, carbsG: true, fatG: true,
        source: true, photoUrl: true, isPublic: true, consumedAt: true, createdAt: true,
        user: { select: { id: true, name: true, username: true, email: true } },
        _count: { select: { likes: true, comments: true } },
      },
    });

    const hasMore = meals.length > limit;
    if (hasMore) meals.pop();
    const nextCursor = hasMore ? meals[meals.length - 1].id : null;

    res.json({ meals, nextCursor });
  } catch (err) {
    next(err);
  }
});

// DELETE /meals/:id — delete meal
router.delete('/meals/:id', async (req, res, next) => {
  try {
    await prisma.meal.delete({ where: { id: req.params.id } });
    res.json({ message: 'Meal deleted' });
  } catch (err) {
    next(err);
  }
});

// GET /reports — content reports (default: OPEN), newest first, with a preview of each target
router.get('/reports', async (req, res, next) => {
  try {
    const status = ['OPEN', 'RESOLVED'].includes(req.query.status) ? req.query.status : 'OPEN';
    const reports = await prisma.report.findMany({
      where: { status },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { reporter: { select: { id: true, name: true, username: true, email: true } } },
    });

    const idsOf = (type) => [...new Set(reports.filter((r) => r.targetType === type).map((r) => r.targetId))];
    const [meals, users, comments, openCounts] = await Promise.all([
      prisma.meal.findMany({
        where: { id: { in: idsOf('MEAL') } },
        select: { id: true, name: true, photoUrl: true, user: { select: { id: true, username: true, name: true } } },
      }),
      prisma.user.findMany({ where: { id: { in: idsOf('USER') } }, select: { id: true, username: true, name: true } }),
      prisma.comment.findMany({
        where: { id: { in: idsOf('COMMENT') } },
        select: { id: true, text: true, mealId: true, user: { select: { id: true, username: true, name: true } } },
      }),
      prisma.report.groupBy({
        by: ['targetType', 'targetId'],
        where: { status: 'OPEN', targetId: { in: [...new Set(reports.map((r) => r.targetId))] } },
        _count: { _all: true },
      }),
    ]);
    const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
    const previews = { MEAL: byId(meals), USER: byId(users), COMMENT: byId(comments), MESSAGE: {} };
    const countMap = Object.fromEntries(openCounts.map((g) => [`${g.targetType}:${g.targetId}`, g._count._all]));

    res.json({
      reports: reports.map((r) => ({
        ...r,
        target: previews[r.targetType][r.targetId] || null,
        openReportsForTarget: countMap[`${r.targetType}:${r.targetId}`] || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /reports/:id — { status: 'OPEN' | 'RESOLVED' }
router.patch('/reports/:id', async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['OPEN', 'RESOLVED'].includes(status)) return res.status(400).json({ error: 'status must be OPEN or RESOLVED' });
    const existing = await prisma.report.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!existing) return res.status(404).json({ error: 'Report not found' });
    const report = await prisma.report.update({ where: { id: req.params.id }, data: { status } });
    res.json(report);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
