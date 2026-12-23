import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PlanFields from '../components/PlanFields';
import PlanResult from '../components/PlanResult';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { trackStep } from '../services/funnel';
import { ACTIVITY_LEVEL_KEYS } from '../services/goalOptions';
import { CALCULATOR_PATHS } from '../services/locales';
import { DEFAULT_PLAN, dailyTarget, readPlan, savePlan } from '../services/plan';
import { useTranslation } from '../i18n';
import '../styles/landing.css';

const QUESTIONS = ['deficit', 'fast', 'accuracy', 'update'];
const TABLES = [
  { gender: 'female', heightCm: 165, weights: [50, 60, 70, 80, 90] },
  { gender: 'male', heightCm: 178, weights: [60, 70, 80, 90, 100] },
];

/** The calorie calculator as a page of its own: people search for it, and the result leads to sign-up. */
export default function CalculatorPage() {
  const { t, language } = useTranslation();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(() => readPlan() || DEFAULT_PLAN);
  const levels = ACTIVITY_LEVEL_KEYS.slice(0, 4);

  useEffect(() => { trackStep('landing_view'); }, []);

  const changePlan = (next) => {
    trackStep('plan_used');
    setPlan(next);
  };
  const keepPlan = () => {
    trackStep('plan_saved');
    savePlan(plan);
    navigate('/register');
  };

  return (
    <div className="landing calc-page">
      <SiteHeader />
      <main>
        <section className="calc-top">
          <h1>{t('calc.title')}</h1>
          <p className="landing-lead">{t('calc.intro')}</p>
          <div className="landing-plan-grid">
            <PlanFields plan={plan} onChange={changePlan} />
            <PlanResult plan={plan}>
              <button type="button" className="btn btn-primary btn-block landing-cta" onClick={keepPlan}>{t('landing.planSave')}</button>
              <p className="landing-cta-note">{t('landing.planSaveNote')}</p>
            </PlanResult>
          </div>
        </section>

        <section className="calc-text">
          <h2>{t('calc.howTitle')}</h2>
          <p>{t('calc.howBase')}</p>
          <ul>
            <li><strong>{t('profile.female')}:</strong> {t('calc.formula', '− 161')}</li>
            <li><strong>{t('profile.male')}:</strong> {t('calc.formula', '+ 5')}</li>
          </ul>
          <p>{t('calc.howActivity')}</p>
          <p>{t('calc.howGoal')}</p>
        </section>

        <section className="calc-tables">
          <h2>{t('calc.tableTitle')}</h2>
          <p className="landing-lead">{t('calc.tableBody')}</p>
          {TABLES.map(({ gender, heightCm, weights }) => (
            <div className="calc-table" key={gender} tabIndex={0} role="region" aria-label={t(`calc.table.${gender}`)}>
              <table>
                <caption>{t(`calc.table.${gender}`)}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('landing.weight')}</th>
                    {levels.map((l) => <th scope="col" key={l.value}>{t(l.key).split(' (')[0]}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {weights.map((weightKg) => (
                    <tr key={weightKg}>
                      <th scope="row">{weightKg} {t('unit.kg')}</th>
                      {levels.map((l) => (
                        <td key={l.value}>{dailyTarget({ gender, heightCm, weightKg, age: 35, activityLevel: l.value, goal: 'maintain' }).toLocaleString(language)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>

        <section className="landing-faq">
          <h2>{t('calc.faqTitle')}</h2>
          {QUESTIONS.map((q) => (
            <details key={q}>
              <summary>{t(`calc.faq.${q}.q`)}</summary>
              <p>{t(`calc.faq.${q}.a`)}</p>
            </details>
          ))}
          <p className="calc-care">{t('calc.care')}</p>
        </section>
      </main>
      <SiteFooter paths={CALCULATOR_PATHS} />
    </div>
  );
}
