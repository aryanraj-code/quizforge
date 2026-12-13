import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { askSupportAssistantApi, submitSupportTicket } from '../api/quizApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSound } from '../context/SoundContext.jsx';

const QUICK_HELP_PROMPTS = [
  'My PDF upload failed (< 100 chars)',
  'How do I share a quiz publicly?',
  'How does the Misconception Bank work?',
  'How can I export or delete my data?',
];

export default function HelpSupportWidget() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { playClick, playCorrect } = useSound();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('assistant');

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! I am the QuizForge Help Assistant. Ask me anything about uploading files, quiz formats, sharing links, or your account—or create a support ticket anytime.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const chatEndRef = useRef(null);

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState('bug');
  const [subject, setSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [ticketError, setTicketError] = useState('');
  const [ticketSuccess, setTicketSuccess] = useState(null);

  useEffect(() => {
    if (user?.name && !name) setName(user.name);
    if (user?.email && !email) setEmail(user.email);
  }, [user, name, email]);

  useEffect(() => {
    if (isOpen && activeTab === 'assistant') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, activeTab]);

  if (location.pathname === '/support') {
    return null;
  }

  async function handleAskAssistant(customPrompt) {
    const text = String(customPrompt ?? chatInput).trim();
    if (!text || isChatLoading) return;

    setChatError('');
    const nextMessages = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    if (!customPrompt) setChatInput('');
    setIsChatLoading(true);

    try {
      const data = await askSupportAssistantApi({
        message: text,
        chatHistory: nextMessages.slice(-6),
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply || 'Here is what I found.' },
      ]);
    } catch (err) {
      setChatError(err.message || 'Support Assistant is temporarily unavailable.');
    } finally {
      setIsChatLoading(false);
    }
  }

  function handleEscalateToTicket() {
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    if (lastUserMessage && !ticketMessage) {
      setTicketMessage(lastUserMessage);
    }
    if (!subject && lastUserMessage) {
      setSubject(lastUserMessage.slice(0, 80));
    }
    setActiveTab('ticket');
  }

  async function handleSubmitTicket(e) {
    e.preventDefault();
    setTicketError('');
    setTicketSuccess(null);

    if (!name.trim() || !email.trim() || !subject.trim() || !ticketMessage.trim()) {
      setTicketError('Please fill in your name, email, subject, and details.');
      return;
    }

    setIsSubmittingTicket(true);
    try {
      const data = await submitSupportTicket({
        name: name.trim(),
        email: email.trim(),
        category,
        subject: subject.trim(),
        message: ticketMessage.trim(),
      });
      playCorrect();
      setTicketSuccess({
        message: data.message,
        ticketId: data.ticket?._id,
      });
      setSubject('');
      setTicketMessage('');
    } catch (err) {
      setTicketError(err.message || 'Could not submit support ticket.');
    } finally {
      setIsSubmittingTicket(false);
    }
  }

  return (
    <div className="fixed bottom-20 right-4 z-40 lg:bottom-6 lg:right-6 no-print">
      <AnimatePresence mode="wait">
        {isOpen ? (
          <motion.div
            key="support-dialog"
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 14 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            role="dialog"
            aria-label="Customer Support & Help Center"
            className="flex h-[500px] max-h-[78vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-indigo-500/30 dark:bg-slate-900 sm:w-96"
          >
            <div className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20">
                  <LifeBuoy className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold leading-tight">QuizForge Support</h2>
                  <p className="text-[11px] text-indigo-100">Instant Help &amp; Ticket Desk</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/support');
                  }}
                  title="Open full Customer Support Center"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-indigo-100 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close support widget"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-indigo-100 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setActiveTab('assistant')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'assistant'
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Help Chat</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ticket')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'ticket'
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Quick Ticket</span>
              </button>
            </div>

            {activeTab === 'assistant' ? (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
                  {messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}

                  {messages.length === 1 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Common Questions
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_HELP_PROMPTS.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => handleAskAssistant(q)}
                            className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-left text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 cursor-pointer"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {isChatLoading && (
                    <div className="flex items-center gap-2 text-slate-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                      <span>Thinking...</span>
                    </div>
                  )}

                  {chatError && (
                    <div className="flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{chatError}</span>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAskAssistant();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      disabled={isChatLoading}
                      placeholder="Ask how QuizForge works..."
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={isChatLoading || !chatInput.trim()}
                      aria-label="Send help question"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={handleEscalateToTicket}
                    className="mt-2 flex w-full items-center justify-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                  >
                    <span>Still need human help? Create a Support Ticket</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-4 text-xs">
                {ticketSuccess && (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <p className="font-semibold">{ticketSuccess.message}</p>
                      {ticketSuccess.ticketId && (
                        <p className="mt-0.5 font-mono text-[10px] opacity-80">
                          ID: {ticketSuccess.ticketId}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {ticketError && (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{ticketError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitTicket} className="space-y-3">
                  {!isAuthenticated && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  )}

                  <select
                    aria-label="Support category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <option value="bug">Bug Report</option>
                    <option value="quiz_issue">Quiz / AI Issue</option>
                    <option value="account_privacy">Account &amp; Privacy</option>
                    <option value="feedback">Feature Request</option>
                  </select>

                  <input
                    type="text"
                    value={subject}
                    maxLength={120}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />

                  <textarea
                    rows={4}
                    value={ticketMessage}
                    maxLength={2000}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    placeholder="Describe what you need help with..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />

                  <button
                    type="submit"
                    disabled={isSubmittingTicket}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmittingTicket ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>{isSubmittingTicket ? 'Submitting...' : 'Submit Ticket'}</span>
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/support');
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 cursor-pointer"
                >
                  <span>Open Full Support Center &amp; Ticket History</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.button
            key="support-fab"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => {
              playClick();
              setIsOpen(true);
            }}
            aria-label="Open Customer Support & Help Assistant"
            className="group flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-indigo-600/30 hover:from-indigo-500 hover:to-violet-500 cursor-pointer"
          >
            <LifeBuoy className="h-4 w-4 transition-transform group-hover:rotate-12" />
            <span>Help &amp; Support</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
