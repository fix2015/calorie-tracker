import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { AuthProvider, useAuth } from './services/AuthContext';
import { LanguageProvider, useTranslation } from './i18n';
import Navbar from './components/Navbar';
import TopBar from './components/TopBar';
import ToastHost from './components/ToastHost';
import Paywall from './components/Paywall';
import OnboardingGate from './components/Onboarding';
import FinishProfileGate from './components/FinishProfile';
import { TermsGate } from './components/TermsAgreement';
import OfflineSync from './components/OfflineSync';
import ChunkErrorBoundary from './components/ChunkErrorBoundary';
import { DeepLinkListener, AppDownloadPrompt } from './components/AppLinks';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import FeedPage from './pages/FeedPage';
import { lazyPage } from './services/lazyPage';
import { CALCULATOR_PATHS, HOME_PATHS, isCalculatorPath, isMarketingPath } from './services/locales';
import { PAGES } from './services/seo';

// Route-level code splitting: heavy or rarely-first pages load on demand
// (Reports pulls in recharts, Scan pulls in quagga2).
const LandingPage = lazyPage(() => import('./pages/LandingPage'));
const CalculatorPage = lazyPage(() => import('./pages/CalculatorPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const ScanPage = lazy(() => import('./pages/ScanPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const MessagesPage = lazy(() => import('./pages/MessagesPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const SavedPage = lazy(() => import('./pages/SavedPage'));
const ProductSearchPage = lazy(() => import('./pages/ProductSearchPage'));
const TermsPage = lazyPage(() => import('./pages/TermsPage'));
const PrivacyPage = lazyPage(() => import('./pages/PrivacyPage'));

/** Loads the page behind a prerendered URL; other URLs resolve at once. */
// eslint-disable-next-line react-refresh/only-export-components -- used once by main.jsx
export function preloadPage(pathname) {
  let page = null;
  if (isCalculatorPath(pathname)) page = CalculatorPage;
  else if (isMarketingPath(pathname) && !localStorage.getItem('accessToken')) page = LandingPage;
  else if (pathname === '/terms') page = TermsPage;
  else if (pathname === '/privacy') page = PrivacyPage;
  return page ? page.preload().catch(() => {}) : Promise.resolve();
}

const pageSpinner = <div className="page"><div className="spinner" /></div>;

// After first paint, warm the chunks of frequently used routes so they also open offline
const PREFETCH = [
  () => import('./pages/ScanPage'),
  () => import('./pages/ExplorePage'),
  () => import('./pages/MessagesPage'),
  () => import('./pages/PublicProfilePage'),
  () => import('./pages/NotificationsPage'),
];
function usePrefetchRoutes() {
  useEffect(() => {
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 2000));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = idle(() => PREFETCH.forEach((load) => load().catch(() => {})));
    return () => cancel(id);
  }, []);
}

function ProtectedLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  const PAGE_TITLES = {
    '/': null,
    '/dashboard': t('nav.stats'),
    '/scan': t('nav.scan'),
    '/products': t('nav.products'),
    '/notifications': t('nav.notifications'),
    '/messages': t('nav.messages'),
    '/saved': t('nav.saved'),
    '/reports': t('nav.reports'),
    '/profile': t('nav.profile'),
    '/explore': t('nav.discover'),
  };

  if (loading) {
    return <div className="page"><div className="spinner" /></div>;
  }

  if (!user) {
    if (location.pathname === '/') return <Suspense fallback={pageSpinner}><LandingPage /></Suspense>;
    return <Navigate to="/login" replace />;
  }

  const pathBase = '/' + (location.pathname.split('/')[1] || '');
  const title = PAGE_TITLES[pathBase] ?? null;

  return (
    <div className="app-layout">
      <Navbar />
      <div className="main-content">
        <TopBar title={title} />
        <Suspense fallback={pageSpinner}>
          <Outlet />
        </Suspense>
      </div>
      <OnboardingGate key={user.id} userId={user.id} />
      <FinishProfileGate />
      <TermsGate />
      <OfflineSync userId={user.id} />
    </div>
  );
}

/** A page written in one language: switches the app to it when reached by a link or the back button. */
function InLanguage({ lang, children }) {
  const { language, setLanguage } = useTranslation();
  useEffect(() => {
    if (language !== lang) setLanguage(lang);
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the URL changes
  return children;
}

/** Keeps the tab title right while moving between pages, and opens signed-out pages at the top. */
function PageTitle() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType === 'PUSH' && (isMarketingPath(pathname) || pathname === '/register' || pathname === '/login')) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [pathname, navigationType]);
  const { t } = useTranslation();
  const { user } = useAuth();
  useEffect(() => {
    const page = PAGES.find((p) => p.path === (pathname.replace(/\/+$/, '') || '/'));
    document.title = page && !(user && pathname === '/') ? page.title(t) : 'Calorize';
  }, [pathname, t, user]);
  return null;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="page"><div className="spinner" /></div>;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function ExploreWrapper() {
  const { user, loading } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return <div className="page"><div className="spinner" /></div>;
  }

  if (user) {
    return (
      <div className="app-layout">
        <Navbar />
        <div className="main-content">
          <TopBar title={t('nav.discover')} />
          <Suspense fallback={pageSpinner}>
            <ExplorePage />
          </Suspense>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={pageSpinner}>
      <ExplorePage />
    </Suspense>
  );
}

function App() {
  usePrefetchRoutes();
  return (
    <BrowserRouter basename={import.meta.env.VITE_BASE_PATH || '/'}>
      <LanguageProvider>
        <AuthProvider>
          <ChunkErrorBoundary>
          <Suspense fallback={pageSpinner}>
          <Routes>
            {Object.entries(HOME_PATHS).filter(([lang]) => lang !== 'en').map(([lang, path]) => (
              <Route key={path} path={path} element={<PublicRoute><InLanguage lang={lang}><LandingPage /></InLanguage></PublicRoute>} />
            ))}
            {Object.entries(CALCULATOR_PATHS).map(([lang, path]) => (
              <Route key={path} path={path} element={<InLanguage lang={lang}><CalculatorPage /></InLanguage>} />
            ))}
            <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
            <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />

            <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<FeedPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/scan" element={<ScanPage />} />
              <Route path="/products" element={<ProductSearchPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/messages" element={<MessagesPage />} />
              <Route path="/messages/:conversationId" element={<MessagesPage />} />
              <Route path="/saved" element={<SavedPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            <Route path="/admin" element={<AdminPage />} />
            <Route path="/explore" element={<ExploreWrapper />} />
            <Route path="/u/:username" element={<PublicProfilePage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          </ChunkErrorBoundary>
          <PageTitle />
          <ToastHost />
          <Paywall />
          <DeepLinkListener />
          <AppDownloadPrompt />
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
