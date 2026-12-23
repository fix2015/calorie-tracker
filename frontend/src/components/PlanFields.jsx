import { useTranslation } from '../i18n';
import { ACTIVITY_LEVEL_KEYS, GOAL_KEYS } from '../services/goalOptions';
import { defaultTargetWeight } from '../services/plan';

function Choice({ label, name, value, options, onChange }) {
  return (
    <fieldset className="plan-choice">
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value} className={value === o.value ? 'selected' : ''}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A slider with an editable number, so it works by thumb, by keyboard and by typing an exact value. */
function Slider({ id, label, unit, value, min, max, onChange }) {
  const number = Number(value);
  const clamp = (v) => Math.min(max, Math.max(min, v || min));
  const fill = `${((clamp(number) - min) / (max - min)) * 100}%`;
  return (
    <div className="plan-slider">
      <label htmlFor={id}>{label}</label>
      <span className="plan-slider-value">
        <input
          id={id} type="number" inputMode="decimal" min={min} max={max} value={value}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          onBlur={() => onChange(clamp(number))}
        />
        {unit}
      </span>
      <input
        type="range" aria-label={label} min={min} max={max} value={clamp(number)} style={{ '--fill': fill }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/** Goal, body stats and activity: the inputs of a calorie plan (landing calculator and Register). */
export default function PlanFields({ plan, onChange, idPrefix = 'plan-' }) {
  const { t } = useTranslation();
  const set = (field) => (value) => onChange({ ...plan, [field]: value });
  const setGoal = (goal) => onChange({ ...plan, goal, targetWeightKg: defaultTargetWeight(goal, Number(plan.weightKg) || 70) });

  return (
    <div className="plan-fields">
      <Choice label={t('register.whatsYourGoal')} name={`${idPrefix}goal`} value={plan.goal} onChange={setGoal}
        options={GOAL_KEYS.map((g) => ({ value: g.value, label: t(g.key) }))} />
      <Choice label={t('profile.gender')} name={`${idPrefix}gender`} value={plan.gender} onChange={set('gender')}
        options={['female', 'male', 'other'].map((v) => ({ value: v, label: t(`profile.${v}`) }))} />
      <Slider id={`${idPrefix}age`} label={t('profile.age')} value={plan.age} min={16} max={100} onChange={set('age')} />
      <Slider id={`${idPrefix}height`} label={t('landing.height')} unit={t('unit.cm')} value={plan.heightCm} min={130} max={220} onChange={set('heightCm')} />
      <Slider id={`${idPrefix}weight`} label={t('landing.weight')} unit={t('unit.kg')} value={plan.weightKg} min={35} max={200} onChange={set('weightKg')} />
      {plan.goal !== 'maintain' && (
        <Slider id={`${idPrefix}target`} label={t('landing.targetWeight')} unit={t('unit.kg')} value={plan.targetWeightKg} min={35} max={200} onChange={set('targetWeightKg')} />
      )}
      <div className="form-group">
        <label htmlFor={`${idPrefix}activity`}>{t('register.activityLevel')}</label>
        <select id={`${idPrefix}activity`} value={plan.activityLevel} onChange={(e) => set('activityLevel')(e.target.value)}>
          {ACTIVITY_LEVEL_KEYS.map((a) => <option key={a.value} value={a.value}>{t(a.key)}</option>)}
        </select>
      </div>
    </div>
  );
}
