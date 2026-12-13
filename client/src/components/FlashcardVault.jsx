import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Layers, Loader2, PlusCircle, Search } from 'lucide-react';
import { getQuizHistory } from '../api/quizApi.js';

export default function FlashcardVault({ onOpenFlashcards, onError }) {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    getQuizHistory({ search })
      .then((data) => {
        if (active) setQuizzes(data.quizzes || []);
      })
      .catch((err) => {
        if (active && onError) onError(err.message || 'Could not load flashcard vault.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, onError]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Layers className="h-3.5 w-3.5" />
            Flashcard Vault
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Active-Recall Flashcard Decks
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Every saved quiz automatically converts into a 3D-flip flashcard deck with AI
            explanations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/create')}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>New Deck</span>
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search flashcard decks by title or tag..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
        />
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 dark:border-indigo-500/20 dark:bg-slate-900">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" />
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading decks...</p>
        </div>
      ) : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-indigo-500/20 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No flashcard decks available yet.
          </p>
          <button
            type="button"
            onClick={() => navigate('/create')}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Generate a Quiz First</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((quiz) => (
            <button
              key={quiz._id}
              type="button"
              onClick={() => onOpenFlashcards(quiz._id)}
              className="group flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-indigo-500/20 dark:bg-slate-900 dark:hover:border-indigo-400/50 cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    {quiz.questionCount} Cards
                  </span>
                  <span className="text-xs font-semibold capitalize text-slate-400">
                    {quiz.difficulty}
                  </span>
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300">
                  {quiz.title}
                </h2>
                {quiz.tags && quiz.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {quiz.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <Layers className="h-3.5 w-3.5" />
                <span>Open 3D Flashcards</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
