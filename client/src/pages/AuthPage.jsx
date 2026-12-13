import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  BarChart3,
  Eye,
  EyeOff,
  FileCheck2,
  Layers,
  Loader2,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useSound } from '../context/SoundContext.jsx';
import HowItWorksAndFaq from '../components/HowItWorksAndFaq.jsx';
import HelpSupportWidget from '../components/HelpSupportWidget.jsx';

export default function AuthPage({ initialMode = 'login' }) {
  const navigate = useNavigate();
  const { isAuthenticated, login, register, loginAsGuest } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound, playClick, playSelect } = useSound();

  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGuestLoading, setIsGuestLoading] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    navigate(nextMode === 'register' ? '/register' : '/login', { replace: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'register' && !acceptedTerms) {
      setError('Please accept the Terms & Conditions and Data Safeguard Policy to register.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        await register({ name: name.trim(), email: email.trim(), password });
      } else {
        await login({ email: email.trim(), password });
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGuestLogin() {
    setError('');
    setIsGuestLoading(true);
    try {
      await loginAsGuest();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to start demo session.');
    } finally {
      setIsGuestLoading(false);
    }
  }

  return (
    <>
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Brand Showcase Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-800 to-violet-900 p-10 text-white lg:col-span-6 lg:flex xl:p-14">
        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-md ring-1 ring-white/25">
            <Sparkles className="h-5 w-5 text-white" />
          </span>
          <div>
            <span className="block text-lg font-extrabold tracking-tight">QuizForge</span>
            <span className="block text-xs text-indigo-200">AI Study & Assessment Studio</span>
          </div>
        </div>

        <div className="relative z-10 my-auto space-y-8 py-10">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-100 ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5" />
              Powered by Google Gemini
            </span>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">
              Master any subject faster with AI-crafted practice tests.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-indigo-100/90">
              Turn lecture PDFs, Word docs, or raw study notes into mixed-format timed quizzes,
              confidence-weighted diagnostics, and 3D flashcards.
            </p>
          </div>

          <div className="grid gap-3.5">
            {[
              {
                icon: FileCheck2,
                title: 'AI Document-to-Quiz Pipeline',
                desc: 'Ingests PDF, DOCX, TXT & MD in-memory with structured Gemini schema validation.',
              },
              {
                icon: ShieldCheck,
                title: 'Server-Side Anti-Cheat Grading',
                desc: 'Fisher-Yates shuffled options with answers stripped until submission.',
              },
              {
                icon: Layers,
                title: 'Metacognition & Flashcard Studio',
                desc: 'Confidence-weighted misconception detection, 3D flashcards, and study heatmaps.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl bg-white/10 p-4 backdrop-blur-sm ring-1 ring-white/15"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-indigo-100">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-white">{item.title}</h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-indigo-100/80">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-indigo-200/80">
          <span className="inline-flex items-center gap-1.5">
            <BarChart3 className="h-3.5 w-3.5" />
            Built with React, Express, MongoDB & @google/genai
          </span>
          <span>QuizForge</span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="relative flex flex-col justify-center bg-slate-50 px-5 py-10 transition-colors duration-200 dark:bg-slate-950 sm:px-10 lg:col-span-6">
        <div className="absolute right-5 top-5 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute UI sound effects' : 'Enable UI sound effects'}
            title={soundEnabled ? 'UI Sound Effects: On' : 'UI Sound Effects: Off'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-2xs transition-all duration-200 cursor-pointer ${
              soundEnabled
                ? 'border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                : 'border-slate-200 bg-white text-slate-400 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-slate-500'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              toggleTheme();
            }}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition-all duration-200 hover:bg-slate-100 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="mx-auto w-full max-w-md"
        >
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white">QuizForge</span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:p-8">
            {/* Mode Tabs */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-lg py-2 text-sm font-bold transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-lg py-2 text-sm font-bold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="mt-6">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {mode === 'login' ? 'Welcome back' : 'Start studying smarter'}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {mode === 'login'
                  ? 'Sign in to access your study dashboard, streaks, and saved quizzes.'
                  : 'Create your free student account to save quizzes and track your progress.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={isSubmitting || isGuestLoading}
                    placeholder="Alex Morgan"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSubmitting || isGuestLoading}
                  placeholder="you@university.edu"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting || isGuestLoading}
                    placeholder={
                      mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    By creating an account, you agree to QuizForge&apos;s{' '}
                    <Link
                      to="/terms"
                      className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Terms &amp; Conditions and Data Safeguard Policy
                    </Link>
                    .
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isGuestLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{mode === 'login' ? 'Signing in...' : 'Creating account...'}</span>
                  </>
                ) : (
                  <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
                )}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                or explore now
              </span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <button
              type="button"
              onClick={handleGuestLogin}
              disabled={isSubmitting || isGuestLoading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-bold text-indigo-700 transition-all duration-200 hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25 cursor-pointer"
            >
              {isGuestLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Preparing Demo Account...</span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  <span>Try Instant Demo Account</span>
                </>
              )}
            </button>
            <p className="mt-2.5 text-center text-xs text-slate-400 dark:text-slate-500">
              Pre-loaded with sample quizzes, attempts, flashcards & analytics.
            </p>
          </div>

          <div className="mt-5 text-center">
            <a
              href="#how-it-works"
              onClick={() => playSelect()}
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 transition-colors hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              <span>See How It Works &amp; FAQ ↓</span>
            </a>
          </div>
        </motion.div>
      </div>
    </div>

    <section
      id="how-it-works"
      className="border-t border-slate-200 bg-slate-50 px-4 py-14 transition-colors duration-200 dark:border-indigo-500/20 dark:bg-slate-950 sm:px-8 lg:px-12"
    >
      <div className="mx-auto max-w-6xl">
        <HowItWorksAndFaq />
      </div>
    </section>

    <footer className="border-t border-slate-200 bg-white px-4 py-8 text-xs text-slate-500 transition-colors duration-200 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-slate-400 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
          <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>QuizForge — AI Study &amp; Assessment Studio</span>
        </div>
        <nav className="flex flex-wrap items-center justify-center gap-5 font-semibold" aria-label="Footer Navigation">
          <Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-300">
            About Us
          </Link>
          <a href="#how-it-works" className="hover:text-indigo-600 dark:hover:text-indigo-300">
            How It Works &amp; FAQ
          </a>
          <Link to="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-300">
            Terms &amp; Privacy
          </Link>
          <Link to="/support" className="hover:text-indigo-600 dark:hover:text-indigo-300">
            Customer Support
          </Link>
        </nav>
      </div>
    </footer>
    <HelpSupportWidget />
    </>
  );
}
