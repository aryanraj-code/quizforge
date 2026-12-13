import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Menu, Moon, Search, Sparkles, Sun, Volume2, VolumeX, X } from 'lucide-react';
import { checkHealth, getFlashcards, getSidebarSummary } from '../api/quizApi.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { useSound } from '../context/SoundContext.jsx';
import Sidebar from './Sidebar.jsx';
import FlashcardModal from './FlashcardModal.jsx';
import ProfileSettingsModal from './ProfileSettingsModal.jsx';
import CommandPalette from './CommandPalette.jsx';
import MobileBottomNav from './MobileBottomNav.jsx';
import HelpSupportWidget from './HelpSupportWidget.jsx';

export default function AppLayout({
  children,
  error,
  onError,
  onClearError,
  refreshTrigger,
}) {
  const { isDark, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound, playClick } = useSound();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [health, setHealth] = useState(null);
  const [summary, setSummary] = useState(null);

  const [flashcardOpen, setFlashcardOpen] = useState(false);
  const [flashcardLoading, setFlashcardLoading] = useState(false);
  const [flashcardDeck, setFlashcardDeck] = useState(null);

  const refreshSummary = useCallback(() => {
    getSidebarSummary()
      .then(setSummary)
      .catch(() => {});
  }, []);

  useEffect(() => {
    checkHealth()
      .then(setHealth)
      .catch(() => setHealth({ status: 'unreachable', database: 'disconnected' }));
  }, []);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary, refreshTrigger]);

  // Global Ctrl+K / Cmd+K Command Palette shortcut
  useEffect(() => {
    function handleGlobalKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  const handleOpenFlashcards = useCallback(
    async (quizId) => {
      onClearError();
      setFlashcardOpen(true);
      setFlashcardLoading(true);
      setFlashcardDeck(null);
      try {
        const deck = await getFlashcards(quizId);
        setFlashcardDeck(deck);
      } catch (err) {
        setFlashcardOpen(false);
        if (onError) onError(err.message || 'Could not load flashcards.');
      } finally {
        setFlashcardLoading(false);
      }
    },
    [onClearError, onError]
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Fixed/Sticky Left Sidebar */}
      <div className="hidden lg:block lg:w-72 lg:shrink-0 no-print">
        <div className="fixed inset-y-0 left-0 z-30 w-72">
          <Sidebar
            summary={summary}
            health={health}
            onOpenProfile={() => setProfileOpen(true)}
            onOpenCommandPalette={() => setPaletteOpen(true)}
          />
        </div>
      </div>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative z-10 h-full w-72 shadow-2xl"
            >
              <Sidebar
                summary={summary}
                health={health}
                onOpenProfile={() => setProfileOpen(true)}
                onOpenCommandPalette={() => setPaletteOpen(true)}
                onCloseMobile={() => setMobileOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md dark:border-indigo-500/20 dark:bg-slate-900/90 lg:hidden no-print">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
              QuizForge
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playClick();
                setPaletteOpen(true);
              }}
              aria-label="Open Command Palette"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute UI sound effects' : 'Enable UI sound effects'}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                soundEnabled
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-500'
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
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-7 sm:px-6 lg:px-8 lg:pb-8">
          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200 no-print"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={onClearError}
                aria-label="Dismiss error"
                className="rounded p-0.5 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-500/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {typeof children === 'function'
            ? children({ handleOpenFlashcards, refreshSummary })
            : children}
        </main>
      </div>

      <MobileBottomNav summary={summary} />

      {flashcardOpen && (
        <FlashcardModal
          deck={flashcardDeck}
          isLoading={flashcardLoading}
          onClose={() => setFlashcardOpen(false)}
        />
      )}

      <ProfileSettingsModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
      />

      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenFlashcards={handleOpenFlashcards}
      />

      <HelpSupportWidget />
    </div>
  );
}
