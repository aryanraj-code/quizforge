import { useNavigate } from 'react-router';
import {
  BrainCircuit,
  Cpu,
  GraduationCap,
  LifeBuoy,
  Lock,
  PlusCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const TRUST_PILLARS = [
  {
    title: 'Zero-Disk In-Memory Document Parsing',
    description:
      'Uploaded PDFs, Word documents, Markdown, and text files are processed strictly in volatile RAM via Multer memoryStorage and discarded immediately after text extraction—never written to permanent disk.',
    icon: Cpu,
    accent: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
  },
  {
    title: 'Server-Side Anti-Cheat & Guardrailed AI',
    description:
      'Answer keys, accepted fill-in-the-blank phrases, and AI explanations stay locked on the server until submission. Every generated batch is schema-validated, deduplicated, and Fisher-Yates shuffled.',
    icon: ShieldCheck,
    accent: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  {
    title: 'Built for Serious Learners',
    description:
      'Generate up to 120-question mock exams with automatic batch chunking, KaTeX math and fenced code rendering, confidence-weighted metacognition tracking, and 3D active-recall flashcards.',
    icon: GraduationCap,
    accent: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
  },
];

export default function AboutUsSection() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  return (
    <section className="space-y-8">
      {/* Mission Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-indigo-700 via-indigo-800 to-violet-900 p-7 text-white shadow-lg sm:p-10">
        <div className="relative z-10 max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-100 ring-1 ring-white/20">
            <Sparkles className="h-3.5 w-3.5" />
            About QuizForge
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
            Built to Turn Passive Reading into Deep Mastery
          </h1>
          <p className="text-sm leading-relaxed text-indigo-100/90 sm:text-base">
            Re-reading slides creates the illusion of competence. QuizForge pairs Google Gemini
            structured generation with multi-format testing, confidence-weighted metacognition, and
            spaced repetition so you discover exactly what you know—and eliminate high-confidence
            blind spots before exam day.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? '/create' : '/register')}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-extrabold text-indigo-800 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-indigo-50 cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Start Creating a Quiz</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/support')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/20 cursor-pointer"
            >
              <LifeBuoy className="h-4 w-4" />
              <span>Need Help? Contact Support</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3 Core Architecture & Trust Pillars */}
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Core Architecture &amp; Trust Pillars
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Engineered from the ground up for accuracy, privacy, and active recall.
        </p>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {TRUST_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-indigo-500/20 dark:bg-slate-900"
              >
                <div>
                  <span
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${pillar.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-extrabold text-slate-900 dark:text-white">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {pillar.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Philosophy Strip */}
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-indigo-500/20 dark:bg-slate-900 sm:grid-cols-3">
        <div className="flex items-start gap-3">
          <BrainCircuit className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">Metacognition First</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Separates lucky guesses from true mastery and flags high-confidence traps.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">User-Owned Data</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Export your complete quiz history and profile anytime in open JSON format.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-violet-600 dark:text-violet-400" />
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">No Ad Tracking</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Study notes and generated quizzes are never sold or shared with advertisers.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
