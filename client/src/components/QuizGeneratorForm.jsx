import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  Lightbulb,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import { generateQuiz } from '../api/quizApi.js';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSound } from '../context/SoundContext.jsx';

const SAMPLE_NOTES = `Cellular Respiration & ATP Synthesis

Cellular respiration is the metabolic pathway cells use to convert biochemical energy from nutrients (primarily glucose) into adenosine triphosphate (ATP), releasing carbon dioxide and water as byproducts.

1. Glycolysis (Cytoplasm):
- Anaerobic process (requires no oxygen).
- Splits one 6-carbon glucose molecule into two 3-carbon pyruvate molecules.
- Net yield: 2 ATP (via substrate-level phosphorylation) and 2 NADH.

2. Pyruvate Oxidation & Citric Acid Cycle / Krebs Cycle (Mitochondrial Matrix):
- Pyruvate is converted to Acetyl-CoA, releasing CO2 and generating NADH.
- Each turn of the Citric Acid Cycle oxidizes Acetyl-CoA, producing 3 NADH, 1 FADH2, 1 GTP/ATP, and 2 CO2 per acetyl group.

3. Oxidative Phosphorylation (Inner Mitochondrial Membrane):
- Electron Transport Chain (ETC): NADH and FADH2 donate high-energy electrons to protein complexes, pumping protons (H+) into the intermembrane space to establish an electrochemical gradient.
- Oxygen serves as the final electron acceptor, combining with electrons and H+ to form H2O.
- Chemiosmosis via ATP Synthase harnesses the proton gradient to synthesize roughly 28-32 ATP per glucose molecule.`;

function getSampleTopicsForDomain(domain = '') {
  const lower = domain.toLowerCase();
  if (lower.includes('artificial intelligence') || lower.includes('data science')) {
    return [
      'Transformer Attention & Self-Attention',
      'Gradient Descent & Backpropagation',
      'Bias-Variance Tradeoff & Regularization',
    ];
  }
  if (lower.includes('electrical') || lower.includes('electronics')) {
    return [
      'MOSFETs & CMOS Logic Gates',
      'Fourier Transform & Signal Filtering',
      'Op-Amp Inverting & Non-Inverting Circuits',
    ];
  }
  if (lower.includes('mechanical') || lower.includes('civil')) {
    return [
      'Laws of Thermodynamics & Carnot Cycle',
      'Stress-Strain Curves & Bending Moments',
      'Bernoulli Equation in Fluid Mechanics',
    ];
  }
  if (lower.includes('medical') || lower.includes('life sciences')) {
    return [
      'Photosynthesis & Cellular Respiration',
      'Cardiac Cycle & Action Potentials',
      'DNA Replication & Transcription Enzymes',
    ];
  }
  if (lower.includes('commerce') || lower.includes('finance')) {
    return [
      'Time Value of Money & NPV Valuation',
      'Balance Sheet vs Cash Flow Statement',
      'Monetary Policy & Inflation Targeting',
    ];
  }
  if (lower.includes('law') || lower.includes('humanities')) {
    return [
      'Constitutional Separation of Powers',
      'Contract Law: Offer, Acceptance & Consideration',
      'Industrial Revolution Causes & Impact',
    ];
  }
  if (lower.includes('gate') || lower.includes('upsc') || lower.includes('competitive')) {
    return [
      'Indian Polity: Fundamental Rights & Writs',
      'Operating Systems: Deadlocks & Scheduling',
      'Quantitative Aptitude: Permutations & Probability',
    ];
  }
  // Default CS & Engineering or custom
  return [
    'REST APIs & HTTP Status Codes',
    'Operating Systems: Paging & Virtual Memory',
    'Graph Algorithms: Dijkstra vs Bellman-Ford',
  ];
}

const QUESTION_COUNTS = [5, 10, 15, 25, 50];
const FORMAT_OPTIONS = [
  { id: 'mcq', label: 'MCQ Only', short: 'MCQ Only' },
  { id: 'true_false', label: 'True / False', short: 'True / False' },
  { id: 'fill_blank', label: 'Fill in the Blanks', short: 'Fill in the Blanks' },
  { id: 'mixed', label: 'Mixed', short: 'Mixed Formats' },
];
const DIFFICULTIES = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];
const TIMER_OPTIONS = [
  { minutes: 0, label: 'Untimed' },
  { minutes: 5, label: '5 Mins' },
  { minutes: 10, label: '10 Mins' },
  { minutes: 15, label: '15 Mins' },
];

const PROGRESS_STEPS = [
  'Parsing content...',
  'Drafting questions with Gemini...',
  'Shuffling & securing answers...',
];

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function QuizGeneratorForm({ onError, onSummaryChange }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { preferences } = usePreferences();
  const { user } = useAuth();
  const { playSelect, playClick } = useSound();

  const [sourceType, setSourceType] = useState(location.state?.sourceType || 'topic');
  const [topic, setTopic] = useState(location.state?.topic || '');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [numQuestions, setNumQuestions] = useState(preferences.numQuestions);
  const [customCountInput, setCustomCountInput] = useState(
    QUESTION_COUNTS.includes(preferences.numQuestions) ? '' : String(preferences.numQuestions)
  );
  const [difficulty, setDifficulty] = useState(preferences.difficulty);
  const [questionMode, setQuestionMode] = useState(preferences.questionMode);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [progressStep, setProgressStep] = useState(0);

  const fileInputRef = useRef(null);

  useEffect(() => {
    setNumQuestions(preferences.numQuestions);
    setCustomCountInput(
      QUESTION_COUNTS.includes(preferences.numQuestions) ? '' : String(preferences.numQuestions)
    );
    setDifficulty(preferences.difficulty);
    setQuestionMode(preferences.questionMode);
  }, [preferences.numQuestions, preferences.difficulty, preferences.questionMode]);

  useEffect(() => {
    if (!isLoading) {
      setProgressStep(0);
      return undefined;
    }
    const t1 = setTimeout(() => setProgressStep(1), 900);
    const t2 = setTimeout(() => setProgressStep(2), numQuestions > 20 ? 5500 : 2800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isLoading, numQuestions]);

  const quickTopics = useMemo(
    () => getSampleTopicsForDomain(user?.domain),
    [user?.domain]
  );

  function handlePresetCountSelect(count) {
    playSelect();
    setNumQuestions(count);
    setCustomCountInput('');
  }

  function handleCustomCountChange(rawValue) {
    setCustomCountInput(rawValue);
    if (rawValue === '') return;
    const parsed = parseInt(rawValue, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.min(Math.max(parsed, 1), 120);
      setNumQuestions(clamped);
    }
  }

  function handleFileSelect(selected) {
    if (!selected) return;
    setFile(selected);
    setSourceType('file');
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      handleFileSelect(dropped);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    onError('');

    if (sourceType === 'topic' && topic.trim().length < 2) {
      onError('Please enter a study topic (at least 2 characters).');
      return;
    }

    if (sourceType === 'notes' && notes.trim().length < 50) {
      onError('Please paste at least 50 characters of study notes.');
      return;
    }

    if (sourceType === 'file' && !file) {
      onError('Please select a .pdf, .docx, .txt, or .md file to upload.');
      return;
    }

    const safeCount = Math.min(Math.max(parseInt(numQuestions, 10) || 5, 1), 120);

    setIsLoading(true);
    try {
      const data = await generateQuiz({
        sourceType,
        content: sourceType === 'topic' ? topic.trim() : notes.trim(),
        file: sourceType === 'file' ? file : null,
        numQuestions: safeCount,
        difficulty,
        questionMode,
        timeLimitMinutes,
      });
      if (onSummaryChange) onSummaryChange();
      playSelect();
      navigate(`/quiz/${data.quiz._id}`, { state: { quiz: data.quiz } });
    } catch (err) {
      onError(err.message || 'Failed to generate quiz. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  const activeText = sourceType === 'topic' ? topic : sourceType === 'notes' ? notes : '';
  const activeWords = activeText.trim() ? activeText.trim().split(/\s+/).length : 0;
  const formatLabel =
    FORMAT_OPTIONS.find((f) => f.id === questionMode)?.short || 'MCQ Only';
  const timerLabel = timeLimitMinutes > 0 ? `${timeLimitMinutes}m Timed` : 'Untimed';
  const diffLabel = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
  const batchCount = Math.ceil(numQuestions / 20);

  return (
    <section className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          Studio Generator
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Craft your next study session
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400 sm:text-base">
          Feed in a topic, raw lecture notes, or a PDF/DOCX file, then configure up to 120 questions
          in MCQ, True/False, Fill in the Blanks, or Mixed format.
        </p>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        onSubmit={handleSubmit}
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* Left Column (lg:col-span-7): Source Input */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:p-6 lg:col-span-7">
          <div>
            <div
              className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950"
              role="tablist"
              aria-label="Quiz source mode"
            >
              {[
                { id: 'topic', label: 'Topic', icon: Lightbulb },
                { id: 'notes', label: 'Notes', icon: FileText },
                { id: 'file', label: 'File Upload', icon: UploadCloud },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = sourceType === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      playClick();
                      setSourceType(tab.id);
                    }}
                    disabled={isLoading}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all duration-200 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5">
              {sourceType === 'topic' && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="topic-input"
                      className="block text-sm font-bold text-slate-800 dark:text-slate-200"
                    >
                      Study Topic or Concept
                    </label>
                    <input
                      id="topic-input"
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      disabled={isLoading}
                      placeholder="e.g., Operating Systems Virtual Memory, French Revolution, Big-O Notation..."
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-indigo-500/15 dark:bg-slate-950/60">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Quick-Try Sample Topics{' '}
                      {user?.domain ? `(${user.domain})` : ''}
                    </span>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {quickTopics.map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => {
                            playSelect();
                            setTopic(sample);
                          }}
                          disabled={isLoading}
                          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-400/50 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3 text-indigo-500" />
                          <span>{sample}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {sourceType === 'notes' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="notes-input"
                      className="block text-sm font-bold text-slate-800 dark:text-slate-200"
                    >
                      Paste Study Notes
                    </label>
                    <button
                      type="button"
                      onClick={() => setNotes(SAMPLE_NOTES)}
                      disabled={isLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/15 cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>Load Sample Notes</span>
                    </button>
                  </div>
                  <textarea
                    id="notes-input"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={isLoading}
                    rows={12}
                    placeholder="Paste lecture notes, textbook excerpts, or study summaries here (minimum 50 characters)..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
                  />
                </div>
              )}

              {sourceType === 'file' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      Upload Study Document
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      .pdf, .docx, .txt, .md (max 5 MB)
                    </span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    hidden
                    onChange={(e) => handleFileSelect(e.target.files?.[0])}
                  />

                  {!file ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-all duration-200 cursor-pointer ${
                        isDragging
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15'
                          : 'border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-indigo-500/50 dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-indigo-600 shadow-xs dark:border-indigo-500/20 dark:bg-slate-900 dark:text-indigo-400">
                        <UploadCloud className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                        Drag and drop your document here, or click to browse
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Text-based PDFs, Word documents (.docx), Markdown, or plain text
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/15">
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText className="h-6 w-6 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {file.name}
                          </p>
                          <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                            {formatBytes(file.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Remove</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Live Word / Character Counter */}
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-mono text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {sourceType === 'file' ? (
              <>
                <span>{file ? `Selected: ${file.name}` : 'No file selected'}</span>
                <span>{file ? formatBytes(file.size) : '5 MB limit'}</span>
              </>
            ) : (
              <>
                <span>{activeWords} words</span>
                <span>
                  {activeText.length.toLocaleString()} /{' '}
                  {sourceType === 'topic' ? '500' : '25,000'} chars
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Column (lg:col-span-5): Quiz Configuration Panel */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 dark:border-indigo-500/20 dark:bg-slate-900 sm:p-6 lg:col-span-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Quiz Configuration
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-400">Up to 120 Qs</span>
            </div>

            {/* Question Count: 5 Presets + Custom (1-120) */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Question Count
              </span>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {QUESTION_COUNTS.map((count) => {
                  const active = numQuestions === count && customCountInput === '';
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => handlePresetCountSelect(count)}
                      disabled={isLoading}
                      className={`rounded-xl border px-2 py-2 text-xs font-mono font-bold transition-all duration-200 cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={customCountInput}
                  onChange={(e) => handleCustomCountChange(e.target.value)}
                  disabled={isLoading}
                  placeholder="Custom (1–120)"
                  aria-label="Custom question count (1 to 120)"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
                />
                <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-2 text-xs font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {numQuestions} Qs
                </span>
              </div>

              {numQuestions > 20 && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Max 120 questions (auto-batched across {batchCount} Gemini calls for high
                    accuracy)
                  </span>
                </p>
              )}
            </div>

            {/* 4 Question Format Cards */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Question Format
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {FORMAT_OPTIONS.map((opt) => {
                  const active = questionMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setQuestionMode(opt.id)}
                      disabled={isLoading}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-all duration-200 cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Difficulty */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Difficulty
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((item) => {
                  const active = difficulty === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDifficulty(item.id)}
                      disabled={isLoading}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition-all duration-200 cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Timer */}
            <div>
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                Timer
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TIMER_OPTIONS.map((opt) => {
                  const active = timeLimitMinutes === opt.minutes;
                  return (
                    <button
                      key={opt.minutes}
                      type="button"
                      onClick={() => setTimeLimitMinutes(opt.minutes)}
                      disabled={isLoading}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-all duration-200 cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {isLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/80 p-3.5 dark:border-indigo-500/30 dark:bg-indigo-500/10"
              >
                {PROGRESS_STEPS.map((label, idx) => {
                  const isDone = idx < progressStep;
                  const isActive = idx === progressStep;
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-2.5 text-xs font-semibold transition-opacity duration-200 ${
                        isDone
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isActive
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : isActive ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-600 dark:text-indigo-400" />
                      ) : (
                        <span className="h-4 w-4 shrink-0 rounded-full border border-slate-300 dark:border-slate-600" />
                      )}
                      <span>
                        {label}
                        {idx === 1 && numQuestions > 20 ? ` (${batchCount} batches)` : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                Ready:{' '}
                <span className="text-indigo-600 dark:text-indigo-400">{numQuestions} Qs</span> ·{' '}
                {formatLabel} · {diffLabel} · {timerLabel}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Forging {numQuestions}-Question Quiz...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Quiz</span>
                </>
              )}
            </button>
          </div>
        </div>
      </motion.form>
    </section>
  );
}
