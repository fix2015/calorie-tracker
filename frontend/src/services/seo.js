import { CALCULATOR_PATHS, HOME_PATHS } from './locales';

export const SITE = 'https://calories.probooking.app';

/**
 * Search metadata for each public page: read by scripts/prerender.mjs for the HTML files and by PageTitle in
 * the app. `render`: the page text is put into the HTML; the rest only get their own title and description.
 */
export const PAGES = [
  ...Object.entries(HOME_PATHS).map(([lang, path]) => ({
    path, lang, render: 'home', alternates: HOME_PATHS, title: (t) => t('seo.homeTitle'), description: (t) => t('seo.homeDescription'),
  })),
  ...Object.entries(CALCULATOR_PATHS).map(([lang, path]) => ({
    path, lang, render: 'calculator', alternates: CALCULATOR_PATHS, title: (t) => t('seo.calcTitle'), description: (t) => t('seo.calcDescription'),
  })),
  { path: '/explore', lang: 'en', title: () => 'Meals with calories and macros | Calorize', description: () => 'Browse meals people logged with Calorize, with calories, protein, carbs and fat for each one. Filter by high protein, low carb or low fat.' },
  { path: '/terms', lang: 'en', render: 'terms', title: () => 'Terms of Use | Calorize', description: () => 'The terms for using the Calorize calorie tracker, including Calorize Pro subscriptions and community rules.' },
  { path: '/privacy', lang: 'en', render: 'privacy', title: () => 'Privacy Policy | Calorize', description: () => 'What data Calorize collects, why, who processes it, and how to delete your account and data.' },
  { path: '/register', lang: 'en', title: () => 'Create a free account | Calorize', description: () => 'Get your daily calorie target and start tracking meals by photo, barcode or search. Free to start.' },
  { path: '/login', lang: 'en', noindex: true, title: () => 'Log in | Calorize', description: () => 'Log in to Calorize.' },
];
