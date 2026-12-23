/**
 * Public URLs per language. Shared by the router, the footer links, scripts/prerender.mjs (HTML files,
 * canonical / hreflang tags, sitemap) and the language detection. nginx serves <path>.html for each.
 */
export const LOCALES = ['en', 'uk', 'es', 'fr', 'de', 'pl'];

export const HOME_PATHS = { en: '/', uk: '/uk', es: '/es', fr: '/fr', de: '/de', pl: '/pl' };

// Slugs are the words people search for in each language
export const CALCULATOR_PATHS = {
  en: '/calorie-calculator',
  uk: '/uk/kalkulator-kaloriy',
  es: '/es/calculadora-de-calorias',
  fr: '/fr/calculateur-de-calories',
  de: '/de/kalorienrechner',
  pl: '/pl/kalkulator-kalorii',
};

const PATH_LANGUAGE = Object.fromEntries(
  [HOME_PATHS, CALCULATOR_PATHS].flatMap((paths) => Object.entries(paths).map(([lang, path]) => [path, lang])),
);
const clean = (pathname) => pathname.replace(/\/+$/, '') || '/';

/** The language a URL is written in, or null when the page follows the visitor's own language ("/" included). */
export const pathLanguage = (pathname) => (clean(pathname) === '/' ? null : PATH_LANGUAGE[clean(pathname)] || null);

/** Landing and calculator pages, in any language. */
export const isMarketingPath = (pathname) => clean(pathname) in PATH_LANGUAGE;
export const isCalculatorPath = (pathname) => Object.values(CALCULATOR_PATHS).includes(clean(pathname));
