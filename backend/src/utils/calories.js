/**
 * Mifflin-St Jeor equation for BMR, then multiply by activity factor and adjust for goal.
 * frontend/src/services/plan.js has the same formula for the sign-up calculator; plan-and-pro.test.js compares them.
 */
// Usual lower limits for eating in a deficit without medical supervision
const MIN_DEFICIT_TARGET = { male: 1500, female: 1200, other: 1200 };

function computeDailyCalorieTarget({ age, gender, heightCm, weightKg, activityLevel, goal }) {
  if (!age || !gender || !heightCm || !weightKg || !activityLevel || !goal) return null;

  let bmr;
  if (gender === 'male') {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  } else {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  }

  const activityFactors = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };

  let tdee = bmr * (activityFactors[activityLevel] || 1.2);

  // Never below the floor, and never above maintenance for someone whose maintenance is already under it
  if (goal === 'lose') tdee = Math.max(tdee - 500, Math.min(tdee, MIN_DEFICIT_TARGET[gender] || 1200));
  if (goal === 'gain') tdee += 300;

  return Math.round(tdee);
}

module.exports = { computeDailyCalorieTarget };
