import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Command,
  HelpCircle,
  History,
  Info,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Moon,
  PlusCircle,
  Search,
  ShieldCheck,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getQuizHistory } from '../api/quizApi.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { useSound } from '../context/SoundContext.jsx';

export default function CommandPalette({ isOpen, onClose, onOpenProfile, onOpenFlashcards }) {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound, playClick } = useSound();
  const [query, setQuery] = useState('');
  const [quizzes, setQuizzes] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIdx(0);
    setTimeout(() => inputRef.current?.focus(), 20);
    getQuizHistory()
      .then((data) => setQuizzes(data.quizzes || []))
      .catch(() => setQuizzes([]));
  }, [isOpen]);

  const actions = useMemo(() => {
    const baseCommands = [
      {
        id: 'nav-dashboard',
        group: 'Navigation',
        label: 'Go to Dashboard',
        icon: LayoutDashboard,
        run: () => navigate('/dashboard'),
      },
      {
        id: 'nav-create',
        group: 'Navigation',
        label: 'Create New Quiz',
        icon: PlusCircle,
        run: () => navigate('/create'),
      },
      {
        id: 'nav-daily',
        group: 'Navigation',
        label: 'Open Daily Due Queue',
        icon: Clock,
        run: () => navigate('/daily-review'),
      },
      {
        id: 'nav-misconceptions',
        group: 'Navigation',
        label: 'Open Misconception Bank',
        icon: AlertTriangle,
        run: () => navigate('/misconceptions'),
      },
      {
        id: 'nav-flashcards',
        group: 'Navigation',
        label: 'Open Flashcard Vault',
        icon: Layers,
        run: () => navigate('/flashcards'),
      },
      {
        id: 'nav-analytics',
        group: 'Navigation',
        label: 'Open Topic Analytics',
        icon: BarChart3,
        run: () => navigate('/analytics'),
      },
      {
        id: 'nav-history',
        group: 'Navigation',
        label: 'Open Quiz History',
        icon: History,
        run: () => navigate('/history'),
      },
      {
        id: 'nav-guide',
        group: 'Navigation',
        label: 'Open How It Works & FAQ',
        icon: HelpCircle,
        run: () => navigate('/guide'),
      },
      {
        id: 'nav-about',
        group: 'Navigation',
        label: 'About QuizForge',
        icon: Info,
        run: () => navigate('/about'),
      },
      {
        id: 'nav-support',
        group: 'Navigation',
        label: 'Customer Support & Help Center',
        icon: LifeBuoy,
        run: () => navigate('/support'),
      },
      {
        id: 'nav-terms',
        group: 'Navigation',
        label: 'Terms & Data Privacy Policy',
        icon: ShieldCheck,
        run: () => navigate('/terms'),
      },
      {
        id: 'act-theme',
        group: 'Actions',
        label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        icon: isDark ? Sun : Moon,
        run: () => toggleTheme(),
      },
      {
        id: 'act-sound',
        group: 'Actions',
        label: soundEnabled ? 'Mute UI Sound Effects' : 'Enable UI Sound Effects',
        icon: soundEnabled ? VolumeX : Volume2,
        run: () => toggleSound(),
      },
      {
        id: 'act-profile',
        group: 'Actions',
        label: 'Edit Profile & Avatar',
        icon: User,
        run: () => onOpenProfile && onOpenProfile(),
      },
    ];

    const quizCommands = quizzes.slice(0, 20).map((q) => ({
      id: `quiz-${q._id}`,
      group: 'Saved Quizzes',
      label: q.title,
      meta: `${q.questionCount} Qs · ${q.difficulty}`,
      icon: Layers,
      run: () => navigate(`/quiz/${q._id}`),
      secondaryAction: onOpenFlashcards ? () => onOpenFlashcards(q._id) : null,
    }));

    const all = [...baseCommands, ...quizCommands];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 12);
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.meta && item.meta.toLowerCase().includes(q))
    );
  }, [isDark, navigate, onOpenFlashcards, onOpenProfile, query, quizzes, toggleTheme]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((prev) => (actions.length ? (prev + 1) % actions.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((prev) =>
          actions.length ? (prev - 1 + actions.length) % actions.length : 0
        );
      } else if (e.key === 'Enter' && actions[activeIdx]) {
        e.preventDefault();
        actions[activeIdx].run();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions, activeIdx, isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 backdrop-blur-xs no-print sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
        >
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-indigo-500/25 dark:bg-slate-900"
          >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to view, search saved quizzes, or toggle theme..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <kbd className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {actions.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching commands or quizzes.
            </div>
          ) : (
            actions.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    if (item.id !== 'act-sound') playClick();
                    item.run();
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-500/20 dark:text-white'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate font-semibold">{item.label}</span>
                  </div>
                  <span className="shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                    {item.meta || item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-400 dark:border-slate-800 dark:bg-slate-950">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" />
            <span>↑↓ Navigate · ↵ Open</span>
          </span>
          <span>Ctrl + K</span>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
