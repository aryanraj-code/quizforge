import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react';
import { askAiTutor } from '../api/quizApi.js';
import RichText from './RichText.jsx';

const STARTER_PROMPTS = [
  'Why was my answer wrong?',
  'Explain this concept with a simple analogy',
  'Give me a memory trick to remember this',
];

export default function AITutorDrawer({ isOpen, quizId, questionContext, onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);

  useEffect(() => {
    setMessages([]);
    setInput('');
    setError('');
  }, [quizId, questionContext?.questionIndex]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !questionContext) return null;

  const {
    questionIndex,
    question,
    type,
    options = [],
    userAnswer,
    correctIndex,
    acceptedAnswers = [],
    explanation,
  } = questionContext;

  const userAnswerDisplay =
    type === 'fill_blank'
      ? String(userAnswer || '').trim() || 'No answer'
      : Number.isInteger(userAnswer) && userAnswer >= 0
        ? options[userAnswer] || 'Selected'
        : 'Unanswered';

  const correctAnswerDisplay =
    type === 'fill_blank'
      ? acceptedAnswers.join(' / ')
      : options[correctIndex] || '';

  async function sendMessage(textToSend) {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || isSending) return;

    setError('');
    const nextUserMsg = { role: 'user', content: trimmed };
    const nextHistory = [...messages, nextUserMsg];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);

    try {
      const data = await askAiTutor(quizId, {
        questionIndex,
        userAnswer,
        followUpMessage: trimmed,
        chatHistory: messages,
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(err.message || 'AI Tutor failed to respond.');
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs no-print">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="AI Study Tutor"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-indigo-500/20 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xs">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                AI Study Tutor
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Question {questionIndex + 1} follow-up coaching
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Tutor"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Question Context Summary */}
        <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/70">
          <p className="font-bold text-slate-900 dark:text-white line-clamp-3">
            <RichText text={question} />
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-md bg-rose-100 px-2 py-0.5 font-semibold text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
              You: <RichText text={userAnswerDisplay} />
            </span>
            <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
              Answer: <RichText text={correctAnswerDisplay} />
            </span>
          </div>
          {explanation && (
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-3">
              <RichText text={explanation} />
            </p>
          )}
        </div>

        {/* Chat Thread */}
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Ask anything about this question, or pick a starter prompt:
              </p>
              <div className="flex flex-col gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-left text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed sm:text-sm ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                  }`}
                >
                  <RichText text={msg.content} />
                </div>
              </div>
            ))
          )}

          {isSending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                <span>Tutor is thinking...</span>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200">
              {error}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="border-t border-slate-200 p-4 dark:border-slate-800"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isSending}
              placeholder="Ask a follow-up question..."
              maxLength={1000}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
