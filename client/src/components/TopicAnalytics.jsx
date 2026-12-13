import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpDown, BarChart3, Loader2, Sparkles } from 'lucide-react';
import { getTopicAnalytics } from '../api/quizApi.js';

export default function TopicAnalytics({ onError }) {
  const navigate = useNavigate();
  const [topics, setTopics] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortKey, setSortKey] = useState('averageAccuracy');
  const [sortAsc, setSortAsc] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    getTopicAnalytics()
      .then((data) => {
        if (active) setTopics(data.topics || []);
      })
      .catch((err) => {
        if (active && onError) onError(err.message || 'Could not load topic analytics.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onError]);

  function handleSort(key) {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'averageAccuracy' || key === 'tag');
    }
  }

  const sortedTopics = useMemo(() => {
    const copy = [...topics];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'tag') {
        cmp = a.tag.localeCompare(b.tag);
      } else {
        cmp = (a[sortKey] ?? 0) - (b[sortKey] ?? 0);
      }
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [topics, sortKey, sortAsc]);

  return (
    <section className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
          <BarChart3 className="h-3.5 w-3.5" />
          Topic Mastery Breakdown
        </span>
        <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Identify weak topics at a glance
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Aggregated accuracy and high-confidence misconceptions across all your quiz tags, sorted
          so the topics needing the most attention appear first.
        </p>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 dark:border-indigo-500/20 dark:bg-slate-900">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" />
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Aggregating topic mastery...
          </p>
        </div>
      ) : sortedTopics.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-indigo-500/20 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No topic tags recorded yet.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Generate and complete a quiz to build your topic mastery breakdown.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('tag')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <span>Topic Tag</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('attemptsCount')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <span>Attempts</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('averageAccuracy')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <span>Accuracy</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('misconceptions')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <span>Misconceptions</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
                {sortedTopics.map((row) => {
                  const barColor =
                    row.averageAccuracy >= 80
                      ? 'bg-emerald-500'
                      : row.averageAccuracy >= 50
                        ? 'bg-amber-500'
                        : 'bg-rose-500';
                  return (
                    <tr
                      key={row.tag}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white">
                        #{row.tag}
                        <span className="ml-2 text-xs font-normal text-slate-400">
                          ({row.quizzesCount} {row.quizzesCount === 1 ? 'quiz' : 'quizzes'})
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                        {row.attemptsCount}
                      </td>
                      <td className="min-w-[180px] px-4 py-3.5">
                        {row.hasAttempts ? (
                          <div className="flex items-center gap-2.5">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${row.averageAccuracy}%` }}
                              />
                            </div>
                            <span className="w-10 text-right font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                              {row.averageAccuracy}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No attempts yet</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-mono font-bold ${
                            row.misconceptions > 0
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {row.misconceptions}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            navigate('/create', {
                              state: { sourceType: 'topic', topic: row.tag },
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25 cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Practice</span>
                        </button>
                      </td>
                    </tr>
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
