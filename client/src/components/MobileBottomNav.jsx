import { NavLink } from 'react-router';
import {
  AlertTriangle,
  Clock,
  History,
  LayoutDashboard,
  PlusCircle,
} from 'lucide-react';

export default function MobileBottomNav({ summary }) {
  const dueCount = summary?.dueReviewCount ?? 0;
  const misconceptionTotal = summary?.misconceptionTotal ?? 0;

  const tabs = [
    { to: '/dashboard', label: 'Home', icon: LayoutDashboard, badge: 0 },
    { to: '/create', label: 'Create', icon: PlusCircle, badge: 0 },
    { to: '/daily-review', label: 'Review', icon: Clock, badge: dueCount },
    { to: '/misconceptions', label: 'Traps', icon: AlertTriangle, badge: misconceptionTotal },
    { to: '/history', label: 'History', icon: History, badge: 0 },
  ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-indigo-500/20 dark:bg-slate-900/95 lg:hidden no-print"
    >
      <div className="grid grid-cols-5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold transition-colors ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`
              }
            >
              <div className="relative">
                <Icon className="h-4 w-4" />
                {tab.badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-mono font-bold text-white">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
