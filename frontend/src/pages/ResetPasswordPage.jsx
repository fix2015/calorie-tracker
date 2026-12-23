import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { useTranslation } from '../i18n';
import '../styles/landing.css';

/** Opened from the emailed link: /reset-password#<token> */
export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [token] = useState(() => window.location.hash.slice(1));
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [invalid, setInvalid] = useState(!token);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 8) return setError(t('register.passwordMin'));
    setError('');
    setSaving(true);
    try {
      await resetPassword(token, password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err.data?.code === 'RESET_INVALID') setInvalid(true);
      else setError(err.status ? err.message : t('reset.failed'));
      setSaving(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-logo">
          <img src="/icons/icon-192.png" alt="" width="44" height="44" />
          <span className="auth-logo-text">{t('common.appName')}</span>
        </Link>
        {invalid ? (
          <>
            <h1 className="auth-title">{t('reset.invalidTitle')}</h1>
            <p className="auth-subtitle">{t('reset.invalidBody')}</p>
            <Link to="/forgot-password" className="btn btn-primary btn-block">{t('reset.newLink')}</Link>
          </>
        ) : (
          <>
            <h1 className="auth-title">{t('reset.newTitle')}</h1>
            <p className="auth-subtitle">{t('reset.newBody')}</p>
            <form onSubmit={submit} className="auth-form" noValidate>
              <div className="form-group">
                <label htmlFor="new-password">{t('common.password')}</label>
                <div className="password-field">
                  <input id="new-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('register.minChars')} />
                  <button type="button" onClick={() => setShow(!show)}>{t(show ? 'register.hidePassword' : 'register.showPassword')}</button>
                </div>
              </div>
              {error && <p className="error-text visible" role="alert"><span>{error}</span></p>}
              <button type="submit" className="btn btn-primary btn-block" disabled={saving}>{t('reset.save')}</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
