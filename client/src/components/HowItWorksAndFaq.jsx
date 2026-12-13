import { useMemo, useState } from 'react';
import {
  ChevronDown,
  FileUp,
  HelpCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Add Any Study Material',
    description:
      'Enter any topic, paste lecture notes, or upload .pdf, .docx, .txt, or .md files (up to 5 MB) parsed securely in memory.',
    icon: FileUp,
    badgeGradient: 'from-indigo-600 to-blue-600',
  },
  {
    step: '02',
    title: 'Customize Format & Scale',
    description:
      'Pick MCQ, True/False, Fill in the Blanks, or Mixed, set difficulty and exam timers, and generate anywhere from 1 to 120 questions.',
    icon: SlidersHorizontal,
    badgeGradient: 'from-violet-600 to-indigo-600',
  },
  {
    step: '03',
    title: 'Test with Metacognition',
    description:
      'Answer with keyboard shortcuts (1–4, F to flag), auto-saved progress, and confidence tagging (Low, Medium, High) while answer keys remain locked server-side.',
    icon: ShieldCheck,
    badgeGradient: 'from-fuchsia-600 to-violet-600',
  },
  {
    step: '04',
    title: 'Master Weak Spots',
    description:
      'Review AI explanations, chat with the contextual Ask AI Tutor, drill High-Confidence Misconceptions, flip 3D Flashcards, or share public quiz leaderboards.',
    icon: Trophy,
    badgeGradient: 'from-emerald-600 to-teal-600',
  },
];

const FAQ_CATEGORIES = [
  'All',
  'Files & Limits',
  'AI & Formats',
  'Security & Privacy',
  'Study Modes',
];

const FAQ_ITEMS = [
  {
    id: 'formats',
    category: 'Files & Limits',
    question: 'What file formats and sizes are supported?',
    answer:
      'QuizForge supports text-based .pdf, .docx, .txt, and .md documents up to 5 MB. Scanned image-only PDFs without selectable text (under 100 extracted characters) are rejected with a 400 error so you never waste generation credits on unreadable scans.',
  },
  {
    id: 'batch-120',
    category: 'AI & Formats',
    question: 'How can QuizForge generate up to 120 questions reliably?',
    answer:
      'Requests larger than 20 questions are automatically split into sequential batches of up to 20 questions per Gemini call. Previously generated question stems are passed forward to prevent repeats, then all questions are globally deduplicated and Fisher-Yates shuffled.',
  },
  {
    id: 'anti-cheat',
    category: 'Security & Privacy',
    question: 'Can students inspect the browser network tab to see answers early?',
    answer:
      'No. When a quiz is generated or fetched for retaking or public sharing, the server strips correctIndex, acceptedAnswers, and explanation before sending JSON to the browser. Grading happens strictly server-side when you submit.',
  },
  {
    id: 'metacognition',
    category: 'Study Modes',
    question: 'What is Confidence-Weighted Scoring & the Misconception Bank?',
    answer:
      'For every question, you tag whether you are Guessing (Low), Fairly Sure (Medium), or Certain (High). Any question you mark High confidence on and still miss is flagged as a High-Confidence Misconception and stored in your Misconception Bank for targeted remediation drills.',
  },
  {
    id: 'daily-flashcards',
    category: 'Study Modes',
    question: 'How do the Daily Due Queue and Flashcard Vault work?',
    answer:
      'The Daily Due Queue pulls questions you missed on your latest attempt or have not reviewed in over 3 days into a quick active-recall session. The Flashcard Vault converts every saved quiz into an interactive 3D-flip deck showing the question on the front and the verified answer + explanation on the back.',
  },
  {
    id: 'public-share',
    category: 'Study Modes',
    question: 'Can I share a quiz with friends without requiring them to sign up?',
    answer:
      'Yes. Click Share on any quiz review or history card to generate an 8-character public challenge URL (/share/:slug or /play/:slug). Guests enter only a display name to play, get server-graded feedback, and compete on the live Top Leaderboard without creating an account.',
  },
  {
    id: 'autosave',
    category: 'AI & Formats',
    question: 'What happens if I refresh the browser mid-quiz?',
    answer:
      'Your selected answers, confidence levels, flagged questions, current question index, and elapsed timer are continuously auto-saved to localStorage per quiz. Reopening or refreshing the page restores your draft right where you left off.',
  },
  {
    id: 'file-storage',
    category: 'Security & Privacy',
    question: 'Are my uploaded documents stored permanently on the server?',
    answer:
      'No. Uploaded documents are processed strictly in memory using Multer memoryStorage buffers—raw files are never written to disk and are discarded immediately after text extraction completes.',
  },
];

export default function HowItWorksAndFaq() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState('formats');

  const filteredFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [selectedCategory, search]);

  return (
    <div className="space-y-12">
      {/* Section A: How QuizForge Works (4-Step Visual Workflow) */}
      <section className="space-y-6">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            How QuizForge Works
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            From raw notes to true mastery in 4 steps
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Designed around active recall, anti-cheat grading, and metacognitive feedback.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.step}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-indigo-500/20 dark:bg-slate-900 dark:hover:border-indigo-400/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-8 items-center justify-center rounded-xl bg-gradient-to-r ${item.badgeGradient} px-3 text-xs font-mono font-extrabold text-white shadow-xs`}
                    >
                      STEP {item.step}
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-colors group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-indigo-500/15 dark:group-hover:text-indigo-300">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-extrabold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
                    {item.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section B: Interactive FAQ Accordion */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-700 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-slate-300">
              <HelpCircle className="h-3.5 w-3.5 text-indigo-500" />
              FAQ
            </span>
            <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {FAQ_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-indigo-500/20 dark:bg-slate-900">
          {filteredFaqs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No FAQ items match your search or selected category.
            </div>
          ) : (
            filteredFaqs.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="mb-1 inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                        {item.category}
                      </span>
                      <span className="block text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                        {item.question}
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800/80 dark:bg-slate-950/60 dark:text-slate-300">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
