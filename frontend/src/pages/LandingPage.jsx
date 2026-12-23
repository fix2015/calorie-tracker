import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import PlateScanDemo from '../components/PlateScanDemo';
import PlanFields from '../components/PlanFields';
import PlanResult from '../components/PlanResult';
import SampleBadge from '../components/SampleBadge';
import { publicApi } from '../services/api';
import { photoSrc } from '../services/photoUrl';
import { trackStep } from '../services/funnel';
import { DEFAULT_PLAN, readPlan, savePlan } from '../services/plan';
import { APP_STORE_URL } from '../config/company';
import { useTranslation, LANGUAGES } from '../i18n';
import '../styles/landing.css';

const WAYS = ['photo', 'barcode', 'search', 'voice'];
const QUESTIONS = ['free', 'accuracy', 'app', 'privacy'];

/** Home page for signed-out visitors: scan demo, calorie calculator, then sign-up with the plan filled in. */
export default function LandingPage() {
  const { t, language, setLanguage } = useTranslation();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(() => readPlan() || DEFAULT_PLAN);
  const [meals, setMeals] = useState([]);
  const native = Capacitor.isNativePlatform();

  useEffect(() => {
    trackStep('landing_view');
    publicApi.trending(null, 16)
      .then((data) => setMeals(data.meals.filter((m) => m.photoUrl).slice(0, 8)))
      .catch(() => { /* the strip is optional */ });
  }, []);

  const changePlan = (next) => {
    trackStep('plan_used');
    setPlan(next);
  };
  const keepPlan = () => {
    trackStep('plan_saved');
    savePlan(plan);
    navigate('/register');
  };
  const toPlan = () => document.getElementById('plan')?.scrollIntoView({ block: 'start' });

  return (
    <div className="landing">
      <header className="landing-header">
        <span className="landing-brand"><img src="/icons/icon-192.png" alt="" width="36" height="36" />{t('common.appName')}</span>
        <nav>
          <Link to="/login" className="landing-login">{t('common.logIn')}</Link>
          <Link to="/register" className="btn btn-primary">{t('common.signUp')}</Link>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-text">
            <h1>{t('landing.heroTitle')}</h1>
            <p>{t('landing.heroBody')}</p>
            <button type="button" className="btn btn-primary landing-cta" onClick={toPlan}>{t('landing.ctaPlan')}</button>
            <p className="landing-cta-note">{t('landing.ctaNote')}</p>
          </div>
          <PlateScanDemo />
        </section>

        <section className="landing-plan" id="plan" aria-labelledby="plan-title">
          <h2 id="plan-title">{t('landing.planTitle')}</h2>
          <p className="landing-lead">{t('landing.planBody')}</p>
          <div className="landing-plan-grid">
            <PlanFields plan={plan} onChange={changePlan} />
            <PlanResult plan={plan}>
              <button type="button" className="btn btn-primary btn-block landing-cta" onClick={keepPlan}>{t('landing.planSave')}</button>
              <p className="landing-cta-note">{t('landing.planSaveNote')}</p>
            </PlanResult>
          </div>
        </section>

        <section className="landing-ways" aria-labelledby="ways-title">
          <h2 id="ways-title">{t('landing.waysTitle')}</h2>
          <dl>
            {WAYS.map((w) => (
              <div key={w}>
                <dt>{t(`landing.way.${w}.title`)}</dt>
                <dd>{t(`landing.way.${w}.body`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        {meals.length >= 4 && (
          <section className="landing-meals" aria-labelledby="meals-title">
            <h2 id="meals-title">{t('landing.mealsTitle')}</h2>
            <p className="landing-lead">{t('landing.mealsBody')} <Link to="/explore">{t('landing.mealsLink')}</Link></p>
            <ul>
              {meals.map((m) => (
                <li key={m.id}>
                  <img src={photoSrc(m.photoUrl)} alt={m.name} loading="lazy" />
                  <span>{m.name}<SampleBadge user={m.user} /></span>
                  <strong>{m.calories} {t('common.kcal')}</strong>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="landing-faq" aria-labelledby="faq-title">
          <h2 id="faq-title">{t('landing.faqTitle')}</h2>
          {QUESTIONS.map((q) => (
            <details key={q}>
              <summary>{t(`landing.faq.${q}.q`)}</summary>
              <p>{t(`landing.faq.${q}.a`)}</p>
            </details>
          ))}
          <button type="button" className="btn btn-primary landing-cta" onClick={toPlan}>{t('landing.ctaPlan')}</button>
        </section>
      </main>

      <footer className="landing-footer">
        {!native && <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">{t('landing.iphoneApp')}</a>}
        <Link to="/explore">{t('nav.discover')}</Link>
        <Link to="/terms">{t('terms.title')}</Link>
        <Link to="/privacy">{t('privacy.title')}</Link>
        {!native && <a href="/support/">{t('landing.support')}</a>}
        <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label={t('landing.language')}>
          {Object.entries(LANGUAGES).map(([code, l]) => <option key={code} value={code}>{l.nativeName}</option>)}
        </select>
      </footer>
    </div>
  );
}
