import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  FileText,
  Flame,
  Layers,
  Lightbulb,
  Play,
  PlusCircle,
  Target,
  UploadCloud,
} from 'lucide-react';
import { getQuizStats } from '../api/quizApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSound } from '../context/SoundContext.jsx';
import { UserAvatar } from './CartoonAvatars.jsx';

function build12WeekHeatmap(recentTrend = []) {
  const countsByDay = new Map();
  for (const item of recentTrend) {
    if (!item?.submittedAt) continue;
    const d = new Date(item.submittedAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = d.toISOString().slice(0, 10);
    countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
  }

  const totalDays = 12 * 7; // 84 days
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const cells = [];
  for (let i = totalDays - 1; i >= 0; i -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    const key = day.toISOString().slice(0, 10);
    const count = countsByDay.get(key) || 0;
    cells.push({
      key,
      label: day.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      count,
    });
  }

  // Group into 12 columns (weeks) of 7 days
  const weeks = [];
  for (let w = 0; w < 12; w += 1) {
    weeks.push(cells.slice(w * 7, w * 7 + 7));
  }
  return weeks;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-slate-200 bg-white p-5 dark:border-indigo-500/20 dark:bg-slate-900"
          >
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-5 h-7 w-16 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-64 rounded-2xl border border-slate-200 bg-white p-6 dark:border-indigo-500/20 dark:bg-slate-900 lg:col-span-6" />
        <div className="h-64 rounded-2xl border border-slate-200 bg-white p-6 dark:border-indigo-500/20 dark:bg-slate-900 lg:col-span-6" />
      </div>
      <div className="h-56 rounded-2xl border border-slate-200 bg-white p-6 dark:border-indigo-500/20 dark:bg-slate-900" />
    </div>
  );
}

export default function Dashboard({ onOpenFlashcards, onError }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { playClick } = useSound();
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    getQuizStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active && onError) onError(err.message || 'Could not load dashboard stats.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onError]);

  const streakCount = stats?.studyStreak ?? user?.streak?.current ?? 0;
  const recentTrend = stats?.recentTrend || [];
  const recentQuizzes = stats?.recentQuizzes || [];

  const heatmapWeeks = useMemo(() => build12WeekHeatmap(recentTrend), [recentTrend]);

  return (
    <section className="space-y-6">
      {/* Welcome Hero */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <UserAvatar user={user} size="lg" className="hidden sm:inline-flex" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                {streakCount} Day Streak
              </span>
              {user?.domain && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {user.domain}
                </span>
              )}
              {stats?.bestTopic && (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <Award className="h-3.5 w-3.5" />
                  Top Subject: {stats.bestTopic}
                </span>
              )}
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Welcome back, {user?.name || 'Student'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Track your study momentum, review recent scores, or launch a new AI quiz.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/create')}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-indigo-500/20 transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Create New Quiz</span>
        </button>
      </div>

      {/* Quick-Launch Action Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            title: 'Quiz from Topic',
            desc: 'Generate instant practice from any concept',
            icon: Lightbulb,
            state: { sourceType: 'topic' },
            color: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
          },
          {
            title: 'Paste Lecture Notes',
            desc: 'Turn summaries into mixed-format questions',
            icon: FileText,
            state: { sourceType: 'notes' },
            color: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
          },
          {
            title: 'Upload PDF / DOCX',
            desc: 'Ingest slides or readings up to 5 MB',
            icon: UploadCloud,
            state: { sourceType: 'file' },
            color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
          },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.title}
              type="button"
              onClick={() => navigate('/create', { state: action.state })}
              className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-indigo-500/20 dark:bg-slate-900 dark:hover:border-indigo-400/50 cursor-pointer"
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${action.color}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300">
                  {action.title}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {action.desc}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-500" />
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* 4 KPI Stat Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Quizzes Created',
                value: stats?.totalQuizzes ?? 0,
                icon: BookOpen,
                accent: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
              },
              {
                label: 'Total Attempts',
                value: stats?.totalAttempts ?? 0,
                icon: Target,
                accent: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
              },
              {
                label: 'Average Accuracy',
                value: `${stats?.averageScore ?? 0}%`,
                icon: BarChart3,
                accent:
                  'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
              },
              {
                label: 'Questions Mastered',
                value: stats?.questionsMastered ?? 0,
                icon: CheckCircle2,
                accent: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
              },
            ].map((kpi, idx) => {
              const Icon = kpi.icon;
              return (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: idx * 0.05 }}
                  whileHover={{ y: -2 }}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors duration-200 dark:border-indigo-500/20 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </span>
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${kpi.accent}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                    {kpi.value}
                  </p>
                </motion.div>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* 12-Week Study Activity Heatmap */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    12-Week Study Activity
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Daily quiz completions across the last 84 days
                  </p>
                </div>
                <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>

              <div className="mt-5 overflow-x-auto pb-1">
                <div className="grid grid-flow-col grid-cols-12 gap-1.5 min-w-[260px]">
                  {heatmapWeeks.map((week, wIdx) => (
                    <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                      {week.map((cell) => {
                        const intensity =
                          cell.count >= 3
                            ? 'bg-indigo-600 dark:bg-indigo-400'
                            : cell.count === 2
                              ? 'bg-indigo-500 dark:bg-indigo-500'
                              : cell.count === 1
                                ? 'bg-indigo-300 dark:bg-indigo-600/80'
                                : 'bg-slate-100 dark:bg-slate-800';
                        return (
                          <div
                            key={cell.key}
                            title={`${cell.label}: ${cell.count} ${cell.count === 1 ? 'attempt' : 'attempts'}`}
                            className={`h-3.5 w-full rounded-[4px] transition-colors duration-200 ${intensity}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                <span>12 weeks ago</span>
                <div className="flex items-center gap-1">
                  <span>Less</span>
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-slate-100 dark:bg-slate-800" />
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-300 dark:bg-indigo-600/80" />
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-500" />
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-600 dark:bg-indigo-400" />
                  <span>More</span>
                </div>
                <span>Today</span>
              </div>
            </div>

            {/* Score Trend Chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Score Trend
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Last {recentTrend.length || 7} quiz attempts
                  </p>
                </div>
                <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>

              {recentTrend.length === 0 ? (
                <div className="mt-5 flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Complete a quiz to visualize your accuracy trend.
                  </p>
                </div>
              ) : (
                <div className="mt-5">
                  <div className="flex h-40 items-end gap-2.5 border-b border-slate-200 pb-2 dark:border-slate-800">
                    {recentTrend.map((point, idx) => {
                      const heightPct = Math.max(point.percentage, 8);
                      const barColor =
                        point.percentage >= 80
                          ? 'bg-emerald-500'
                          : point.percentage >= 50
                            ? 'bg-indigo-500'
                            : 'bg-amber-500';
                      return (
                        <div
                          key={`${point.quizId}-${idx}`}
                          className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                          title={`${point.quizTitle}: ${point.percentage}% (${point.score}/${point.totalQuestions})`}
                        >
                          <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                            {point.percentage}%
                          </span>
                          <div
                            className={`w-full max-w-[34px] rounded-t-lg transition-all duration-200 ${barColor} group-hover:opacity-85`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex gap-2.5">
                    {recentTrend.map((point, idx) => (
                      <div
                        key={`lbl-${idx}`}
                        className="flex-1 truncate text-center text-[10px] font-medium text-slate-400 dark:text-slate-500"
                        title={point.quizTitle}
                      >
                        {new Date(point.submittedAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recent Quizzes */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Recent Quizzes
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Jump back in or study with flashcards
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/history')}
                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {recentQuizzes.length === 0 ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-800 dark:bg-slate-950">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No quizzes created yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Generate your first quiz from a topic, study notes, or PDF/DOCX file.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/create')}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>Create Quiz</span>
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {recentQuizzes.map((quiz) => (
                  <div
                    key={quiz._id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-all duration-200 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-indigo-500/40 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700 capitalize dark:bg-indigo-500/15 dark:text-indigo-300">
                          {quiz.sourceType}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-slate-600 ring-1 ring-slate-200 capitalize dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                          {quiz.difficulty}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {quiz.questionCount} Qs
                        </span>
                        {quiz.bestScore !== null && (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Best: {quiz.bestScore}%
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900 dark:text-white">
                        {quiz.title}
                      </h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenFlashcards(quiz._id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>Flashcards</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/quiz/${quiz._id}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-indigo-700 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>{quiz.attemptCount > 0 ? 'Retake' : 'Take Quiz'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
