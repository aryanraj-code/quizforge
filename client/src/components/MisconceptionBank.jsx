import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  Search,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { getMisconceptions, startMisconceptionDrill } from '../api/quizApi.js';

function formatWrongAnswer(item) {
  if (item.type === 'fill_blank') {
    return String(item.userAnswer || '').trim() || 'No answer';
  }
  if (Number.isInteger(item.userAnswer) && item.userAnswer >= 0) {
    return item.options?.[item.userAnswer] || `Option ${item.userAnswer + 1}`;
  }
  return 'Unanswered';
}

function formatCorrectAnswer(item) {
  if (item.type === 'fill_blank') {
    return (item.acceptedAnswers || []).join(' / ');
  }
  return item.options?.[item.correctIndex] || '';
}

export default function MisconceptionBank({ onError, onSummaryChange }) {
  const navigate = useNavigate();
  const [misconceptions, setMisconceptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isStartingDrill, setIsStartingDrill] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    getMisconceptions()
      .then((data) => {
        if (active) setMisconceptions(data.misconceptions || []);
      })
      .catch((err) => {
        if (active && onError) onError(err.message || 'Could not load misconceptions.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onError]);

  const filtered = misconceptions.filter((item) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      item.question.toLowerCase().includes(q) ||
      item.quizTitle.toLowerCase().includes(q) ||
      item.explanation.toLowerCase().includes(q)
    );
  });

  async function handleStartDrill() {
    onError('');
    setIsStartingDrill(true);
    try {
      const data = await startMisconceptionDrill();
      if (onSummaryChange) onSummaryChange();
      navigate(`/quiz/${data.quiz._id}`, { state: { quiz: data.quiz } });
    } catch (err) {
      onError(err.message || 'Could not start remediation drill.');
    } finally {
      setIsStartingDrill(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/70 p-6 dark:border-rose-500/25 dark:bg-rose-950/20 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-extrabold text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            High-Confidence Misconception Bank
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Eliminate your blind spots
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            These are questions where you marked <strong>Certain (High)</strong> confidence on
            your latest attempt, yet got the answer wrong. Drill them directly to lock in the right
            mental model.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartDrill}
          disabled={isStartingDrill || misconceptions.length === 0}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isStartingDrill ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Target className="h-4 w-4" />
          )}
          <span>🎯 Start Remediation Drill</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search trapped questions, source quizzes, or explanations..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
        />
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 dark:border-indigo-500/20 dark:bg-slate-900">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" />
          <p className="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">
            Scanning latest attempts for misconceptions...
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-indigo-500/20 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            {search ? 'No matching misconceptions' : 'Zero High-Confidence Misconceptions'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {search
              ? 'Try clearing your search query.'
              : 'Great metacognition! None of your latest attempts contain high-confidence mistakes.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <th className="px-4 py-3">Question</th>
                  <th className="px-4 py-3">Source Quiz</th>
                  <th className="px-4 py-3">Your Wrong Answer</th>
                  <th className="px-4 py-3">Correct Answer</th>
                  <th className="px-4 py-3 text-right">Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
                {filtered.map((item) => {
                  const rowKey = `${item.quizId}-${item.questionId}`;
                  const isExpanded = expandedId === rowKey;
                  return (
                    <>
                      <tr
                        key={rowKey}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="max-w-xs px-4 py-3.5 font-semibold text-slate-900 dark:text-white">
                          {item.question}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                          {item.quizTitle}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                            {formatWrongAnswer(item)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            {formatCorrectAnswer(item)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : rowKey)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-300 dark:hover:bg-indigo-500/15 cursor-pointer"
                          >
                            <span>{isExpanded ? 'Hide' : 'View'}</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${rowKey}-exp`} className="bg-slate-50/80 dark:bg-slate-950/70">
                          <td colSpan={5} className="px-4 py-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            <span className="font-extrabold text-slate-900 dark:text-white">
                              AI Explanation:{' '}
                            </span>
                            {item.explanation}
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
