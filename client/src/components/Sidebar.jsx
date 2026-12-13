import { useLocation, useNavigate } from 'react-router';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Flame,
  HelpCircle,
  History,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Moon,
  Pencil,
  PlusCircle,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useSound } from '../context/SoundContext.jsx';
import { UserAvatar } from './CartoonAvatars.jsx';

const PRESET_COUNTS = [5, 10, 15, 25, 50, 100, 120];

export default function Sidebar({
  summary,
  health,
  onOpenProfile,
  onOpenCommandPalette,
  onCloseMobile,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { preferences, updatePreference } = usePreferences();
  const { soundEnabled, toggleSound, playClick } = useSound();

  const streakCount = summary?.studyStreak ?? user?.streak?.current ?? 0;
  const dueCount = summary?.dueReviewCount ?? 0;
  const misconceptionTotal = summary?.misconceptionTotal ?? 0;
  const totalQuizzes = summary?.totalQuizzes ?? 0;
  const isDbReady = health?.database === 'connected';

  const navRows = [
    {
      path: '/dashboard',
      label: 'Dashboard',
      sub: 'Overview',
      icon: LayoutDashboard,
      metric: `🔥 ${streakCount}`,
      metricCls:
        'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    },
    {
      path: '/create',
      label: 'Create Quiz',
      sub: 'AI Studio',
      icon: PlusCircle,
      metric: 'New',
      metricCls:
        'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
    },
    {
      path: '/daily-review',
      label: 'Daily Due Queue',
      sub: 'Spaced Review',
      icon: Clock,
      metric: `${dueCount} Due`,
      metricCls:
        dueCount > 0
          ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    },
    {
      path: '/misconceptions',
      label: 'Misconception Bank',
      sub: 'High-Conf Traps',
      icon: AlertTriangle,
      metric: String(misconceptionTotal),
      metricCls:
        misconceptionTotal > 0
          ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    },
    {
      path: '/flashcards',
      label: 'Flashcard Vault',
      sub: 'Active Recall',
      icon: Layers,
      metric: 'Decks',
      metricCls:
        'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    },
    {
      path: '/analytics',
      label: 'Topic Analytics',
      sub: 'Mastery Table',
      icon: BarChart3,
      metric: 'Tags',
      metricCls:
        'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    },
    {
      path: '/history',
      label: 'Quiz History',
      sub: 'All Attempts',
      icon: History,
      metric: `${totalQuizzes} Saved`,
      metricCls:
        'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    },
    {
      path: '/guide',
      label: 'How It Works & FAQ',
      sub: 'Platform Guide',
      icon: HelpCircle,
      metric: 'Guide',
      metricCls:
        'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
    },
    {
      path: '/support',
      label: 'Customer Support',
      sub: 'Help & Tickets',
      icon: LifeBuoy,
      metric: 'Help',
      metricCls:
        'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    },
  ];

  function handleNavigate(path) {
    playClick();
    navigate(path);
    if (onCloseMobile) onCloseMobile();
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <aside className="flex h-full w-72 flex-col border-r border-slate-200 bg-white transition-colors duration-200 dark:border-indigo-500/20 dark:bg-slate-900">
      {/* Top Brand Header + Clickable User Profile Card */}
      <div className="border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleNavigate('/dashboard')}
            className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-85 cursor-pointer"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                QuizForge
              </span>
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    !health ? 'bg-slate-400' : isDbReady ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {!health ? 'Connecting' : isDbReady ? 'Ready' : 'DB Offline'}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute UI sound effects' : 'Enable UI sound effects'}
              title={soundEnabled ? 'UI Sound Effects: On' : 'UI Sound Effects: Off'}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                soundEnabled
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'border-slate-200 bg-slate-50 text-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500'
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
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 dark:border-indigo-500/20 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation drawer"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {user && (
          <button
            type="button"
            onClick={() => {
              if (onOpenProfile) onOpenProfile();
              if (onCloseMobile) onCloseMobile();
            }}
            title="Edit profile, domain, and avatar"
            className="group mt-3.5 flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 text-left transition-all hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-indigo-500/15 dark:bg-slate-950/70 dark:hover:border-indigo-400/40 dark:hover:bg-slate-800/80 cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <UserAvatar user={user} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {user.name}
                </p>
                <p className="truncate text-[10px] font-medium text-indigo-600 dark:text-indigo-400">
                  {user.domain || 'Computer Science & Engineering'}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                <Flame className="h-2.5 w-2.5 text-amber-500" />
                {streakCount}
              </span>
              <Pencil className="h-3.5 w-3.5 text-slate-400 transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300" />
            </div>
          </button>
        )}
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={() => {
              onOpenCommandPalette();
              if (onCloseMobile) onCloseMobile();
            }}
            className="mt-2.5 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:border-indigo-300 hover:text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-indigo-500/40 dark:hover:text-slate-200 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>Quick Command...</span>
            </span>
            <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
              Ctrl K
            </kbd>
          </button>
        )}
      </div>

      {/* Middle Table-Structured Navigation */}
      <div className="flex-1 overflow-y-auto py-3">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:text-slate-500">
              <th className="px-4 py-2">Function</th>
              <th className="px-3 py-2 text-right">Metric</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100/80 dark:divide-slate-800/60">
            {navRows.map((row) => {
              const Icon = row.icon;
              const isActive = location.pathname === row.path;
              return (
                <tr
                  key={row.path}
                  onClick={() => handleNavigate(row.path)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNavigate(row.path);
                    }
                  }}
                  className={`group cursor-pointer transition-all duration-150 ${
                    isActive
                      ? 'border-l-4 border-indigo-600 bg-indigo-50/80 dark:border-indigo-400 dark:bg-indigo-950/50'
                      : 'border-l-4 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                        }`}
                      />
                      <div className="min-w-0">
                        <span
                          className={`block text-xs font-bold leading-tight ${
                            isActive
                              ? 'text-indigo-900 dark:text-white'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {row.label}
                        </span>
                        <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500">
                          {row.sub}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right align-middle">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-mono font-bold ${row.metricCls}`}
                    >
                      {row.metric}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bottom Default Quiz Preferences & Logout */}
      <div className="border-t border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
        <div className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <SlidersHorizontal className="h-3 w-3 text-indigo-500" />
          <span>Default Quiz Preferences</span>
        </div>

        <table className="w-full border-collapse text-[11px]">
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
            <tr>
              <td className="py-1.5 font-semibold text-slate-600 dark:text-slate-400">Format</td>
              <td className="py-1.5 text-right">
                <select
                  aria-label="Default quiz format"
                  value={preferences.questionMode}
                  onChange={(e) => updatePreference('questionMode', e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="mcq">MCQ Only</option>
                  <option value="true_false">True / False</option>
                  <option value="fill_blank">Fill in the Blanks</option>
                  <option value="mixed">Mixed Formats</option>
                </select>
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-semibold text-slate-600 dark:text-slate-400">
                Difficulty
              </td>
              <td className="py-1.5 text-right">
                <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  {[
                    { id: 'easy', label: 'Easy' },
                    { id: 'medium', label: 'Med' },
                    { id: 'hard', label: 'Hard' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updatePreference('difficulty', opt.id)}
                      className={`rounded px-1.5 py-0.5 font-bold transition-colors cursor-pointer ${
                        preferences.difficulty === opt.id
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-semibold text-slate-600 dark:text-slate-400">
                Questions
              </td>
              <td className="py-1.5 text-right">
                <div className="inline-flex items-center gap-1">
                  <select
                    aria-label="Preset question count"
                    value={
                      PRESET_COUNTS.includes(preferences.numQuestions)
                        ? String(preferences.numQuestions)
                        : 'custom'
                    }
                    onChange={(e) => {
                      if (e.target.value !== 'custom') {
                        updatePreference('numQuestions', Number(e.target.value));
                      }
                    }}
                    className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-mono font-bold text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {PRESET_COUNTS.map((cnt) => (
                      <option key={cnt} value={cnt}>
                        {cnt}
                      </option>
                    ))}
                    {!PRESET_COUNTS.includes(preferences.numQuestions) && (
                      <option value="custom">Custom</option>
                    )}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    aria-label="Custom default question count"
                    value={preferences.numQuestions}
                    onChange={(e) => updatePreference('numQuestions', e.target.value)}
                    className="w-12 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-center text-[11px] font-mono font-bold text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="mt-3 flex items-center justify-between gap-1 border-t border-slate-200/70 pt-2.5 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <button
            type="button"
            onClick={() => handleNavigate('/about')}
            className={`hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer ${
              location.pathname === '/about' ? 'text-indigo-600 dark:text-indigo-300 font-bold' : ''
            }`}
          >
            About Us
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => handleNavigate('/support')}
            className={`hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer ${
              location.pathname === '/support' ? 'text-indigo-600 dark:text-indigo-300 font-bold' : ''
            }`}
          >
            Support &amp; Help
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => handleNavigate('/terms')}
            className={`hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer ${
              location.pathname === '/terms' ? 'text-indigo-600 dark:text-indigo-300 font-bold' : ''
            }`}
          >
            Terms &amp; Privacy
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-red-600 transition-colors hover:bg-red-50 dark:border-slate-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-500/15 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
