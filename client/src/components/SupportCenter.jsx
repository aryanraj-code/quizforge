import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  LifeBuoy,
  Loader2,
  Mail,
  Send,
  Wrench,
} from 'lucide-react';
import {
  getMySupportTickets,
  replySupportTicket,
  resolveSupportTicket,
  submitSupportTicket,
} from '../api/quizApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSound } from '../context/SoundContext.jsx';

const CATEGORIES = [
  { id: 'bug', label: 'Bug Report' },
  { id: 'quiz_issue', label: 'Quiz / AI Issue' },
  { id: 'account_privacy', label: 'Account & Privacy' },
  { id: 'feedback', label: 'Feature Request' },
];

const STATUS_BADGES = {
  open: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  in_progress:
    'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  resolved:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
};

export default function SupportCenter() {
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { playClick, playCorrect } = useSound();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState(location.state?.category || 'bug');
  const [subject, setSubject] = useState(location.state?.subject || '');
  const [message, setMessage] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [expandedTicketId, setExpandedTicketId] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyingId, setReplyingId] = useState(null);
  const [resolvingId, setResolvingId] = useState(null);
  const [ticketActionError, setTicketActionError] = useState('');

  async function handleSendReply(ticketId) {
    const text = String(replyDrafts[ticketId] || '').trim();
    if (!text) return;
    setTicketActionError('');
    setReplyingId(ticketId);
    try {
      const data = await replySupportTicket(ticketId, text);
      if (data.ticket) {
        setTickets((prev) => prev.map((t) => (t._id === ticketId ? data.ticket : t)));
      }
      setReplyDrafts((prev) => ({ ...prev, [ticketId]: '' }));
    } catch (err) {
      setTicketActionError(err.message || 'Could not send reply.');
    } finally {
      setReplyingId(null);
    }
  }

  async function handleMarkResolved(ticketId) {
    setTicketActionError('');
    setResolvingId(ticketId);
    try {
      const data = await resolveSupportTicket(ticketId);
      if (data.ticket) {
        setTickets((prev) => prev.map((t) => (t._id === ticketId ? data.ticket : t)));
      }
    } catch (err) {
      setTicketActionError(err.message || 'Could not mark ticket resolved.');
    } finally {
      setResolvingId(null);
    }
  }

  useEffect(() => {
    if (user?.name && !name) setName(user.name);
    if (user?.email && !email) setEmail(user.email);
  }, [user, name, email]);

  useEffect(() => {
    if (!isAuthenticated) {
      setTickets([]);
      return;
    }
    let active = true;
    setLoadingTickets(true);
    getMySupportTickets()
      .then((data) => {
        if (active) setTickets(data.tickets || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingTickets(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setConfirmation(null);

    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setError('Please complete your name, email, subject, and message.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await submitSupportTicket({
        name: name.trim(),
        email: email.trim(),
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      playCorrect();
      setConfirmation({
        message: data.message,
        ticketId: data.ticket?._id,
      });
      setSubject('');
      setMessage('');
      if (isAuthenticated && data.ticket) {
        setTickets((prev) => [data.ticket, ...prev]);
      }
    } catch (err) {
      setError(err.message || 'Unable to submit support request.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
          <LifeBuoy className="h-3.5 w-3.5" />
          Customer Support &amp; Help Center
        </span>
        <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          How can we help you today?
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Report a bug, get help with AI quiz generation, or submit an account/privacy request.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left (lg:col-span-7): Submit a Help Ticket Form */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900 lg:col-span-7"
        >
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Submit a Help Ticket
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tickets are saved securely in MongoDB and tracked under your account when signed in.
          </p>

          {confirmation && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p>{confirmation.message}</p>
                {confirmation.ticketId && (
                  <p className="mt-0.5 font-mono text-[11px] opacity-80">
                    Ticket ID: {confirmation.ticketId}
                  </p>
                )}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="support-name"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                >
                  Your Name
                </label>
                <input
                  id="support-name"
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Alex Morgan"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="support-email"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                >
                  Email Address
                </label>
                <input
                  id="support-email"
                  type="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="you@university.edu"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Category
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setCategory(cat.id);
                      }}
                      disabled={isSubmitting}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="support-subject"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Subject
              </label>
              <input
                id="support-subject"
                type="text"
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={isSubmitting}
                placeholder="Brief summary of your question or issue"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="support-message"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Message
              </label>
              <textarea
                id="support-message"
                rows={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={isSubmitting}
                placeholder="Describe what happened, steps to reproduce, or how we can help..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <span className="mt-1 block text-right text-[11px] font-mono text-slate-400">
                {message.length} / 2000
              </span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>{isSubmitting ? 'Sending Ticket...' : 'Submit Support Request'}</span>
            </button>
          </form>
        </motion.div>

        {/* Right (lg:col-span-5): Troubleshooting, Direct Contact & My Tickets */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Direct Contact
              </h2>
            </div>
            <p className="mt-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              support@quizforge.app
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Typical response window: within 24 hours on study &amp; privacy inquiries.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Quick Troubleshooting
              </h2>
            </div>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <li>
                <strong>PDF rejected (&lt; 100 chars):</strong> Scanned image-only PDFs lack
                selectable text. Copy-paste the text into <em>Notes</em> or upload a{' '}
                <code className="font-mono">.docx</code>/<code className="font-mono">.txt</code> file
                instead.
              </li>
              <li>
                <strong>Browser refreshed mid-quiz:</strong> Re-open the quiz from <em>History</em>{' '}
                — local auto-save restores your answers, flags, and timer automatically.
              </li>
              <li>
                <strong>429 Rate Limit hit:</strong> Quiz generation allows 10 runs per 15 minutes
                to protect API quota. Wait a few minutes or study existing Flashcards.
              </li>
            </ul>
          </div>

          {isAuthenticated && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  My Support Tickets
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-mono font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {tickets.length}
                </span>
              </div>

              {ticketActionError && (
                <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {ticketActionError}
                </p>
              )}

              {loadingTickets ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                </div>
              ) : tickets.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  You haven&apos;t submitted any support tickets yet.
                </p>
              ) : (
                <div className="mt-3 max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {tickets.map((t) => {
                    const isExpanded = expandedTicketId === t._id;
                    return (
                      <div
                        key={t._id}
                        className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTicketId((prev) => (prev === t._id ? null : t._id))
                          }
                          className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <span className="truncate font-bold text-slate-900 dark:text-white">
                            {t.subject}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                STATUS_BADGES[t.status] || STATUS_BADGES.open
                              }`}
                            >
                              {t.status.replace('_', ' ')}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </div>
                        </button>

                        {!isExpanded ? (
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                            {t.message}
                          </p>
                        ) : (
                          <div className="mt-2.5 space-y-2.5 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                            <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                              {t.message}
                            </p>

                            {Array.isArray(t.replies) && t.replies.length > 0 && (
                              <div className="space-y-1.5 rounded-lg bg-white p-2 dark:bg-slate-900">
                                {t.replies.map((rep, i) => (
                                  <div
                                    key={rep._id || i}
                                    className="text-[11px] text-slate-700 dark:text-slate-300"
                                  >
                                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                      {rep.sender === 'support' ? 'Support' : 'You'}:{' '}
                                    </span>
                                    <span>{rep.message}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={replyDrafts[t._id] || ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [t._id]: e.target.value }))
                                }
                                placeholder="Add a follow-up note..."
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                              />
                              <button
                                type="button"
                                disabled={
                                  replyingId === t._id || !String(replyDrafts[t._id] || '').trim()
                                }
                                onClick={() => handleSendReply(t._id)}
                                className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                              >
                                {replyingId === t._id ? '...' : 'Reply'}
                              </button>
                            </div>

                            {t.status !== 'resolved' && (
                              <button
                                type="button"
                                disabled={resolvingId === t._id}
                                onClick={() => handleMarkResolved(t._id)}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                <span>
                                  {resolvingId === t._id ? 'Updating...' : 'Mark as Resolved'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}

                        <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-slate-400">
                          <Clock className="h-2.5 w-2.5" />
                          {new Date(t.createdAt).toLocaleDateString()}
                          {Array.isArray(t.replies) && t.replies.length > 0 && (
                            <span>
                              {' '}
                              · {t.replies.length} repl{t.replies.length === 1 ? 'y' : 'ies'}
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
