import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import {
  ChevronDown,
  Flame,
  History,
  LayoutDashboard,
  LogOut,
  Moon,
  PlusCircle,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { UserAvatar } from './CartoonAvatars.jsx';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'QF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Navbar({ health }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const isReady = health?.database === 'connected';
  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all duration-200 ${
      isActive
        ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
    }`;

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur-md transition-colors duration-200 dark:border-indigo-500/20 dark:bg-slate-900/85">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <NavLink
          to="/dashboard"
          className="flex items-center gap-3 text-left transition-opacity hover:opacity-85"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
            <Sparkles className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              QuizForge
            </span>
            <span className="hidden sm:block text-xs font-medium text-slate-500 dark:text-slate-400">
              AI Study & Analytics Studio
            </span>
          </span>
        </NavLink>

        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Primary Navigation">
          <NavLink to="/dashboard" className={navLinkClass}>
            <LayoutDashboard className="h-4 w-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </NavLink>

          <NavLink to="/create" className={navLinkClass}>
            <PlusCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Create Quiz</span>
          </NavLink>

          <NavLink to="/history" className={navLinkClass}>
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">History</span>
          </NavLink>
        </nav>

        <div className="flex items-center gap-2">
          <div
            className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-indigo-500/20 dark:bg-slate-800/80 dark:text-slate-300"
            title={
              health
                ? `Database: ${health.database} | Gemini API: ${health.geminiConfigured ? 'Configured' : 'Not configured'}`
                : 'Checking API health'
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                !health ? 'bg-slate-400' : isReady ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>{!health ? 'Checking' : isReady ? 'Ready' : 'DB Offline'}</span>
          </div>

          {/* Persistent Light / Dark Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition-all duration-200 hover:bg-slate-100 hover:text-slate-900 dark:border-indigo-500/20 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-amber-300 cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-800 shadow-2xs transition-all duration-200 hover:bg-slate-50 dark:border-indigo-500/20 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <UserAvatar user={user} size="sm" />
                <span className="hidden md:inline max-w-[120px] truncate">{user.name}</span>
                {user.streak?.current > 0 && (
                  <span className="hidden sm:inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    <Flame className="h-3 w-3 text-amber-500" />
                    {user.streak.current}
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-indigo-500/20 dark:bg-slate-900">
                    <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {user.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
