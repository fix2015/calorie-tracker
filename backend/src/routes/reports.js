const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const prisma = require('../utils/prisma');
const { authenticate } = require('../middleware/auth');
const vision = require('../services/vision');
const { getDailyStats, getStreak } = require('../utils/dailyStats');
const { getLanguageName } = require('../utils/languageName');
const aiQuota = require('../utils/aiQuota');

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: { error: 'Rate limit reached' },
  keyGenerator: (req) => req.userId,
});

router.get('/daily', authenticate, async (req, res, next) => {
  try {
    const dateStr = req.query.date || new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || Number.isNaN(Date.parse(dateStr))) {
      return res.status(400).json({ error: 'date must be YYYY-MM-DD' });
    }
    const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);

    const meals = await prisma.meal.findMany({
      where: {
        userId: req.userId,
        consumedAt: { gte: dayStart, lte: dayEnd },
      },
      orderBy: { consumedAt: 'asc' },
    });

    const totals = meals.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        proteinG: acc.proteinG + m.proteinG,
        carbsG: acc.carbsG + m.carbsG,
        fatG: acc.fatG + m.fatG,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { dailyCalorieTarget: true },
    });

    res.json({
      date: dateStr,
      target: user?.dailyCalorieTarget || 2000,
      totals,
      meals,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/weekly', authenticate, async (req, res, next) => {
  try {
    const offset = Math.min(Math.max(parseInt(req.query.offset) || 0, 0), 520);
    const days = await getDailyStats(req.userId, 7, offset);

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { dailyCalorieTarget: true },
    });

    res.json({ target: user?.dailyCalorieTarget || 2000, days });
  } catch (err) {
    next(err);
  }
});

// GET /weight-history — weight logs
router.get('/weight-history', authenticate, async (req, res, next) => {
  try {
    const logs = await prisma.weightLog.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { weightKg: true, createdAt: true },
    });
    res.json({ logs: logs.reverse() });
  } catch (err) {
    next(err);
  }
});

// POST /backfill-stats — backfill daily stats cache
router.post('/backfill-stats', authenticate, async (req, res, next) => {
  try {
    const { backfillDailyStats } = require('../utils/dailyStats');
    await backfillDailyStats(req.userId, 30);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/analyze', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const today = new Date().toISOString().slice(0, 10);
    const dayStart = new Date(`${today}T00:00:00.000Z`);
    const dayEnd = new Date(`${today}T23:59:59.999Z`);

    const meals = await prisma.meal.findMany({
      where: { userId: req.userId, consumedAt: { gte: dayStart, lte: dayEnd } },
    });

    if (meals.length === 0) {
      return res.json({ analysis: "Log some meals first — I need data to give you a meaningful analysis!" });
    }

    const quota = await aiQuota.reserve(user, 'analyses');
    if (!quota.ok) {
      return res.status(429).json({
        error: `Daily analysis limit reached (${quota.limit}/day). Try again tomorrow!`,
        limit_reached: true,
        kind: 'analyses',
        limit: quota.limit,
        used: quota.used,
        resetsAt: quota.resetsAt,
      });
    }

    const totals = meals.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        proteinG: acc.proteinG + m.proteinG,
        carbsG: acc.carbsG + m.carbsG,
        fatG: acc.fatG + m.fatG,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );

    const target = user.dailyCalorieTarget || 2000;
    const mealList = meals.map((m) => `${m.name}: ${m.calories} kcal, P${Math.round(m.proteinG)}g C${Math.round(m.carbsG)}g F${Math.round(m.fatG)}g`).join('; ');

    const OpenAI = require('openai');
    const ai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const response = await ai.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 300,
      messages: [
        {
          role: 'system',
          content: `You are a friendly, knowledgeable nutrition coach. Give personalized, actionable advice. Use short paragraphs. Be encouraging but honest. Respond entirely in ${getLanguageName(req.headers['x-language'] || 'en')}.`,
        },
        {
          role: 'user',
          content: `Analyze my nutrition today. Profile: ${user.gender || 'unknown'}, ${user.age || '?'} years, ${user.weightKg || '?'} kg, ${user.heightCm || '?'} cm, goal: ${user.goal || 'maintain'}${user.targetWeightKg ? `, target weight: ${user.targetWeightKg} kg` : ''}.

Daily target: ${target} kcal. Eaten so far: ${Math.round(totals.calories)} kcal, P: ${Math.round(totals.proteinG)}g, C: ${Math.round(totals.carbsG)}g, F: ${Math.round(totals.fatG)}g.

Meals: ${mealList}

Give a brief analysis (3-4 short paragraphs): 1) Overall assessment 2) What's good 3) What to improve 4) Suggestion for next meal. Keep it under 150 words.`,
        },
      ],
    }).catch(async (err) => {
      // Failed on our side: give the reservation back
      await aiQuota.release(user, 'analyses').catch(() => {});
      throw err;
    });

    res.json({ analysis: response.choices[0].message.content.trim() });
  } catch (err) {
    next(err);
  }
});

// GET /streak — days in a row with at least one logged meal
router.get('/streak', authenticate, async (req, res, next) => {
  try {
    res.json(await getStreak(req.userId));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /meal-ideas — Calorize Pro: three meals that fit what is left of today's calories and macros.
 * Shares the `analyses` daily cap instead of adding its own, so the most a user can cost us per day
 * stays 10 small gpt-4o-mini calls (~$0.0003 each) whichever of the two they use.
 */
router.post('/meal-ideas', authenticate, aiLimiter, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const overLimit = (quota, error) => res.status(429).json({
      error, limit_reached: true, kind: 'mealIdeas', limit: quota.limit, used: quota.used, resetsAt: quota.resetsAt,
    });
    if (aiQuota.tierFor(user) !== 'pro') return overLimit({ limit: 0, used: 0 }, 'Meal ideas are part of Calorize Pro');

    const [today] = await getDailyStats(req.userId, 1);
    const remaining = (user.dailyCalorieTarget || 2000) - today.totals.calories;
    if (remaining < 100) return res.json({ ideas: [], remaining });

    const quota = await aiQuota.reserve(user, 'analyses');
    if (!quota.ok) return overLimit(quota, `Daily limit reached (${quota.limit}/day). Try again tomorrow!`);

    let ideas;
    try {
      ideas = await vision.suggestMeals({
        remaining,
        eaten: today.totals,
        goal: user.goal || 'maintain',
        language: req.headers['x-language'] || 'en',
      });
    } catch (err) {
      await aiQuota.release(user, 'analyses').catch(() => {});
      console.error('[meal-ideas]', err.message);
      return res.status(502).json({ error: 'Could not get meal ideas. Please try again.' });
    }
    res.json({ ideas, remaining });
  } catch (err) {
    next(err);
  }
});

router.get('/suggestion', authenticate, aiLimiter, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const today = new Date().toISOString().slice(0, 10);
    const dayStart = new Date(`${today}T00:00:00.000Z`);
    const dayEnd = new Date(`${today}T23:59:59.999Z`);

    const meals = await prisma.meal.findMany({
      where: { userId: req.userId, consumedAt: { gte: dayStart, lte: dayEnd } },
    });

    if (meals.length === 0) {
      return res.json({ suggestion: "Log your first meal today to get personalized suggestions!", cached: true });
    }

    // Check cache — at least 4h since last suggestion
    const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);
    const cached = await prisma.suggestionCache.findFirst({
      where: { userId: req.userId, createdAt: { gt: fourHoursAgo } },
      orderBy: { createdAt: 'desc' },
    });

    const totals = meals.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        proteinG: acc.proteinG + m.proteinG,
        carbsG: acc.carbsG + m.carbsG,
        fatG: acc.fatG + m.fatG,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );

    const target = user.dailyCalorieTarget || 2000;
    const deviation = Math.abs(totals.calories - target) / target;

    // Return cached if recent and not significantly off target
    if (cached && deviation <= 0.15) {
      return res.json({ suggestion: cached.message, cached: true });
    }

    // Call AI
    const suggestion = await vision.getSuggestion({
      goal: user.goal || 'maintain',
      target,
      eaten: totals.calories,
      protein: Math.round(totals.proteinG),
      carbs: Math.round(totals.carbsG),
      fat: Math.round(totals.fatG),
      language: req.headers['x-language'] || 'en',
    });

    await prisma.suggestionCache.create({
      data: { userId: req.userId, message: suggestion },
    });

    res.json({ suggestion, cached: false });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
