import { useCallback, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Loader2, Moon, Sparkles, Sun, Volume2, VolumeX } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.jsx';
import { PreferencesProvider } from './context/PreferencesContext.jsx';
import { SoundProvider, useSound } from './context/SoundContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import PublicQuizPage from './pages/PublicQuizPage.jsx';
import AppLayout from './components/AppLayout.jsx';
import Dashboard from './components/Dashboard.jsx';
import QuizGeneratorForm from './components/QuizGeneratorForm.jsx';
import QuizPlayer from './components/QuizPlayer.jsx';
import AnswerReview from './components/AnswerReview.jsx';
import HistoryList from './components/HistoryList.jsx';
import MisconceptionBank from './components/MisconceptionBank.jsx';
import DailyReviewSession from './components/DailyReviewSession.jsx';
import TopicAnalytics from './components/TopicAnalytics.jsx';
import FlashcardVault from './components/FlashcardVault.jsx';
import HowItWorksAndFaq from './components/HowItWorksAndFaq.jsx';
import AboutUsSection from './components/AboutUsSection.jsx';
import TermsAndPrivacyPage from './components/TermsAndPrivacyPage.jsx';
import SupportCenter from './components/SupportCenter.jsx';
import HelpSupportWidget from './components/HelpSupportWidget.jsx';

function ProtectedRoute({ children }) {
  const { isAuthenticated, isAuthLoading } = useAuth();

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function PublicInfoShell({ children }) {
  const { isDark, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound, playClick } = useSound();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-indigo-500/20 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/login" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              QuizForge
            </span>
          </Link>

          <nav className="hidden items-center gap-5 text-xs font-bold text-slate-600 dark:text-slate-300 md:flex">
            <Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-300">
              About Us
            </Link>
            <Link to="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-300">
              Terms &amp; Privacy
            </Link>
            <Link to="/support" className="hover:text-indigo-600 dark:hover:text-indigo-300">
              Support &amp; Help
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute UI sounds' : 'Enable UI sounds'}
              title={soundEnabled ? 'Sound Effects: On' : 'Sound Effects: Off'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-indigo-500" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                toggleTheme();
              }}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              to="/login"
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-xs text-slate-500 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-slate-400 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <span>QuizForge — AI Study &amp; Assessment Studio</span>
          <div className="flex flex-wrap gap-5 font-semibold">
            <Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-300">
              About Us
            </Link>
            <Link to="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-300">
              Terms &amp; Privacy
            </Link>
            <Link to="/support" className="hover:text-indigo-600 dark:hover:text-indigo-300">
              Customer Support
            </Link>
          </div>
        </div>
      </footer>
      <HelpSupportWidget />
    </div>
  );
}

/**
 * Renders info pages inside the workspace AppLayout when logged in,
 * or inside PublicInfoShell when accessed by unauthenticated visitors.
 */
function SmartInfoRoute({ children }) {
  const { isAuthenticated, isAuthLoading } = useAuth();
  const [error, setError] = useState('');
  const clearError = useCallback(() => setError(''), []);

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <AppLayout error={error} onError={setError} onClearError={clearError}>
        {children}
      </AppLayout>
    );
  }

  return <PublicInfoShell>{children}</PublicInfoShell>;
}

function ProtectedShell() {
  const location = useLocation();
  const { refreshUser } = useAuth();
  const [error, setError] = useState('');
  const [summaryRefreshCount, setSummaryRefreshCount] = useState(0);

  const triggerSummaryRefresh = useCallback(() => {
    setSummaryRefreshCount((prev) => prev + 1);
  }, []);

  const handleRefreshAll = useCallback(() => {
    refreshUser();
    triggerSummaryRefresh();
  }, [refreshUser, triggerSummaryRefresh]);

  const clearError = useCallback(() => setError(''), []);

  return (
    <AppLayout
      error={error}
      onError={setError}
      onClearError={clearError}
      refreshTrigger={summaryRefreshCount}
    >
      {({ handleOpenFlashcards }) => (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <Routes location={location}>
          <Route
            path="/dashboard"
            element={
              <Dashboard onOpenFlashcards={handleOpenFlashcards} onError={setError} />
            }
          />
          <Route
            path="/create"
            element={
              <QuizGeneratorForm
                onError={setError}
                onSummaryChange={triggerSummaryRefresh}
              />
            }
          />
          <Route
            path="/daily-review"
            element={
              <DailyReviewSession
                onError={setError}
                onSummaryChange={handleRefreshAll}
              />
            }
          />
          <Route
            path="/misconceptions"
            element={
              <MisconceptionBank
                onError={setError}
                onSummaryChange={triggerSummaryRefresh}
              />
            }
          />
          <Route
            path="/flashcards"
            element={
              <FlashcardVault
                onOpenFlashcards={handleOpenFlashcards}
                onError={setError}
              />
            }
          />
          <Route
            path="/analytics"
            element={<TopicAnalytics onError={setError} />}
          />
          <Route
            path="/quiz/:id"
            element={<QuizPlayer onError={setError} onRefreshAuth={handleRefreshAll} />}
          />
          <Route
            path="/review/:id"
            element={
              <AnswerReview onOpenFlashcards={handleOpenFlashcards} onError={setError} />
            }
          />
          <Route
            path="/history"
            element={
              <HistoryList
                onOpenFlashcards={handleOpenFlashcards}
                onError={setError}
                onSummaryChange={triggerSummaryRefresh}
              />
            }
          />
          <Route path="/guide" element={<HowItWorksAndFaq />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      )}
    </AppLayout>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <SoundProvider>
          <PreferencesProvider>
            <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<AuthPage initialMode="login" />} />
              <Route path="/register" element={<AuthPage initialMode="register" />} />
              <Route path="/share/:slug" element={<PublicQuizPage />} />
              <Route path="/play/:slug" element={<PublicQuizPage />} />
              <Route
                path="/about"
                element={
                  <SmartInfoRoute>
                    <AboutUsSection />
                  </SmartInfoRoute>
                }
              />
              <Route
                path="/terms"
                element={
                  <SmartInfoRoute>
                    <TermsAndPrivacyPage />
                  </SmartInfoRoute>
                }
              />
              <Route
                path="/support"
                element={
                  <SmartInfoRoute>
                    <SupportCenter />
                  </SmartInfoRoute>
                }
              />
              <Route
                path="/*"
                element={
                  <ProtectedRoute>
                    <ProtectedShell />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </PreferencesProvider>
    </SoundProvider>
    </ThemeProvider>
    </MotionConfig>
  );
}
