import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Award,
  BookOpen,
  Check,
  Clock,
  Layers,
  Loader2,
  PlusCircle,
  RotateCcw,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { deleteQuiz, getQuizHistory, toggleQuizShare } from '../api/quizApi.js';

function formatDate(isoDate) {
  if (!isoDate) return '';
  return new Date(isoDate).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function HistoryList({ onOpenFlashcards, onError, onSummaryChange }) {
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sourceTypeFilter, setSourceTypeFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getQuizHistory({
        search,
        difficulty: difficultyFilter,
        sourceType: sourceTypeFilter,
      });
      setQuizzes(data.quizzes || []);
    } catch (err) {
      if (onError) onError(err.message || 'Could not load quiz history.');
    } finally {
      setIsLoading(false);
    }
  }, [search, difficultyFilter, sourceTypeFilter, onError]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHistory();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadHistory]);

  async function handleConfirmDelete(id) {
    setBusyId(id);
    try {
      await deleteQuiz(id);
      setQuizzes((prev) => prev.filter((q) => q._id !== id));
      if (onSummaryChange) onSummaryChange();
    } catch (err) {
      if (onError) onError(err.message || 'Failed to delete quiz.');
    } finally {
      setBusyId(null);
      setConfirmDeleteId(null);
    }
  }

  async function handleShareQuiz(quiz) {
    try {
      const nextPublic = quiz.isPublic ? true : true;
      const data = await toggleQuizShare(quiz._id, nextPublic);
      setQuizzes((prev) =>
        prev.map((q) =>
          q._id === quiz._id
            ? { ...q, isPublic: data.isPublic, shareSlug: data.shareSlug }
            : q
        )
      );
      if (data.shareSlug && navigator.clipboard) {
        await navigator.clipboard
          .writeText(`${window.location.origin}/share/${data.shareSlug}`)
          .catch(() => {});
      }
      setCopiedId(quiz._id);
      setTimeout(() => setCopiedId((prev) => (prev === quiz._id ? null : prev)), 2200);
    } catch (err) {
      if (onError) onError(err.message || 'Could not share quiz.');
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Quiz History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search, filter, study flashcards, or retake any of your saved quizzes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/create')}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition-all duration-200 hover:bg-indigo-700 cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>New Quiz</span>
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-indigo-500/20 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quizzes by title or topic tag..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-bold text-slate-500 dark:text-slate-400">
              Source:
            </span>
            {[
              { id: '', label: 'All' },
              { id: 'topic', label: 'Topic' },
              { id: 'notes', label: 'Notes' },
              { id: 'file', label: 'File' },
            ].map((opt) => (
              <button
                key={opt.id || 'all-src'}
                type="button"
                onClick={() => setSourceTypeFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  sourceTypeFilter === opt.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-bold text-slate-500 dark:text-slate-400">
              Difficulty:
            </span>
            {[
              { id: '', label: 'All' },
              { id: 'easy', label: 'Easy' },
              { id: 'medium', label: 'Medium' },
              { id: 'hard', label: 'Hard' },
            ].map((opt) => (
              <button
                key={opt.id || 'all-diff'}
                type="button"
                onClick={() => setDifficultyFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  difficultyFilter === opt.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-indigo-500/20 dark:bg-slate-900">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" />
          <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
            Loading saved quizzes...
          </p>
        </div>
      ) : quizzes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-indigo-500/20 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            <BookOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            No quizzes found
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {search || difficultyFilter || sourceTypeFilter
              ? 'Try clearing your search or filter selections.'
              : 'Generate your first study quiz from a topic, notes, or document.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/create')}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Create Quiz</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((quiz) => {
            const isConfirming = confirmDeleteId === quiz._id;
            const isDeleting = busyId === quiz._id;

            return (
              <article
                key={quiz._id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-indigo-500/20 dark:bg-slate-900"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700 capitalize dark:bg-indigo-500/15 dark:text-indigo-300">
                      {quiz.sourceType}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 capitalize ${
                        quiz.difficulty === 'easy'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : quiz.difficulty === 'hard'
                            ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      }`}
                    >
                      {quiz.difficulty}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {quiz.questionCount} Qs
                    </span>
                    {quiz.questionMode && quiz.questionMode !== 'mcq' && (
                      <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                        {quiz.questionMode === 'true_false'
                          ? 'True / False'
                          : quiz.questionMode === 'fill_blank'
                            ? 'Fill Blank'
                            : 'Mixed'}
                      </span>
                    )}
                    {quiz.timeLimitMinutes > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <Clock className="h-3 w-3" />
                        {quiz.timeLimitMinutes}m
                      </span>
                    )}
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                    {quiz.title}
                  </h3>

                  {quiz.tags && quiz.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {quiz.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Created {formatDate(quiz.createdAt)}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-950">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Attempts:{' '}
                      <span className="font-mono text-slate-900 dark:text-white">
                        {quiz.attemptCount}
                      </span>
                    </span>
                    {quiz.bestScore !== null && quiz.bestScore !== undefined ? (
                      <span className="inline-flex items-center gap-1 font-bold text-indigo-700 dark:text-indigo-300">
                        <Award className="h-3.5 w-3.5" />
                        Best Score: {quiz.bestScore}%
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">
                        Not attempted yet
                      </span>
                    )}
                  </div>

                  {isConfirming ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-red-600 dark:text-red-400">
                        Delete this quiz?
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(quiz._id)}
                          disabled={isDeleting}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
                        >
                          {isDeleting ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/quiz/${quiz._id}`)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-indigo-700 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{quiz.attemptCount > 0 ? 'Retake' : 'Start'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenFlashcards(quiz._id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>Flashcards</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShareQuiz(quiz)}
                        title={
                          quiz.isPublic && quiz.shareSlug
                            ? `Copy public link (/share/${quiz.shareSlug})`
                            : 'Create shareable public link'
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {copiedId === quiz._id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Share2 className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(quiz._id)}
                        aria-label={`Delete ${quiz.title}`}
                        className="inline-flex items-center rounded-xl border border-slate-200 p-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
