import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { completeOnboarding, isOnboardingPending } from '../services/onboarding';
import { useTranslation } from '../i18n';

const STEPS = 2;

function Onboarding({ onDone }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  const finish = () => {
    completeOnboarding(user?.id);
    onDone();
  };

  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="onboarding-top">
        <span className="onboarding-dots" aria-label={t('onboarding.stepOf', step + 1, STEPS)}>
          {Array.from({ length: STEPS }, (_, i) => <span key={i} className={i === step ? 'active' : ''} />)}
        </span>
        <button type="button" className="link-btn" onClick={finish}>{t('onboarding.skip')}</button>
      </div>

      {step === 0 && (
        <div className="onboarding-body">
          <div className="onboarding-hero" aria-hidden="true">🥗</div>
          <h1 id="onboarding-title">{t('onboarding.welcomeTitle')}</h1>
          <p>{t('onboarding.welcomeBody')}</p>
          {user?.dailyCalorieTarget && (
            <p className="onboarding-target">{t('landing.planResult')} <strong>{user.dailyCalorieTarget} {t('common.kcal')}</strong></p>
          )}
          <ul className="onboarding-points">
            <li>📷 {t('onboarding.pointPhoto')}</li>
            <li>🎤 {t('onboarding.pointVoice')}</li>
            <li>📊 {t('onboarding.pointProgress')}</li>
          </ul>
        </div>
      )}

      {step === 1 && (
        <div className="onboarding-body">
          <div className="onboarding-hero" aria-hidden="true">📸</div>
          <h1 id="onboarding-title">{t('onboarding.scanTitle')}</h1>
          <ol className="onboarding-steps">
            <li>{t('onboarding.scanStep1')}</li>
            <li>{t('onboarding.scanStep2')}</li>
            <li>{t('onboarding.scanStep3')}</li>
          </ol>
          <p className="onboarding-note">{t('onboarding.scanNote')}</p>
        </div>
      )}

      <div className="onboarding-actions">
        {step > 0 && (
          <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>{t('common.back')}</button>
        )}
        {step < STEPS - 1 ? (
          <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>{t('common.next')}</button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => { finish(); navigate('/scan'); }}>{t('onboarding.firstScan')}</button>
        )}
      </div>
    </div>
  );
}

/** Renders the first-run onboarding once for a freshly registered account. */
export default function OnboardingGate({ userId }) {
  const [open, setOpen] = useState(() => isOnboardingPending(userId));
  if (!open) return null;
  return <Onboarding onDone={() => setOpen(false)} />;
}
