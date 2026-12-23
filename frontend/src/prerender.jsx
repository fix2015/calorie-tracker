/* eslint-disable react-refresh/only-export-components -- not part of the app */
// Runs in Node at build time only (scripts/prerender.mjs), never in the browser.
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { LanguageProvider } from './i18n';
import { loadLanguage, translate } from './i18n/translations';
import LandingPage from './pages/LandingPage';
import CalculatorPage from './pages/CalculatorPage';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';

const COMPONENTS = { home: LandingPage, calculator: CalculatorPage, terms: TermsPage, privacy: PrivacyPage };

/** The page's HTML (empty when it has no `render`), title and description in its own language. */
export async function renderPage(page) {
  await loadLanguage(page.lang);
  const t = (key) => translate(page.lang, key);
  const Page = COMPONENTS[page.render];
  const html = Page ? renderToString(
    <StaticRouter location={page.path}>
      <LanguageProvider initialLanguage={page.lang}><Page /></LanguageProvider>
    </StaticRouter>,
  ) : '';
  return { html, title: page.title(t), description: page.description(t) };
}

export { PAGES, SITE } from './services/seo';
