import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { auth } from '../services/api';
import { useTranslation } from '../i18n';
import { COMPANY } from '../config/company';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState(useLocation().state?.email || '');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | unavailable
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('sending');
    try {
      await auth.forgotPassword(email.trim());
      setStatus('sent');
    } catch (err) {
      setStatus(err.data?.code === 'EMAIL_OFF' ? 'unavailable' : 'idle');
      if (err.data?.code !== 'EMAIL_OFF') setError(err.status ? err.message : t('reset.failed'));
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-logo">
          <img src="/icons/icon-192.png" alt="" width="44" height="44" />
          <span className="auth-logo-text">{t('common.appName')}</span>
        </Link>
        <h1 className="auth-title">{t(status === 'sent' ? 'reset.sentTitle' : 'reset.title')}</h1>

        {status === 'sent' && <p className="auth-subtitle" role="status">{t('reset.sentBody', email.trim())}</p>}
        {status === 'unavailable' && (
          <p className="auth-subtitle" role="alert">{t('reset.unavailable')} <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></p>
        )}
        {(status === 'idle' || status === 'sending') && (
          <>
            <p className="auth-subtitle">{t('reset.body')}</p>
            <form onSubmit={submit} className="auth-form">
              <div className="form-group">
                <label htmlFor="forgot-email">{t('common.email')}</label>
                <input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder={t('login.emailPlaceholder')} />
              </div>
              {error && <p className="error-text visible" role="alert"><span>{error}</span></p>}
              <button type="submit" className="btn btn-primary btn-block" disabled={status === 'sending'}>{t('reset.send')}</button>
            </form>
          </>
        )}
        <p className="auth-switch"><Link to="/login">{t('reset.backToLogin')}</Link></p>
      </div>
    </div>
  );
}
