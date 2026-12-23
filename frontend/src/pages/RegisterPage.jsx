import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { useTranslation } from '../i18n';
import PlanFields from '../components/PlanFields';
import PlanResult from '../components/PlanResult';
import SocialLoginButtons from '../components/SocialLoginButtons';
import { TermsCheckbox } from '../components/TermsAgreement';
import { trackStep } from '../services/funnel';
import { DEFAULT_PLAN, clearPlan, dailyTarget, readPlan, savePlan } from '../services/plan';
import '../styles/landing.css';

/**
 * Sign-up in two steps: the calorie plan first (skipped when it comes from the landing calculator),
 * then the account. Apple / Google keep the plan too: FinishProfile picks it up after the popup.
 */
export default function RegisterPage() {
  const { t, language } = useTranslation();
  const { register } = useAuth();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(() => readPlan() || DEFAULT_PLAN);
  const [step, setStep] = useState(() => (readPlan() ? 'account' : 'plan'));
  const [account, setAccount] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { trackStep('register_view'); }, []);

  const set = (field) => (e) => setAccount({ ...account, [field]: e.target.value });

  const goTo = (next) => {
    setError('');
    if (next === 'account') savePlan(plan);
    setStep(next);
    window.scrollTo(0, 0);
  };

  const onTermsChange = (checked) => {
    setAgreed(checked);
    if (checked && termsError) {
      setTermsError(false);
      setError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!account.name.trim() || !account.email || !account.password) return setError(t('register.allFieldsRequired'));
    if (account.password.length < 8) return setError(t('register.passwordMin'));
    if (!agreed) {
      setTermsError(true);
      return setError(t('agreement.mustAgree'));
    }
    setLoading(true);
    try {
      await register({
        ...account,
        name: account.name.trim(),
        age: Math.round(plan.age),
        gender: plan.gender,
        heightCm: plan.heightCm,
        weightKg: plan.weightKg,
        targetWeightKg: plan.goal === 'maintain' ? plan.weightKg : plan.targetWeightKg || plan.weightKg,
        activityLevel: plan.activityLevel,
        goal: plan.goal,
        acceptedTerms: true,
      });
      clearPlan();
      navigate('/');
    } catch (err) {
      setError(err.message || t('register.failed'));
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card register-card">
        <Link to="/" className="auth-logo">
          <img src="/icons/icon-192.png" alt="" width="44" height="44" />
          <span className="auth-logo-text">{t('common.appName')}</span>
        </Link>

        {step === 'plan' ? (
          <form onSubmit={(e) => { e.preventDefault(); goTo('account'); }}>
            <h1 className="auth-title">{t('landing.planTitle')}</h1>
            <p className="auth-subtitle">{t('landing.planBody')}</p>
            <PlanFields plan={plan} onChange={setPlan} idPrefix="reg-" />
            <PlanResult plan={plan}>
              <button type="submit" className="btn btn-primary btn-block landing-cta">{t('common.next')}</button>
            </PlanResult>
          </form>
        ) : (
          <>
            <h1 className="auth-title">{t('register.accountTitle')}</h1>
            <div className="register-plan">
              <p>{t('landing.planResult')}<strong>{dailyTarget(plan).toLocaleString(language)} {t('common.kcal')}</strong></p>
              <button type="button" onClick={() => goTo('plan')}>{t('register.changePlan')}</button>
            </div>

            <SocialLoginButtons onError={setError} />

            <form onSubmit={handleSubmit} className="auth-form" noValidate>
              <div className="form-group">
                <label htmlFor="name">{t('common.name')}</label>
                <input id="name" type="text" autoComplete="name" maxLength={100} value={account.name} onChange={set('name')} required placeholder={t('register.yourName')} />
              </div>
              <div className="form-group">
                <label htmlFor="reg-email">{t('common.email')}</label>
                <input id="reg-email" type="email" autoComplete="email" value={account.email} onChange={set('email')} required placeholder={t('login.emailPlaceholder')} />
              </div>
              <div className="form-group">
                <label htmlFor="reg-password">{t('common.password')}</label>
                <div className="password-field">
                  <input id="reg-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={account.password} onChange={set('password')} required placeholder={t('register.minChars')} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}>{t(showPassword ? 'register.hidePassword' : 'register.showPassword')}</button>
                </div>
              </div>
              <TermsCheckbox checked={agreed} onChange={onTermsChange} invalid={termsError} />
              {error && <p className="error-text visible" role="alert"><span>{error}</span></p>}
              <button type="submit" className="btn btn-primary btn-block landing-cta" disabled={loading}>
                {loading ? t('register.creating') : t('register.createFree')}
              </button>
            </form>
          </>
        )}

        <p className="auth-switch">{t('register.alreadyHaveAccount')} <Link to="/login">{t('register.signIn')}</Link></p>
      </div>
    </div>
  );
}
