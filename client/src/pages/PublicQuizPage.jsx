import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  Moon,
  Send,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { getPublicQuiz, submitPublicQuiz } from '../api/quizApi.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { isSpeechSupported, speakText, stopSpeech } from '../utils/speech.js';
import RichText from '../components/RichText.jsx';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function formatDuration(seconds = 0) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export default function PublicQuizPage() {
  const { slug } = useParams();
  const { isDark, toggleTheme } = useTheme();

  const [quiz, setQuiz] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [guestName, setGuestName] = useState('');
  const [stage, setStage] = useState('lobby'); // 'lobby' | 'play' | 'result'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submission, setSubmission] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');
    getPublicQuiz(slug)
      .then((data) => {
        if (!active) return;
        setQuiz(data.quiz);
        setLeaderboard(data.leaderboard || []);
        const qs = data.quiz?.questions || [];
        setAnswers(qs.map((q) => ((q.type || 'mcq') === 'fill_blank' ? '' : -1)));
      })
      .catch((err) => {
        if (active) setError(err.message || 'Shared quiz not found.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
      stopSpeech();
    };
  }, [slug]);

  useEffect(() => {
    if (stage !== 'play') return undefined;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    stopSpeech();
    setIsSpeaking(false);
  }, [currentIndex, stage]);

  const questions = quiz?.questions || [];
  const currentQuestion = questions[currentIndex];
  const currentType = currentQuestion?.type || 'mcq';

  function handleStart(e) {
    e.preventDefault();
    if (!guestName.trim()) {
      setError('Please enter your name to join the leaderboard.');
      return;
    }
    setError('');
    setElapsedSeconds(0);
    setCurrentIndex(0);
    setStage('play');
  }

  function handleSelectAnswer(val) {
    setAnswers((prev) => {
      const next = [...prev];
      next[currentIndex] = val;
      return next;
    });
  }

  function handleToggleSpeak() {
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

  async function handleSubmit() {
    setError('');
    setIsSubmitting(true);
    try {
      const res = await submitPublicQuiz(slug, {
        guestName: guestName.trim(),
        answers,
        timeTakenSeconds: elapsedSeconds,
      });
      setSubmission(res);
      setLeaderboard(res.leaderboard || []);
      setStage('result');
      if (res.percentage >= 80) {
        try {
          confetti({ particleCount: 65, spread: 60, origin: { y: 0.6 } });
        } catch {
          // Ignore
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to submit quiz.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-indigo-500/20 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/login" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                QuizForge
              </span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Shared Public Challenge
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              to="/register"
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 dark:border-indigo-500/20 dark:bg-slate-900">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Loading shared quiz...
            </p>
          </div>
        ) : !quiz ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-indigo-500/20 dark:bg-slate-900">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Quiz Unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {error || 'This shared quiz link is private or does not exist.'}
            </p>
            <Link
              to="/login"
              className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Go to QuizForge
            </Link>
          </div>
        ) : stage === 'lobby' ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900 lg:col-span-7">
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700 capitalize dark:bg-indigo-500/15 dark:text-indigo-300">
                  {quiz.difficulty}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {questions.length} Questions
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                {quiz.title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Enter your name to take this quiz and compete on the live guest leaderboard.
              </p>

              {error && (
                <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                  {error}
                </p>
              )}

              <form onSubmit={handleStart} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="guest-name"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                  >
                    Your Display Name
                  </label>
                  <input
                    id="guest-name"
                    type="text"
                    maxLength={40}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g., Jordan Lee"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:from-indigo-500 hover:to-violet-500 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Start Challenge</span>
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900 lg:col-span-5">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Top Leaderboard
                </h2>
              </div>
              {leaderboard.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  No entries yet. Be the first to set the high score!
                </p>
              ) : (
                <div className="mt-4 space-y-2">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry._id || idx}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono font-extrabold text-indigo-600 dark:text-indigo-400">
                          #{idx + 1}
                        </span>
                        <span className="truncate font-bold text-slate-800 dark:text-slate-200">
                          {entry.guestName}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {entry.percentage}% · {formatDuration(entry.timeTakenSeconds)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : stage === 'play' && currentQuestion ? (
          <div className="mx-auto max-w-3xl space-y-5">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-indigo-500/20 dark:bg-slate-900">
              <div>
                <h1 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {quiz.title}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Playing as <strong>{guestName}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDuration(elapsedSeconds)}
                </span>
                <span className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-mono font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  Q {currentIndex + 1}/{questions.length}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {currentType === 'true_false'
                    ? 'True / False'
                    : currentType === 'fill_blank'
                      ? 'Fill in the Blank'
                      : 'Multiple Choice'}
                </span>
                {isSpeechSupported() && (
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {isSpeaking ? (
                      <VolumeX className="h-3.5 w-3.5 text-rose-500" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-indigo-500" />
                    )}
                    <span>{isSpeaking ? 'Stop' : 'Read Aloud'}</span>
                  </button>
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                <RichText text={currentQuestion.question} />
              </h2>

              {currentType === 'fill_blank' ? (
                <input
                  type="text"
                  value={typeof answers[currentIndex] === 'string' ? answers[currentIndex] : ''}
                  onChange={(e) => handleSelectAnswer(e.target.value)}
                  placeholder="Type your answer..."
                  className="mt-5 w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              ) : (
                <div className="mt-5 space-y-2.5">
                  {(currentQuestion.options || []).map((opt, idx) => {
                    const selected = answers[currentIndex] === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectAnswer(idx)}
                        className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-medium transition-all cursor-pointer ${
                          selected
                            ? 'border-indigo-600 bg-indigo-50 text-slate-900 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                        }`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {currentType === 'true_false'
                            ? idx === 0
                              ? 'T'
                              : 'F'
                            : OPTION_LETTERS[idx]}
                        </span>
                        <span>
                          <RichText text={opt} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>

                {currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((p) => p + 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>Submit Answers</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : submission ? (
          <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-indigo-500/20 dark:bg-slate-900 sm:flex-row sm:items-center">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <Award className="h-3.5 w-3.5" />
                  {guestName}&apos;s Result: {submission.percentage}%
                </span>
                <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                  Score: {submission.score} / {submission.totalQuestions}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Completed in {formatDuration(submission.timeTakenSeconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAnswers(questions.map((q) => ((q.type || 'mcq') === 'fill_blank' ? '' : -1)));
                  setStage('lobby');
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Play Again
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                {(submission.results || []).map((r, idx) => (
                  <article
                    key={r.questionId || idx}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-indigo-500/20 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-500">QUESTION {idx + 1}</span>
                      {r.isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" /> Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                          <XCircle className="h-4 w-4" /> Incorrect
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                      <RichText text={r.question} />
                    </h2>
                    <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                      <strong>Explanation:</strong> <RichText text={r.explanation} />
                    </p>
                  </article>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-indigo-500/20 dark:bg-slate-900 lg:col-span-4 h-fit">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Updated Leaderboard
                  </h2>
                </div>
                <div className="mt-4 space-y-2">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry._id || idx}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                        entry.guestName === guestName.trim()
                          ? 'border-indigo-300 bg-indigo-50 dark:border-indigo-500/40 dark:bg-indigo-500/15'
                          : 'border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                      }`}
                    >
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        #{idx + 1} {entry.guestName}
                      </span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {entry.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
