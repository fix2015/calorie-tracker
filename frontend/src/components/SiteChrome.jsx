import { Link } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { APP_STORE_URL } from '../config/company';
import { CALCULATOR_PATHS, HOME_PATHS } from '../services/locales';
import { useTranslation, LANGUAGES } from '../i18n';

/** Header and footer of the signed-out pages (landing, calculator). */
export function SiteHeader() {
  const { t, language } = useTranslation();
  return (
    <header className="landing-header">
      <Link to={Capacitor.isNativePlatform() ? '/' : HOME_PATHS[language]} className="landing-brand">
        <img src="/icons/icon-192.png" alt="" width="36" height="36" />{t('common.appName')}
      </Link>
      <nav>
        <Link to="/login" className="landing-login">{t('common.logIn')}</Link>
        <Link to="/register" className="btn btn-primary">{t('common.signUp')}</Link>
      </nav>
    </header>
  );
}

/** `paths`: this page's URL in every language. */
export function SiteFooter({ paths }) {
  const { t, language, setLanguage } = useTranslation();
  const native = Capacitor.isNativePlatform();
  return (
    <footer className="landing-footer">
      <Link to={CALCULATOR_PATHS[language]}>{t('calc.title')}</Link>
      {!native && <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">{t('landing.iphoneApp')}</a>}
      <Link to="/explore">{t('nav.discover')}</Link>
      <Link to="/terms">{t('terms.title')}</Link>
      <Link to="/privacy">{t('privacy.title')}</Link>
      {!native && <a href="/support/">{t('landing.support')}</a>}
      {/* Links, not a select, so search engines find every language */}
      <nav className="landing-languages" aria-label={t('landing.language')}>
        {Object.entries(LANGUAGES).map(([code, l]) => (
          <Link key={code} to={paths[code]} hrefLang={code} lang={code} aria-current={code === language ? 'true' : undefined} onClick={() => setLanguage(code)}>
            {l.nativeName}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
