import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  PlusCircle,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { getDailyReview, gradeDailyReview } from '../api/quizApi.js';
import { useSound } from '../context/SoundContext.jsx';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export default function DailyReviewSession({ onError, onSummaryChange }) {
  const navigate = useNavigate();
  const { playSelect, playClick, playCorrect, playWrong } = useSound();

  const [items, setItems] = useState([]);
  const [totalDue, setTotalDue] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [isGrading, setIsGrading] = useState(false);
  const [gradedResult, setGradedResult] = useState(null);
  const [sessionStats, setSessionStats] = useState({ completed: 0, correct: 0 });

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    setCurrentIndex(0);
    setGradedResult(null);
    setSessionStats({ completed: 0, correct: 0 });
    try {
      const data = await getDailyReview();
      const loadedItems = data.items || [];
      setItems(loadedItems);
      setTotalDue(data.totalDue ?? loadedItems.length);
      if (loadedItems[0]) {
        setAnswer(loadedItems[0].type === 'fill_blank' ? '' : -1);
      }
    } catch (err) {
      if (onError) onError(err.message || 'Could not load daily review queue.');
    } finally {
      setIsLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const currentItem = items[currentIndex];
  const isFinished = !isLoading && items.length > 0 && currentIndex >= items.length;

  async function handleCheckAnswer(overrideAnswer) {
    if (!currentItem || isGrading || gradedResult) return;
    const valueToSend = overrideAnswer !== undefined ? overrideAnswer : answer;

    onError('');
    setIsGrading(true);
    try {
      const data = await gradeDailyReview({
        quizId: currentItem.quizId,
        questionId: currentItem.questionId,
        userAnswer: valueToSend,
      });
      const res = data.result;
      setGradedResult(res);
      if (res.isCorrect) {
        playCorrect();
      } else {
        playWrong();
      }
      setSessionStats((prev) => ({
        completed: prev.completed + 1,
        correct: prev.correct + (res.isCorrect ? 1 : 0),
      }));
      if (onSummaryChange) onSummaryChange();
    } catch (err) {
      onError(err.message || 'Failed to grade answer.');
    } finally {
      setIsGrading(false);
    }
  }

  function handleNext() {
    playClick();
    const nextIdx = currentIndex + 1;
    setCurrentIndex(nextIdx);
    setGradedResult(null);
    if (items[nextIdx]) {
      setAnswer(items[nextIdx].type === 'fill_blank' ? '' : -1);
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-indigo-500/20 dark:bg-slate-900">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          Building your spaced-repetition queue...
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-indigo-500/20 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">
          All caught up!
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          You have no overdue or missed questions in your Daily Spaced-Repetition Queue.
        </p>
        <button
          type="button"
          onClick={() => navigate('/create')}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Generate New Quiz</span>
        </button>
      </div>
    );
  }

  if (isFinished) {
    const pct =
      sessionStats.completed > 0
        ? Math.round((sessionStats.correct / sessionStats.completed) * 100)
        : 0;
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          <Sparkles className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">
          Daily Review Complete!
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          You reviewed {sessionStats.completed} due question
          {sessionStats.completed === 1 ? '' : 's'} and got{' '}
          <span className="font-bold text-emerald-600 dark:text-emerald-400">
            {sessionStats.correct} ({pct}%)
          </span>{' '}
          correct.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={loadQueue}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Load Next Batch</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const itemType = currentItem.type || 'mcq';
  const canSubmit =
    itemType === 'fill_blank'
      ? typeof answer === 'string' && answer.trim().length > 0
      : Number.isInteger(answer) && answer >= 0;

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-extrabold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            <Clock className="h-3.5 w-3.5" />
            Daily Spaced-Repetition Queue ({totalDue} total due)
          </span>
          <h1 className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
            {currentItem.quizTitle}
          </h1>
        </div>

        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          Card {currentIndex + 1} / {items.length}
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={currentItem.questionId || currentIndex}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900"
        >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
            {currentItem.reason}
          </span>
          <span className="text-xs font-semibold capitalize text-slate-400">
            {currentItem.difficulty}
          </span>
        </div>

        <h2 className="text-lg font-bold leading-snug text-slate-900 dark:text-white">
          {currentItem.question}
        </h2>

        {itemType === 'fill_blank' ? (
          <div className="mt-5">
            <input
              type="text"
              value={typeof answer === 'string' ? answer : ''}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={Boolean(gradedResult) || isGrading}
              placeholder="Type your answer..."
              className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        ) : (
          <div className="mt-5 space-y-2.5">
            {(itemType === 'true_false' ? ['True', 'False'] : currentItem.options || []).map(
              (optText, optIdx) => {
                const isSelected = answer === optIdx;
                let cls =
                  'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200';
                if (gradedResult) {
                  if (optIdx === gradedResult.correctIndex) {
                    cls =
                      'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold dark:border-emerald-500/50 dark:bg-emerald-500/15 dark:text-emerald-200';
                  } else if (isSelected && !gradedResult.isCorrect) {
                    cls =
                      'border-rose-400 bg-rose-50 text-rose-950 dark:border-rose-500/50 dark:bg-rose-500/15 dark:text-rose-200';
                  }
                } else if (isSelected) {
                  cls =
                    'border-indigo-600 bg-indigo-50 text-slate-900 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white';
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    disabled={Boolean(gradedResult) || isGrading}
                    onClick={() => {
                      playSelect();
                      setAnswer(optIdx);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-medium transition-all cursor-pointer ${cls}`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {itemType === 'true_false' ? (optIdx === 0 ? 'T' : 'F') : OPTION_LETTERS[optIdx]}
                    </span>
                    <span>{optText}</span>
                  </button>
                );
              }
            )}
          </div>
        )}

        {gradedResult && (
          <div
            className={`mt-5 rounded-xl border p-4 text-sm ${
              gradedResult.isCorrect
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50/70 text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold">
              {gradedResult.isCorrect ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Correct! Removed from today&apos;s due queue.</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                  <span>
                    Incorrect.{' '}
                    {itemType === 'fill_blank' &&
                      `Accepted: ${(gradedResult.acceptedAnswers || []).join(' / ')}`}
                  </span>
                </>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed opacity-90">{gradedResult.explanation}</p>
          </div>
        )}

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          {!gradedResult ? (
            <button
              type="button"
              onClick={() => handleCheckAnswer()}
              disabled={!canSubmit || isGrading}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {isGrading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Checking...</span>
                </>
              ) : (
                <span>Check Answer</span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <span>{currentIndex === items.length - 1 ? 'Finish Session' : 'Next Card'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
