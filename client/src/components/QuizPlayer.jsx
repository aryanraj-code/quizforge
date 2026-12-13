import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { retakeQuiz, submitQuizAttempt } from '../api/quizApi.js';
import { isSpeechSupported, speakText, stopSpeech } from '../utils/speech.js';
import { useSound } from '../context/SoundContext.jsx';
import RichText from './RichText.jsx';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const CONFIDENCE_OPTIONS = [
  {
    id: 'low',
    label: 'Guessing',
    sub: 'Low',
    icon: HelpCircle,
    activeCls:
      'border-amber-500 bg-amber-50 text-amber-800 shadow-sm shadow-amber-500/15 ring-2 ring-amber-500/20 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-300',
  },
  {
    id: 'medium',
    label: 'Fairly Sure',
    sub: 'Medium',
    icon: CheckCircle2,
    activeCls:
      'border-indigo-500 bg-indigo-50 text-indigo-800 shadow-sm shadow-indigo-500/15 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200',
  },
  {
    id: 'high',
    label: 'Certain',
    sub: 'High',
    icon: ShieldCheck,
    activeCls:
      'border-violet-600 bg-violet-50 text-violet-900 shadow-sm shadow-violet-500/20 ring-2 ring-violet-500/25 dark:border-violet-400 dark:bg-violet-500/20 dark:text-violet-200',
  },
];

function formatSeconds(total) {
  const safe = Math.max(0, total);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isQuestionAnswered(question, answer) {
  const qType = question?.type || 'mcq';
  if (qType === 'fill_blank') {
    return typeof answer === 'string' && answer.trim().length > 0;
  }
  return Number.isInteger(answer) && answer >= 0;
}

function getDraftKey(quizId) {
  return `quizforge_draft_${quizId}`;
}

export default function QuizPlayer({ onError, onRefreshAuth }) {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { playSelect, playClick, playTickWarning } = useSound();

  const [quiz, setQuiz] = useState(location.state?.quiz || null);
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(!location.state?.quiz);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState([]);
  const [confidences, setConfidences] = useState([]);
  const [flagged, setFlagged] = useState([]);
  const [draftRestored, setDraftRestored] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showUnansweredConfirm, setShowUnansweredConfirm] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const autoSubmittedRef = useRef(false);
  const answersRef = useRef(selectedAnswers);
  const confidencesRef = useRef(confidences);
  const elapsedRef = useRef(elapsedSeconds);

  answersRef.current = selectedAnswers;
  confidencesRef.current = confidences;
  elapsedRef.current = elapsedSeconds;

  useEffect(() => {
    const stateQuiz = location.state?.quiz;
    if (stateQuiz && String(stateQuiz._id) === String(id)) {
      setQuiz(stateQuiz);
      setIsLoadingQuiz(false);
      return;
    }

    let active = true;
    setIsLoadingQuiz(true);
    retakeQuiz(id)
      .then((data) => {
        if (active) setQuiz(data.quiz);
      })
      .catch((err) => {
        if (active) onError(err.message || 'Could not load quiz.');
      })
      .finally(() => {
        if (active) setIsLoadingQuiz(false);
      });

    return () => {
      active = false;
    };
  }, [id, location.state, onError]);

  const questions = quiz?.questions || [];
  const timeLimitSeconds = (quiz?.timeLimitMinutes || 0) * 60;
  const isTimed = timeLimitSeconds > 0;
  const remainingSeconds = isTimed ? Math.max(0, timeLimitSeconds - elapsedSeconds) : 0;

  // Initialize or restore crash-safe draft from localStorage
  useEffect(() => {
    if (!quiz?._id || questions.length === 0) return;

    const defaultAnswers = questions.map((q) =>
      (q.type || 'mcq') === 'fill_blank' ? '' : -1
    );
    const defaultConfidences = new Array(questions.length).fill('medium');
    const defaultFlagged = new Array(questions.length).fill(false);

    try {
      const rawDraft = localStorage.getItem(getDraftKey(quiz._id));
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft);
        if (
          Array.isArray(parsed?.selectedAnswers) &&
          parsed.selectedAnswers.length === questions.length
        ) {
          setSelectedAnswers(parsed.selectedAnswers);
          setConfidences(
            Array.isArray(parsed.confidences) &&
              parsed.confidences.length === questions.length
              ? parsed.confidences
              : defaultConfidences
          );
          setFlagged(
            Array.isArray(parsed.flagged) && parsed.flagged.length === questions.length
              ? parsed.flagged
              : defaultFlagged
          );
          setCurrentIndex(
            Number.isInteger(parsed.currentIndex) &&
              parsed.currentIndex >= 0 &&
              parsed.currentIndex < questions.length
              ? parsed.currentIndex
              : 0
          );
          setElapsedSeconds(Math.max(0, Number(parsed.elapsedSeconds) || 0));
          setDraftRestored(true);
          setShowUnansweredConfirm(false);
          autoSubmittedRef.current = false;
          return;
        }
      }
    } catch {
      // Ignore corrupt draft
    }

    setSelectedAnswers(defaultAnswers);
    setConfidences(defaultConfidences);
    setFlagged(defaultFlagged);
    setCurrentIndex(0);
    setElapsedSeconds(0);
    setDraftRestored(false);
    setShowUnansweredConfirm(false);
    autoSubmittedRef.current = false;
  }, [quiz?._id, questions.length]);

  // Persist crash-safe draft to localStorage
  useEffect(() => {
    if (!quiz?._id || questions.length === 0 || selectedAnswers.length !== questions.length) {
      return;
    }
    try {
      localStorage.setItem(
        getDraftKey(quiz._id),
        JSON.stringify({
          selectedAnswers,
          confidences,
          flagged,
          currentIndex,
          elapsedSeconds,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [quiz?._id, questions.length, selectedAnswers, confidences, flagged, currentIndex, elapsedSeconds]);

  const performSubmit = useCallback(
    async (answersToSend, confidencesToSend, timeTaken) => {
      if (!quiz?._id || isSubmitting) return;
      onError('');
      setIsSubmitting(true);
      stopSpeech();
      try {
        const submission = await submitQuizAttempt(quiz._id, {
          answers: answersToSend,
          confidences: confidencesToSend,
          timeTakenSeconds: timeTaken,
        });

        try {
          localStorage.removeItem(getDraftKey(quiz._id));
        } catch {
          // Ignore
        }

        if (onRefreshAuth) onRefreshAuth();

        const payload = { quiz, submission };
        sessionStorage.setItem(`quizforge_review_${quiz._id}`, JSON.stringify(payload));
        navigate(`/review/${quiz._id}`, { replace: true, state: payload });
      } catch (err) {
        onError(err.message || 'Failed to submit quiz.');
        autoSubmittedRef.current = false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [quiz, isSubmitting, onError, onRefreshAuth, navigate]
  );

  useEffect(() => {
    if (!quiz || isLoadingQuiz || isSubmitting) return undefined;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [quiz, isLoadingQuiz, isSubmitting]);

  useEffect(() => {
    if (isTimed && quiz && !isLoadingQuiz && (remainingSeconds === 60 || remainingSeconds === 10)) {
      playTickWarning();
    }
  }, [isTimed, quiz, isLoadingQuiz, remainingSeconds, playTickWarning]);

  useEffect(() => {
    if (
      isTimed &&
      quiz &&
      !isLoadingQuiz &&
      !autoSubmittedRef.current &&
      remainingSeconds === 0 &&
      elapsedSeconds >= timeLimitSeconds
    ) {
      autoSubmittedRef.current = true;
      performSubmit(answersRef.current, confidencesRef.current, timeLimitSeconds);
    }
  }, [
    isTimed,
    quiz,
    isLoadingQuiz,
    remainingSeconds,
    elapsedSeconds,
    timeLimitSeconds,
    performSubmit,
  ]);

  // Stop speech when navigating questions or unmounting
  useEffect(() => {
    stopSpeech();
    setIsSpeaking(false);
    return () => stopSpeech();
  }, [currentIndex, quiz?._id]);

  const currentQuestion = questions[currentIndex];
  const currentType = currentQuestion?.type || 'mcq';

  // Keyboard shortcuts: 1-4 for MCQ, 1/2 for True/False, ArrowRight / ArrowLeft for navigation
  useEffect(() => {
    function handleKeyDown(e) {
      if (!currentQuestion || isSubmitting) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      if (e.key === 'ArrowRight' && currentIndex < questions.length - 1) {
        e.preventDefault();
        setCurrentIndex((prev) => prev + 1);
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        e.preventDefault();
        setCurrentIndex((prev) => prev - 1);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFlagged((prev) => {
          const next = [...prev];
          next[currentIndex] = !next[currentIndex];
          return next;
        });
      } else if (currentType === 'mcq' && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (currentQuestion.options?.[idx] !== undefined) {
          setShowUnansweredConfirm(false);
          setSelectedAnswers((prev) => {
            const next = [...prev];
            next[currentIndex] = idx;
            return next;
          });
        }
      } else if (currentType === 'true_false' && ['1', '2'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        setShowUnansweredConfirm(false);
        setSelectedAnswers((prev) => {
          const next = [...prev];
          next[currentIndex] = idx;
          return next;
        });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, currentQuestion, currentType, isSubmitting, questions.length]);

  const answeredCount = questions.filter((q, idx) =>
    isQuestionAnswered(q, selectedAnswers[idx])
  ).length;
  const unansweredCount = questions.length - answeredCount;
  const flaggedCount = flagged.filter(Boolean).length;
  const progressPct =
    questions.length > 0 ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0;

  function handleSelectAnswer(value) {
    if (currentType !== 'fill_blank') {
      playSelect();
    }
    setShowUnansweredConfirm(false);
    setSelectedAnswers((prev) => {
      const next = [...prev];
      next[currentIndex] = value;
      return next;
    });
  }

  function handleSelectConfidence(level) {
    playClick();
    setConfidences((prev) => {
      const next = [...prev];
      next[currentIndex] = level;
      return next;
    });
  }

  function handleToggleFlag() {
    playClick();
    setFlagged((prev) => {
      const next = [...prev];
      next[currentIndex] = !next[currentIndex];
      return next;
    });
  }

  function handleJumpToNextFlagged() {
    if (flaggedCount === 0) return;
    const after = flagged.findIndex((f, idx) => f && idx > currentIndex);
    if (after !== -1) {
      setCurrentIndex(after);
      return;
    }
    const first = flagged.findIndex(Boolean);
    if (first !== -1) setCurrentIndex(first);
  }

  function handleResetDraft() {
    if (!quiz?._id) return;
    try {
      localStorage.removeItem(getDraftKey(quiz._id));
    } catch {
      // Ignore
    }
    setSelectedAnswers(
      questions.map((q) => ((q.type || 'mcq') === 'fill_blank' ? '' : -1))
    );
    setConfidences(new Array(questions.length).fill('medium'));
    setFlagged(new Array(questions.length).fill(false));
    setCurrentIndex(0);
    setElapsedSeconds(0);
    setDraftRestored(false);
  }

  function handleToggleSpeech() {
    if (!currentQuestion) return;
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    const opts =
      currentType === 'fill_blank'
        ? ''
        : (currentQuestion.options || []).map((o, i) => `Option ${i + 1}: ${o}`).join('. ');
    const started = speakText(`${currentQuestion.question}. ${opts}`, {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
    setIsSpeaking(started);
  }

  function handleSubmitClick(force = false) {
    if (!force && unansweredCount > 0) {
      setShowUnansweredConfirm(true);
      return;
    }
    performSubmit(selectedAnswers, confidences, elapsedRef.current);
  }

  if (isLoadingQuiz) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-indigo-500/20 dark:bg-slate-900">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          Loading quiz...
        </p>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-indigo-500/20 dark:bg-slate-900">
        <p className="text-slate-600 dark:text-slate-300">Quiz not found or has no questions.</p>
        <button
          type="button"
          onClick={() => navigate('/create')}
          className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
        >
          Back to Create Quiz
        </button>
      </div>
    );
  }

  const isLast = currentIndex === questions.length - 1;
  const currentAnswer = selectedAnswers[currentIndex];
  const currentConfidence = confidences[currentIndex] || 'medium';
  const isCurrentFlagged = Boolean(flagged[currentIndex]);
  const isLowTime = isTimed && remainingSeconds < 60;

  const formatBadgeLabel =
    currentType === 'true_false'
      ? 'True / False'
      : currentType === 'fill_blank'
        ? 'Fill in the Blank'
        : 'Multiple Choice';

  const hasInlineBlank =
    currentType === 'fill_blank' && /_{3,}/.test(currentQuestion.question || '');
  const blankParts = hasInlineBlank
    ? currentQuestion.question.split(/_{3,}/)
    : [currentQuestion.question];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Header & Progress */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {quiz.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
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
              <span className="text-slate-500 font-medium dark:text-slate-400">
                {answeredCount} of {questions.length} answered
              </span>
              {flaggedCount > 0 && (
                <button
                  type="button"
                  onClick={handleJumpToNextFlagged}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-300 cursor-pointer"
                >
                  <Flag className="h-3 w-3" />
                  <span>{flaggedCount} Flagged</span>
                </button>
              )}
              {draftRestored && (
                <button
                  type="button"
                  onClick={handleResetDraft}
                  title="Clear saved draft and restart"
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Draft Restored · Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isTimed ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-mono font-bold ${
                  isLowTime
                    ? 'border-amber-300 bg-amber-50 text-amber-800 animate-pulse dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                }`}
                title="Timed Exam Countdown"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{formatSeconds(remainingSeconds)}</span>
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                title="Elapsed Study Time"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{formatSeconds(elapsedSeconds)}</span>
              </span>
            )}

            <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Q {currentIndex + 1}/{questions.length}
            </span>
          </div>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Clickable Question Navigation Pills */}
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Question navigation">
          {questions.map((q, idx) => {
            const isAnswered = isQuestionAnswered(q, selectedAnswers[idx]);
            const isCurrent = idx === currentIndex;
            const isFlag = Boolean(flagged[idx]);
            return (
              <button
                key={q._id || idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`relative h-8 w-8 rounded-lg border text-xs font-mono font-bold transition-all duration-200 cursor-pointer ${
                  isCurrent
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                    : isFlag
                      ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/60 dark:bg-amber-500/20 dark:text-amber-300'
                      : isAnswered
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-200'
                        : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {idx + 1}
                {isFlag && (
                  <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-amber-500" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Focus Question Card */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={currentQuestion._id || currentIndex}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:p-7"
        >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {formatBadgeLabel}
            </span>
            {currentType !== 'fill_blank' && (
              <span className="hidden sm:inline text-[11px] font-mono text-slate-400 dark:text-slate-500">
                Keys: {currentType === 'mcq' ? '1-4' : '1-2'} · → next
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isSpeechSupported() && (
              <button
                type="button"
                onClick={handleToggleSpeech}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isSpeaking ? (
                  <VolumeX className="h-3.5 w-3.5 text-rose-500" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-indigo-500" />
                )}
                <span>{isSpeaking ? 'Stop' : 'Read Aloud'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleFlag}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                isCurrentFlagged
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/20 dark:text-amber-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{isCurrentFlagged ? 'Flagged' : 'Flag'}</span>
            </button>
          </div>
        </div>

        {/* Question + Inline Fill-in-the-Blank Input + RichText Math/Code */}
        {currentType === 'fill_blank' ? (
          hasInlineBlank ? (
            <div className="text-lg font-bold leading-relaxed text-slate-900 dark:text-white sm:text-xl">
              {blankParts.map((part, idx) => (
                <span key={idx}>
                  <RichText text={part} />
                  {idx < blankParts.length - 1 && (
                    <input
                      type="text"
                      aria-label="Fill in the blank"
                      value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                      onChange={(e) => handleSelectAnswer(e.target.value)}
                      placeholder="type answer..."
                      autoFocus
                      className="mx-1.5 inline-block min-w-[160px] max-w-full border-b-2 border-indigo-500 bg-indigo-50/40 px-2.5 py-0.5 text-base font-semibold text-indigo-700 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-indigo-50 focus:outline-none dark:border-indigo-400 dark:bg-indigo-500/10 dark:text-indigo-200 dark:placeholder:text-slate-500"
                    />
                  )}
                </span>
              ))}
            </div>
          ) : (
            <div>
              <h2 className="text-lg font-bold leading-snug text-slate-900 dark:text-white sm:text-xl">
                <RichText text={currentQuestion.question} />
              </h2>
              <input
                type="text"
                aria-label="Your answer"
                value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                onChange={(e) => handleSelectAnswer(e.target.value)}
                placeholder="Type the missing word or phrase..."
                autoFocus
                className="mt-5 w-full border-b-2 border-indigo-500 bg-slate-50 px-3 py-2.5 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none dark:border-indigo-400 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )
        ) : (
          <h2 className="text-lg font-bold leading-snug text-slate-900 dark:text-white sm:text-xl">
            <RichText text={currentQuestion.question} />
          </h2>
        )}

        {/* Option Cards for MCQ & True/False */}
        {currentType === 'true_false' ? (
          <div
            className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"
            role="radiogroup"
            aria-label="True or False"
          >
            {(currentQuestion.options?.length ? currentQuestion.options : ['True', 'False']).map(
              (option, optIdx) => {
                const selected = currentAnswer === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleSelectAnswer(optIdx)}
                    className={`group flex items-center justify-between gap-3 rounded-xl border-2 px-5 py-5 text-base font-bold transition-all duration-200 cursor-pointer ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 shadow-sm dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-mono font-bold transition-colors ${
                          selected
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {optIdx === 0 ? 'T' : 'F'}
                      </span>
                      <span>
                        <RichText text={option} />
                      </span>
                    </div>
                    <kbd className="hidden sm:inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-mono text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                      {optIdx + 1}
                    </kbd>
                  </button>
                );
              }
            )}
          </div>
        ) : currentType === 'mcq' ? (
          <div className="mt-5 space-y-3" role="radiogroup" aria-label="Answer options">
            {currentQuestion.options.map((option, optIdx) => {
              const selected = currentAnswer === optIdx;
              return (
                <button
                  key={optIdx}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectAnswer(optIdx)}
                  className={`group flex w-full items-center gap-3.5 rounded-xl border-2 px-4 py-3.5 text-left text-sm font-medium transition-all duration-200 cursor-pointer sm:text-base ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50 text-slate-900 shadow-sm dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-mono font-bold transition-colors ${
                      selected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {OPTION_LETTERS[optIdx]}
                  </span>
                  <span className="flex-1">
                    <RichText text={option} />
                  </span>
                  <kbd className="hidden sm:inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-mono text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                    {optIdx + 1}
                  </kbd>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Sleek 3-Segment Confidence Pill Bar */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-indigo-500/20 dark:bg-slate-950/70">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              How confident are you?
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Metacognition tracking
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {CONFIDENCE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = currentConfidence === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectConfidence(opt.id)}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all duration-200 cursor-pointer ${
                    active
                      ? opt.activeCls
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                  <span className="text-[10px] opacity-70">({opt.sub})</span>
                </button>
              );
            })}
          </div>
        </div>

        {showUnansweredConfirm && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            <span className="font-medium">
              You have {unansweredCount} unanswered question{unansweredCount === 1 ? '' : 's'}.
              Submit anyway?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowUnansweredConfirm(false)}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-200 cursor-pointer"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                onClick={() => handleSubmitClick(true)}
                disabled={isSubmitting}
                className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800 cursor-pointer"
              >
                Submit Anyway
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            disabled={isSubmitting}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            Exit Quiz
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playClick();
                setCurrentIndex((prev) => Math.max(0, prev - 1));
              }}
              disabled={currentIndex === 0 || isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all duration-200 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>

            {!isLast ? (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-indigo-700 cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  handleSubmitClick(false);
                }}
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:from-emerald-500 hover:to-teal-500 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Grading...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Submit Quiz</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
