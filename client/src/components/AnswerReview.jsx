import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Loader2,
  PlusCircle,
  Printer,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { practiceMissedQuestions, toggleQuizShare } from '../api/quizApi.js';
import { useSound } from '../context/SoundContext.jsx';
import RichText from './RichText.jsx';
import AITutorDrawer from './AITutorDrawer.jsx';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const CONFIDENCE_LABELS = {
  low: {
    label: 'Low Confidence',
    cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  medium: {
    label: 'Medium Confidence',
    cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  },
  high: {
    label: 'High Confidence',
    cls: 'bg-violet-50 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  },
};

function formatDuration(seconds = 0) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function readCachedReview(id) {
  try {
    const raw = sessionStorage.getItem(`quizforge_review_${id}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function AnswerReview({ onOpenFlashcards, onError }) {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { playCelebration, playCorrect, playWrong, playClick } = useSound();
  const playedReviewSoundRef = useRef(false);

  const cached = location.state?.submission ? location.state : readCachedReview(id);
  const quiz = cached?.quiz;
  const submission = cached?.submission;

  const [isCreatingMissed, setIsCreatingMissed] = useState(false);
  const [filter, setFilter] = useState('all');
  const handleSelectFilter = (nextFilter) => {
    playClick();
    setFilter(nextFilter);
  };
  const [animatedPct, setAnimatedPct] = useState(0);

  const [tutorQuestion, setTutorQuestion] = useState(null);
  const [shareState, setShareState] = useState({
    isPublic: Boolean(quiz?.isPublic),
    shareSlug: quiz?.shareSlug || null,
    copied: false,
    busy: false,
  });

  const targetPct = submission?.percentage ?? 0;

  useEffect(() => {
    if (!submission) return undefined;

    setAnimatedPct(0);
    const frame = requestAnimationFrame(() => {
      setAnimatedPct(targetPct);
    });

    if (!playedReviewSoundRef.current) {
      playedReviewSoundRef.current = true;
      if (targetPct >= 80) {
        playCelebration();
      } else if (targetPct >= 50) {
        playCorrect();
      } else {
        playWrong();
      }
    }

    if (targetPct >= 80) {
      const reducedMotion =
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reducedMotion) {
        try {
          confetti({
            particleCount: 70,
            spread: 65,
            origin: { y: 0.6 },
          });
        } catch {
          // Ignore confetti errors
        }
      }
    }

    return () => cancelAnimationFrame(frame);
  }, [id, targetPct, submission, playCelebration, playCorrect, playWrong]);

  if (!submission) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-indigo-500/20 dark:bg-slate-900">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          No review session found for this quiz.
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`/quiz/${id}`)}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Take Quiz
          </button>
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            Go to History
          </button>
        </div>
      </div>
    );
  }

  const {
    score = 0,
    totalQuestions = 0,
    percentage = 0,
    misconceptionCount = 0,
    timeTakenSeconds = 0,
    results = [],
  } = submission;

  const missedCount = Math.max(0, totalQuestions - score);
  const masteredCount = results.filter((r) => r.confidence === 'high' && r.isCorrect).length;
  const misconceptionsMatrixCount = results.filter(
    (r) => r.confidence === 'high' && !r.isCorrect
  ).length;
  const luckyGuessesCount = results.filter((r) => r.confidence === 'low' && r.isCorrect).length;
  const needsStudyCount = results.filter((r) => r.confidence === 'low' && !r.isCorrect).length;

  const filteredResults = results.filter((r) => {
    if (filter === 'misconceptions') return r.isMisconception;
    if (filter === 'incorrect') return !r.isCorrect;
    return true;
  });

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (animatedPct / 100) * circumference;
  const ringStrokeClass =
    percentage >= 80
      ? 'text-emerald-500'
      : percentage >= 50
        ? 'text-amber-500'
        : 'text-rose-500';

  async function handleRetryMissed() {
    onError('');
    setIsCreatingMissed(true);
    try {
      const data = await practiceMissedQuestions(id);
      navigate(`/quiz/${data.quiz._id}`, { state: { quiz: data.quiz } });
    } catch (err) {
      onError(err.message || 'Could not start missed-questions practice.');
    } finally {
      setIsCreatingMissed(false);
    }
  }

  async function handleShareCopy() {
    onError('');
    setShareState((prev) => ({ ...prev, busy: true }));
    try {
      const data = await toggleQuizShare(id, true);
      const url = `${window.location.origin}/share/${data.shareSlug}`;
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url).catch(() => {});
      }
      setShareState({
        isPublic: data.isPublic,
        shareSlug: data.shareSlug,
        copied: true,
        busy: false,
      });
      setTimeout(() => {
        setShareState((prev) => ({ ...prev, copied: false }));
      }, 2500);
    } catch (err) {
      onError(err.message || 'Could not create public share link.');
      setShareState((prev) => ({ ...prev, busy: false }));
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {misconceptionCount > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 shadow-2xs dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="font-extrabold text-red-950 dark:text-red-100">
              High-Confidence Misconceptions Detected
            </p>
            <p className="mt-0.5 text-red-800 dark:text-red-200/90">
              {misconceptionCount} question{misconceptionCount === 1 ? '' : 's'} you felt certain
              about {misconceptionCount === 1 ? 'was' : 'were'} incorrect — review these first or
              click <strong>Ask AI Tutor</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Visual Scoreboard Hero Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors duration-200 dark:border-indigo-500/20 dark:bg-slate-900"
      >
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-5">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 108 108" aria-hidden="true">
                <circle
                  cx="54"
                  cy="54"
                  r={radius}
                  fill="none"
                  strokeWidth="9"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx="54"
                  cy="54"
                  r={radius}
                  fill="none"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className={`stroke-current transition-all duration-700 ease-out ${ringStrokeClass}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold font-mono text-slate-900 dark:text-white">
                  {percentage}%
                </span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {score}/{totalQuestions}
                </span>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                {quiz?.difficulty && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 capitalize dark:bg-slate-800 dark:text-slate-300">
                    {quiz.difficulty}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Clock className="h-3 w-3" />
                  {formatDuration(timeTakenSeconds)}
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                {percentage >= 80
                  ? 'Strong Mastery!'
                  : percentage >= 50
                    ? 'Solid Progress'
                    : 'Diagnostic Complete'}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{quiz?.title}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            {missedCount > 0 && (
              <button
                type="button"
                onClick={handleRetryMissed}
                disabled={isCreatingMissed}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition-all duration-200 hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
              >
                {isCreatingMissed ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Target className="h-3.5 w-3.5" />
                )}
                <span>Retry Missed ({missedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenFlashcards(id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition-all duration-200 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Flashcards</span>
            </button>

            <button
              type="button"
              onClick={handleShareCopy}
              disabled={shareState.busy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              {shareState.copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              <span>{shareState.copied ? 'Link Copied!' : 'Share'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(`/quiz/${id}`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retake</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/create')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>New</span>
            </button>
          </div>
        </div>

        {shareState.isPublic && shareState.shareSlug && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10 no-print">
            <span className="truncate font-mono text-indigo-800 dark:text-indigo-200">
              Public Challenge Link: {window.location.origin}/share/{shareState.shareSlug}
            </span>
          </div>
        )}
      </motion.div>

      {/* 4-Card Metacognition Breakdown Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Mastered',
            sub: 'High + Correct',
            count: masteredCount,
            icon: ShieldCheck,
            cls: 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300',
          },
          {
            label: 'Misconceptions',
            sub: 'High + Wrong',
            count: misconceptionsMatrixCount,
            icon: AlertTriangle,
            cls: 'border-red-200 bg-red-50/70 text-red-800 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300',
          },
          {
            label: 'Lucky Guesses',
            sub: 'Low + Correct',
            count: luckyGuessesCount,
            icon: Sparkles,
            cls: 'border-amber-200 bg-amber-50/70 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300',
          },
          {
            label: 'Needs Study',
            sub: 'Low + Wrong',
            count: needsStudyCount,
            icon: BookOpen,
            cls: 'border-slate-200 bg-white text-slate-800 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-slate-200',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-2xl border p-4 shadow-2xs transition-all duration-200 ${card.cls}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 opacity-80" />
              </div>
              <p className="mt-2 text-2xl font-extrabold font-mono">{card.count}</p>
              <p className="text-[11px] font-medium opacity-75">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
          Question Breakdown
        </h2>
        <div
          className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-indigo-500/20 dark:bg-slate-900"
          role="tablist"
          aria-label="Filter answer review"
        >
          {[
            { id: 'all', label: `All (${results.length})` },
            {
              id: 'misconceptions',
              label: `Misconceptions Only (${misconceptionsMatrixCount})`,
            },
            { id: 'incorrect', label: `Incorrect Only (${missedCount})` },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Full Question Review List */}
      <div className="space-y-4">
        {filteredResults.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-slate-400">
            No questions match the selected filter.
          </div>
        ) : (
          filteredResults.map((item, idx) => {
            const originalIndex = results.indexOf(item);
            const itemType = item.type || 'mcq';
            const confInfo = CONFIDENCE_LABELS[item.confidence] || CONFIDENCE_LABELS.medium;
            const isUnanswered =
              itemType === 'fill_blank'
                ? !String(item.userAnswer || '').trim()
                : item.userAnswer === -1 || item.userAnswer === null;

            return (
              <article
                key={item.questionId || idx}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 dark:bg-slate-900 sm:p-6 ${
                  item.isMisconception
                    ? 'border-red-300 ring-1 ring-red-200 dark:border-red-500/40 dark:ring-red-500/20'
                    : 'border-slate-200 dark:border-indigo-500/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                      QUESTION {originalIndex + 1}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${confInfo.cls}`}>
                      {confInfo.label}
                    </span>
                    {item.isMisconception && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-extrabold text-red-800 dark:bg-red-500/20 dark:text-red-300">
                        ⚠️ High-Confidence Misconception
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {item.isCorrect ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700 dark:bg-red-500/15 dark:text-red-300">
                        <XCircle className="h-3.5 w-3.5" />
                        {isUnanswered ? 'Unanswered' : 'Incorrect'}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setTutorQuestion({
                          questionIndex: originalIndex,
                          ...item,
                        })
                      }
                      className="no-print inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25 cursor-pointer"
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>Ask AI Tutor</span>
                    </button>
                  </div>
                </div>

                <h3 className="mt-2.5 text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  <RichText text={item.question} />
                </h3>

                {itemType === 'fill_blank' ? (
                  <div className="mt-4 space-y-2.5">
                    <div
                      className={`rounded-xl border px-4 py-3 text-sm ${
                        item.isCorrect
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200'
                          : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200'
                      }`}
                    >
                      <span className="block text-[11px] font-bold uppercase tracking-wider opacity-75">
                        Your Typed Answer
                      </span>
                      <span className="mt-0.5 block font-semibold">
                        {String(item.userAnswer || '').trim() || 'No answer provided'}
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Accepted Answer(s):{' '}
                      </span>
                      <span className="font-medium">
                        {(item.acceptedAnswers || []).join(' / ')}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    {(item.options || []).map((optText, optIdx) => {
                      const isCorrectOption = optIdx === item.correctIndex;
                      const isWrongUserPick = optIdx === item.userAnswer && !isCorrectOption;

                      let optionClasses =
                        'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300';
                      if (isCorrectOption) {
                        optionClasses =
                          'border-emerald-300 bg-emerald-50 text-emerald-950 font-semibold dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200';
                      } else if (isWrongUserPick) {
                        optionClasses =
                          'border-red-300 bg-red-50 text-red-950 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200';
                      }

                      return (
                        <div
                          key={optIdx}
                          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${optionClasses}`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/80 text-xs font-mono font-bold ring-1 ring-black/10 dark:bg-slate-900 dark:ring-white/10">
                              {itemType === 'true_false'
                                ? optIdx === 0
                                  ? 'T'
                                  : 'F'
                                : OPTION_LETTERS[optIdx]}
                            </span>
                            <span>
                              <RichText text={optText} />
                            </span>
                          </div>

                          {isCorrectOption && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          )}
                          {isWrongUserPick && (
                            <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  <span className="font-bold text-slate-900 dark:text-white">Explanation: </span>
                  <RichText text={item.explanation} />
                </div>
              </article>
            );
          })
        )}
      </div>

      <AITutorDrawer
        isOpen={Boolean(tutorQuestion)}
        quizId={id}
        questionContext={tutorQuestion}
        onClose={() => setTutorQuestion(null)}
      />
    </div>
  );
}
