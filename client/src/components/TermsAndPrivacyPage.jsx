import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Lock,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { exportUserData } from '../api/quizApi.js';
import { useAuth } from '../context/AuthContext.jsx';

const TOC_ITEMS = [
  { id: 'terms-use', label: '1. Terms & Conditions of Use' },
  { id: 'terms-ai', label: '2. AI Content & Fair Use' },
  { id: 'privacy-collect', label: '3. Data We Collect' },
  { id: 'privacy-files', label: '4. Uploaded File Safeguards' },
  { id: 'privacy-rights', label: '5. Your Data Rights & Export' },
];

export default function TermsAndPrivacyPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [isExporting, setIsExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState('');
  const [exportError, setExportError] = useState('');

  async function handleDownloadData() {
    setExportMsg('');
    setExportError('');

    if (!isAuthenticated) {
      setExportError('Please sign in first to export your personal QuizForge data.');
      return;
    }

    setIsExporting(true);
    try {
      const payload = await exportUserData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quizforge-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportMsg('Your JSON data archive has been downloaded.');
    } catch (err) {
      setExportError(err.message || 'Could not export your data.');
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Last Updated: December 2026
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Terms &amp; Conditions and Data Safeguard Policy
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Clear commitments on acceptable use, AI-generated content, in-memory document handling,
            and data portability.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Table of Contents Sidebar */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Table of Contents
            </h2>
            <nav className="mt-3 flex flex-col gap-1" aria-label="Document sections">
              {TOC_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={handleDownloadData}
                disabled={isExporting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {isExporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Download My Data (JSON)</span>
              </button>

              {exportMsg && (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{exportMsg}</span>
                </p>
              )}
              {exportError && (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{exportError}</span>
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* Main Policy Sections */}
        <div className="space-y-5 lg:col-span-8">
          <article
            id="terms-use"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Scale className="h-4 w-4" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                1. Terms &amp; Conditions of Use
              </h2>
            </div>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <li>
                <strong>Account Responsibility:</strong> You are responsible for maintaining the
                confidentiality of your credentials and all quizzes created under your account. Do
                not upload copyrighted textbooks you do not have permission to study or share
                publicly.
              </li>
              <li>
                <strong>Fair Use &amp; Rate Limits:</strong> To keep AI generation responsive for
                everyone, automated scraping, credential stuffing, or bypassing per-IP generation
                rate limits (<code className="font-mono text-xs">10</code> quiz generations / 15 min,{' '}
                <code className="font-mono text-xs">5</code> support tickets / 15 min) is prohibited.
              </li>
              <li>
                <strong>Public Quiz Sharing Guidelines:</strong> When enabling a public share link
                (<code className="font-mono text-xs">/share/:slug</code>), you confirm that the
                shared questions are appropriate for public guests and contain no sensitive personal
                data.
              </li>
            </ul>
          </article>

          <article
            id="terms-ai"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <FileText className="h-4 w-4" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                2. AI-Generated Educational Content Disclaimer
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              QuizForge uses Google Gemini models with structured schema validation and
              deduplication guardrails to draft study questions, explanations, and AI Tutor
              coaching. However, generative AI can occasionally produce inaccuracies or outdated
              figures. Always verify critical medical, legal, engineering, or official exam facts
              against authoritative textbooks and course syllabi.
            </p>
          </article>

          <article
            id="privacy-collect"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <Lock className="h-4 w-4" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                3. Privacy Policy — What Data We Collect
              </h2>
            </div>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <li>
                <strong>Profile &amp; Auth Data:</strong> Display name, email address, bcrypt-hashed
                password (<code className="font-mono text-xs">10</code> salt rounds; plaintext
                passwords are never stored), study domain, and optional avatar choice.
              </li>
              <li>
                <strong>Study &amp; Telemetry Data:</strong> Generated quizzes, question tags,
                confidence ratings, attempt scores, study streaks, and any support tickets you
                submit.
              </li>
              <li>
                <strong>Zero Third-Party Ad Sharing:</strong> QuizForge never sells or rents your
                study material, scores, or contact details to advertisers or data brokers.
              </li>
            </ul>
          </article>

          <article
            id="privacy-files"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <ShieldCheck className="h-4 w-4" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                4. How Uploaded Files Are Safeguarded
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              When you upload a <code className="font-mono text-xs">.pdf</code>,{' '}
              <code className="font-mono text-xs">.docx</code>,{' '}
              <code className="font-mono text-xs">.txt</code>, or{' '}
              <code className="font-mono text-xs">.md</code> file (max{' '}
              <code className="font-mono text-xs">5 MB</code>), it is buffered strictly in volatile
              memory (<code className="font-mono text-xs">Multer memoryStorage</code>), parsed into
              plain text (capped at <code className="font-mono text-xs">25,000</code> characters) to
              generate your quiz, and immediately garbage-collected. Original uploaded documents are{' '}
              <strong>never written to server disk</strong> or stored in permanent file buckets.
            </p>
          </article>

          <article
            id="privacy-rights"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-indigo-500/20 dark:bg-slate-900"
          >
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              5. Your Data Rights (Portability &amp; Deletion)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              You have the right to inspect, export, or delete your personal data at any time. You
              can delete individual quizzes from History, download your full JSON archive below, or
              submit an account deletion request to our support team.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDownloadData}
                disabled={isExporting}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download My Data (JSON)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate('/support', {
                    state: {
                      category: 'account_privacy',
                      subject: 'Account Deletion / Privacy Request',
                    },
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Request Account Deletion via Support</span>
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
