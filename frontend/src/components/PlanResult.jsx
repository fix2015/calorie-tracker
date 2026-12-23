import { useTranslation } from '../i18n';
import { dailyTarget, weeksToGoal } from '../services/plan';
import { calcMacroTargets } from '../services/macroCalc';
import { useCountUp } from '../services/useCountUp';

/** The daily calorie target for a plan, with macros and a rough time to the target weight. */
export default function PlanResult({ plan, children }) {
  const { t, language } = useTranslation();
  const target = dailyTarget(plan);
  const shown = useCountUp(target);
  const weeks = weeksToGoal(plan);
  const macros = calcMacroTargets({ ...plan, dailyCalorieTarget: target });

  return (
    <div className="plan-result">
      <h3>{t('landing.planResult')}</h3>
      <p className="plan-kcal" aria-live="polite"><strong>{shown.toLocaleString(language)}</strong> {t('common.kcal')}</p>
      {macros && (
        <dl>
          <div className="macro-protein"><dt>{t('common.protein')}</dt><dd>{macros.proteinG} {t('unit.g')}</dd></div>
          <div className="macro-carbs"><dt>{t('common.carbs')}</dt><dd>{macros.carbsG} {t('unit.g')}</dd></div>
          <div className="macro-fat"><dt>{t('common.fat')}</dt><dd>{macros.fatG} {t('unit.g')}</dd></div>
        </dl>
      )}
      {weeks && <p className="plan-weeks">{t('landing.planWeeks', weeks, plan.targetWeightKg)}</p>}
      {children}
      <p className="plan-disclaimer">{t('landing.planDisclaimer')}</p>
    </div>
  );
}
