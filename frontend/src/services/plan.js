/**
 * The calorie plan shown before sign-up. dailyTarget() must stay identical to
 * computeDailyCalorieTarget() in backend/src/utils/calories.js (backend/src/tests/plan-and-pro.test.js
 * compares them), so the number people see in the calculator is the one they get in the app.
 */
const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };
const MIN_DEFICIT_TARGET = { male: 1500, female: 1200, other: 1200 };
const KCAL_PER_KG = 7700;

function maintenance({ age, gender, heightCm, weightKg, activityLevel }) {
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'male' ? 5 : -161);
  return bmr * (ACTIVITY[activityLevel] || 1.2);
}

export function dailyTarget(plan) {
  let kcal = maintenance(plan);
  if (plan.goal === 'lose') kcal = Math.max(kcal - 500, Math.min(kcal, MIN_DEFICIT_TARGET[plan.gender] || 1200));
  if (plan.goal === 'gain') kcal += 300;
  return Math.round(kcal);
}

/** Rough number of weeks to the target weight at this plan's surplus / deficit, or null when it doesn't apply. */
export function weeksToGoal(plan) {
  if (plan.goal === 'maintain' || !plan.targetWeightKg) return null;
  const kgToGo = plan.goal === 'lose' ? plan.weightKg - plan.targetWeightKg : plan.targetWeightKg - plan.weightKg;
  const perDay = Math.abs(dailyTarget(plan) - maintenance(plan));
  if (kgToGo <= 0 || perDay < 50) return null;
  return Math.max(1, Math.round((kgToGo * KCAL_PER_KG) / perDay / 7));
}

/** A sensible starting target weight for the chosen goal. */
export const defaultTargetWeight = (goal, weightKg) =>
  Math.min(300, Math.max(30, Math.round(goal === 'lose' ? weightKg * 0.92 : goal === 'gain' ? weightKg * 1.05 : weightKg)));

export const DEFAULT_PLAN = {
  gender: 'female', age: 30, heightCm: 168, weightKg: 70, goal: 'lose', activityLevel: 'light', targetWeightKg: 64,
};

// The plan survives the trip to Register, including the Apple / Google popup, for this tab only.
const KEY = 'signupPlan';

export function savePlan(plan) {
  try { sessionStorage.setItem(KEY, JSON.stringify(plan)); } catch { /* storage unavailable */ }
}

export function readPlan() {
  try {
    const plan = JSON.parse(sessionStorage.getItem(KEY));
    return plan && plan.age && plan.heightCm && plan.weightKg && plan.goal ? plan : null;
  } catch {
    return null;
  }
}

export function clearPlan() {
  try { sessionStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
