import { GoogleGenAI, Type } from '@google/genai';

const VALID_QUESTION_TYPES = new Set(['mcq', 'true_false', 'fill_blank']);
const VALID_QUESTION_MODES = new Set(['mcq', 'true_false', 'fill_blank', 'mixed']);
const VALID_CONFIDENCES = new Set(['low', 'medium', 'high']);

export const MAX_QUESTIONS_PER_QUIZ = 120;
export const BATCH_SIZE = 20;

const quizResponseSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Concise, descriptive title for this study quiz.',
    },
    tags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 3 short topic tags (1-3 words each) summarizing the quiz concepts.',
    },
    questions: {
      type: Type.ARRAY,
      description: 'Generated study quiz questions.',
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: ['mcq', 'true_false', 'fill_blank'],
            description: 'Question format type.',
          },
          question: {
            type: Type.STRING,
            description:
              'Clear question text. For fill_blank questions, include "___" where the missing word/phrase belongs.',
          },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              '4 distinct options for mcq, ["True", "False"] for true_false, or [] for fill_blank.',
          },
          correctIndex: {
            type: Type.INTEGER,
            nullable: true,
            description: '0-3 for mcq, 0-1 for true_false, or null for fill_blank.',
          },
          acceptedAnswers: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              '1-3 accepted short text answers for fill_blank, or [] for mcq and true_false.',
          },
          explanation: {
            type: Type.STRING,
            description: 'Clear explanation of why the correct answer is right.',
          },
        },
        required: [
          'type',
          'question',
          'options',
          'correctIndex',
          'acceptedAnswers',
          'explanation',
        ],
      },
    },
  },
  required: ['title', 'tags', 'questions'],
};

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please set a valid key in server/.env.'
    );
    err.statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Clamp requested question count cleanly into 1..120.
 */
export function clampQuestionCount(rawCount, fallback = 5) {
  const parsed = parseInt(rawCount, 10);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) return fallback;
  return Math.min(Math.max(parsed, 1), MAX_QUESTIONS_PER_QUIZ);
}

/**
 * Fisher-Yates shuffle on an MCQ question's 4 options while updating correctIndex
 * to track the original correct answer's new position.
 */
export function shuffleQuestionOptions(question, rng = Math.random) {
  const indexed = question.options.map((text, idx) => ({
    text,
    isCorrect: idx === question.correctIndex,
  }));

  for (let i = indexed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }

  return {
    type: question.type || 'mcq',
    question: question.question,
    options: indexed.map((item) => item.text),
    correctIndex: indexed.findIndex((item) => item.isCorrect),
    acceptedAnswers: [],
    explanation: question.explanation,
  };
}

/**
 * Validate & normalize an array of raw questions according to `questionMode`,
 * deduplicating globally against `seenQuestions`.
 */
export function normalizeQuestionList(
  rawQuestions = [],
  { questionMode = 'mcq', rng = Math.random, seenQuestions = new Set() } = {}
) {
  const normalizedMode = VALID_QUESTION_MODES.has(questionMode) ? questionMode : 'mcq';
  const validQuestions = [];

  for (const rawQ of rawQuestions) {
    if (!rawQ || typeof rawQ !== 'object') continue;

    const rawType = VALID_QUESTION_TYPES.has(rawQ.type) ? rawQ.type : 'mcq';
    const type = normalizedMode === 'mixed' ? rawType : normalizedMode;

    const questionText = typeof rawQ.question === 'string' ? rawQ.question.trim() : '';
    const explanation = typeof rawQ.explanation === 'string' ? rawQ.explanation.trim() : '';
    if (!questionText || !explanation) continue;

    const normalizedQuestionKey = questionText.toLowerCase().replace(/\s+/g, ' ');
    if (seenQuestions.has(normalizedQuestionKey)) continue;

    if (type === 'mcq') {
      const rawOptions = Array.isArray(rawQ.options) ? rawQ.options : [];
      const correctIndex = rawQ.correctIndex;
      if (rawOptions.length !== 4) continue;

      const trimmedOptions = rawOptions.map((opt) =>
        typeof opt === 'string' ? opt.trim() : String(opt ?? '').trim()
      );
      if (trimmedOptions.some((opt) => opt.length === 0)) continue;

      const uniqueLower = new Set(trimmedOptions.map((opt) => opt.toLowerCase()));
      if (uniqueLower.size !== 4) continue;

      if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) continue;

      seenQuestions.add(normalizedQuestionKey);
      validQuestions.push(
        shuffleQuestionOptions(
          {
            type: 'mcq',
            question: questionText,
            options: trimmedOptions,
            correctIndex,
            explanation,
          },
          rng
        )
      );
    } else if (type === 'true_false') {
      const correctIndex = rawQ.correctIndex;
      if (!Number.isInteger(correctIndex) || (correctIndex !== 0 && correctIndex !== 1)) {
        continue;
      }

      seenQuestions.add(normalizedQuestionKey);
      validQuestions.push({
        type: 'true_false',
        question: questionText,
        options: ['True', 'False'],
        correctIndex,
        acceptedAnswers: [],
        explanation,
      });
    } else if (type === 'fill_blank') {
      const rawAccepted = Array.isArray(rawQ.acceptedAnswers) ? rawQ.acceptedAnswers : [];
      const cleanedAccepted = [
        ...new Set(
          rawAccepted
            .map((ans) => (typeof ans === 'string' ? ans.trim() : String(ans ?? '').trim()))
            .filter(Boolean)
        ),
      ].slice(0, 3);

      if (cleanedAccepted.length === 0) continue;

      const ensuredQuestion = /_{3,}/.test(questionText)
        ? questionText
        : `${questionText.replace(/[.?]+$/, '')} ___.`;

      seenQuestions.add(normalizedQuestionKey);
      validQuestions.push({
        type: 'fill_blank',
        question: ensuredQuestion,
        options: [],
        correctIndex: null,
        acceptedAnswers: cleanedAccepted,
        explanation,
      });
    }
  }

  return validQuestions;
}

/**
 * Mandatory post-processing guardrails across mcq, true_false, fill_blank, and mixed formats:
 * 1. Validate format-specific options, correctIndex, and acceptedAnswers.
 * 2. Deduplicate questions by normalized question text.
 * 3. Shuffle MCQ options using Fisher-Yates and update correctIndex.
 * 4. Enforce at least `Math.min(numQuestions, 3)` valid questions.
 */
export function validateAndProcessQuiz(
  rawQuiz,
  numQuestions = 5,
  rng = Math.random,
  questionMode = 'mcq'
) {
  if (!rawQuiz || !Array.isArray(rawQuiz.questions)) {
    const err = new Error('AI returned a malformed quiz structure. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  const clampedCount = clampQuestionCount(numQuestions, 5);
  const validQuestions = normalizeQuestionList(rawQuiz.questions, {
    questionMode,
    rng,
  }).slice(0, clampedCount);

  const minRequired = Math.min(clampedCount, 3);
  if (validQuestions.length < minRequired) {
    const err = new Error(
      'Unable to generate enough valid, distinct questions from the provided input. Please retry with more detailed study material.'
    );
    err.statusCode = 422;
    throw err;
  }

  const title =
    typeof rawQuiz.title === 'string' && rawQuiz.title.trim()
      ? rawQuiz.title.trim().slice(0, 200)
      : 'Study Quiz';

  const tags = Array.isArray(rawQuiz.tags)
    ? [...new Set(rawQuiz.tags.map((t) => String(t || '').trim()).filter(Boolean))].slice(0, 3)
    : [];

  return {
    title,
    tags,
    questions: validQuestions,
  };
}

function getModeInstruction(questionMode, batchCount) {
  if (questionMode === 'true_false') {
    return `Generate STRICTLY "true_false" questions:
- Every question must have "type": "true_false", a clear declarative statement, "options": ["True", "False"], integer "correctIndex" (0 for True, 1 for False), and "acceptedAnswers": [].`;
  }

  if (questionMode === 'fill_blank') {
    return `Generate STRICTLY "fill_blank" questions:
- Every question must have "type": "fill_blank", include "___" in the "question" where the missing key term or short phrase belongs, set "options": [], "correctIndex": null, and provide 1-3 concise exact answers in "acceptedAnswers".`;
  }

  if (questionMode === 'mixed') {
    return `Generate a MIXED format batch with roughly 60% "mcq", 20% "true_false", and 20% "fill_blank" questions${
      batchCount >= 5 ? ' (include at least one of each type)' : ''
    }:
- For "mcq": provide 4 distinct, non-empty options (no "All of the above" / "None of the above"), integer "correctIndex" (0-3), and "acceptedAnswers": [].
- For "true_false": write a clear declarative statement, set "options": ["True", "False"], integer "correctIndex" (0 for True, 1 for False), and "acceptedAnswers": [].
- For "fill_blank": include "___" in the "question" where the key term belongs, set "options": [], "correctIndex": null, and provide 1-3 concise accepted answers in "acceptedAnswers".`;
  }

  return `Generate STRICTLY "mcq" questions:
- Every question must have "type": "mcq", 4 distinct non-empty options (no "All of the above" / "None of the above"), integer "correctIndex" (0-3), and "acceptedAnswers": [].`;
}

async function callGeminiForBatch({
  ai,
  model,
  sourceType,
  content,
  batchCount,
  difficulty,
  questionMode,
  avoidQuestions = [],
}) {
  const difficultyGuidance = {
    easy: 'Focus on foundational concepts, clear definitions, and direct recall.',
    medium: 'Blend conceptual understanding, relationships, and practical application.',
    hard: 'Emphasize deeper analysis, subtle distinctions, edge cases, and strong distractors.',
  }[difficulty] || 'Blend conceptual understanding and practical application.';

  const sourcePrompt =
    sourceType === 'topic'
      ? `TOPIC:\n"${content}"`
      : `STUDY MATERIAL (${sourceType.toUpperCase()}):\n"""\n${content}\n"""`;

  const avoidClause =
    avoidQuestions.length > 0
      ? `\n\nDO NOT repeat or closely paraphrase any of these already-generated questions:\n${avoidQuestions
          .slice(-40)
          .map((q, i) => `${i + 1}. ${q}`)
          .join('\n')}`
      : '';

  const systemInstruction = `You are QuizForge, an expert educator and assessment designer.
Generate a high-quality ${batchCount}-question study quiz batch at "${difficulty}" difficulty.
Rules:
1. Return a concise "title" and 2-3 short topic "tags".
2. Return exactly ${batchCount} distinct, non-overlapping questions.
3. ${getModeInstruction(questionMode, batchCount)}
4. Every question must include a concise, accurate "explanation" explaining why the answer is correct.
5. Difficulty guideline: ${difficultyGuidance}
6. When study material or a file is provided, ground every question strictly in that material.`;

  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents: `Create ${batchCount} unique ${difficulty} (${questionMode}) questions from the following input.${avoidClause}\n\n${sourcePrompt}`,
      config: {
        systemInstruction,
        temperature: difficulty === 'hard' ? 0.6 : difficulty === 'easy' ? 0.3 : 0.48,
        responseMimeType: 'application/json',
        responseSchema: quizResponseSchema,
      },
    });
  } catch (apiErr) {
    let msg = apiErr?.message || 'Failed to generate quiz with Gemini API.';
    try {
      const parsedErr = JSON.parse(msg);
      if (parsedErr?.error?.message) {
        msg = parsedErr.error.message;
      }
    } catch {
      // Keep original error message
    }
    const err = new Error(msg);
    err.statusCode =
      apiErr?.status && apiErr.status >= 400 && apiErr.status < 600 ? apiErr.status : 502;
    throw err;
  }

  const text = response?.text;
  if (!text) {
    const err = new Error('Gemini returned an empty response. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  try {
    return JSON.parse(text);
  } catch {
    const err = new Error('Gemini returned invalid JSON. Please try again.');
    err.statusCode = 502;
    throw err;
  }
}

/**
 * Generate a structured study quiz (1..120 questions) via Google Gen AI SDK,
 * automatically chunking requests >20 questions into batches of up to 20 with global deduplication.
 */
export async function generateValidatedQuiz({
  sourceType,
  content,
  numQuestions = 5,
  difficulty = 'medium',
  questionMode = 'mcq',
  _batchFetcher = null,
}) {
  const clampedCount = clampQuestionCount(numQuestions, 5);
  const normalizedMode = VALID_QUESTION_MODES.has(questionMode) ? questionMode : 'mcq';
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const ai = _batchFetcher ? null : getGeminiClient();

  const seenQuestions = new Set();
  const collectedQuestions = [];
  let quizTitle = '';
  let quizTags = [];

  const maxBatches = Math.ceil(clampedCount / BATCH_SIZE) + 1;
  let batchIndex = 0;

  while (collectedQuestions.length < clampedCount && batchIndex < maxBatches) {
    const remaining = clampedCount - collectedQuestions.length;
    const batchCount = Math.min(remaining, BATCH_SIZE);
    const avoidQuestions = collectedQuestions.map((q) => q.question);

    const rawBatch = _batchFetcher
      ? await _batchFetcher({
          sourceType,
          content,
          batchCount,
          difficulty,
          questionMode: normalizedMode,
          avoidQuestions,
          batchIndex,
        })
      : await callGeminiForBatch({
          ai,
          model,
          sourceType,
          content,
          batchCount,
          difficulty,
          questionMode: normalizedMode,
          avoidQuestions,
        });

    if (!quizTitle && typeof rawBatch?.title === 'string' && rawBatch.title.trim()) {
      quizTitle = rawBatch.title.trim().slice(0, 200);
    }
    if (quizTags.length === 0 && Array.isArray(rawBatch?.tags)) {
      quizTags = [
        ...new Set(rawBatch.tags.map((t) => String(t || '').trim()).filter(Boolean)),
      ].slice(0, 3);
    }

    const batchValid = normalizeQuestionList(rawBatch?.questions || [], {
      questionMode: normalizedMode,
      seenQuestions,
    });
    collectedQuestions.push(...batchValid);
    batchIndex += 1;
  }

  const finalQuestions = collectedQuestions.slice(0, clampedCount);
  const minRequired = Math.min(clampedCount, 3);

  if (finalQuestions.length < minRequired) {
    const err = new Error(
      'Unable to generate enough valid, distinct questions from the provided input. Please retry with more detailed study material.'
    );
    err.statusCode = 422;
    throw err;
  }

  return {
    title: quizTitle || 'Study Quiz',
    tags: quizTags,
    questions: finalQuestions,
  };
}

export const generateQuiz = generateValidatedQuiz;

/**
 * Strip sensitive answer fields before sending a quiz to the browser.
 */
export function sanitizeQuizForClient(quizDoc) {
  const plain = typeof quizDoc.toObject === 'function' ? quizDoc.toObject() : quizDoc;

  return {
    _id: plain._id,
    title: plain.title,
    sourceType: plain.sourceType,
    difficulty: plain.difficulty,
    questionMode: plain.questionMode || 'mcq',
    timeLimitMinutes: plain.timeLimitMinutes ?? 0,
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    createdAt: plain.createdAt,
    questions: (plain.questions || []).map((q) => ({
      _id: q._id,
      type: q.type || 'mcq',
      question: q.question,
      options: Array.isArray(q.options) ? q.options : [],
    })),
  };
}

/**
 * Normalize fill-in-the-blank text: lowercase, strip punctuation, collapse whitespace, trim.
 */
export function normalizeFillBlankText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Evaluate a single question's answer across mcq, true_false, and fill_blank.
 */
export function evaluateSingleAnswer(question, rawAnswer) {
  const qType = question.type || 'mcq';

  if (qType === 'fill_blank') {
    const userAnswer = typeof rawAnswer === 'string' ? rawAnswer.trim() : '';
    const normalizedUser = normalizeFillBlankText(userAnswer);
    const accepted = Array.isArray(question.acceptedAnswers) ? question.acceptedAnswers : [];

    const isCorrect =
      normalizedUser.length > 0 &&
      accepted.some((candidate) => {
        const normCandidate = normalizeFillBlankText(candidate);
        return normCandidate.length > 0 && normCandidate === normalizedUser;
      });

    return {
      userAnswer,
      isCorrect,
    };
  }

  const maxIndex = qType === 'true_false' ? 1 : 3;
  const parsedIndex = Number.isInteger(rawAnswer) ? rawAnswer : -1;
  const userAnswer = parsedIndex >= 0 && parsedIndex <= maxIndex ? parsedIndex : -1;
  const isCorrect = userAnswer === question.correctIndex;

  return {
    userAnswer,
    isCorrect,
  };
}

/**
 * Grade user answers and confidence ratings server-side.
 */
export function gradeQuizAttempt(questions, rawAnswers = [], rawConfidences = []) {
  const userAnswers = [];
  const confidences = [];
  let score = 0;
  let misconceptionCount = 0;

  const results = questions.map((q, index) => {
    const qType = q.type || 'mcq';
    const rawConf = rawConfidences[index];
    const confidence = VALID_CONFIDENCES.has(rawConf) ? rawConf : 'medium';

    const { userAnswer, isCorrect } = evaluateSingleAnswer(q, rawAnswers[index]);
    const isMisconception = !isCorrect && confidence === 'high';

    if (isCorrect) score += 1;
    if (isMisconception) misconceptionCount += 1;

    userAnswers.push(userAnswer);
    confidences.push(confidence);

    return {
      questionId: q._id,
      type: qType,
      question: q.question,
      options: Array.isArray(q.options) ? q.options : [],
      userAnswer,
      correctIndex: qType === 'fill_blank' ? null : q.correctIndex,
      acceptedAnswers: qType === 'fill_blank' ? q.acceptedAnswers || [] : [],
      isCorrect,
      confidence,
      isMisconception,
      explanation: q.explanation,
    };
  });

  const totalQuestions = questions.length;
  const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

  return {
    userAnswers,
    confidences,
    score,
    totalQuestions,
    percentage,
    misconceptionCount,
    results,
  };
}

/**
 * Contextual "Ask AI Tutor" follow-up responder for a single quiz question.
 */
export async function askAiTutor({
  questionObj,
  userAnswer,
  followUpMessage,
  chatHistory = [],
  _tutorCaller = null,
}) {
  const qType = questionObj.type || 'mcq';
  const correctAnswerText =
    qType === 'fill_blank'
      ? (questionObj.acceptedAnswers || []).join(' / ')
      : questionObj.options?.[questionObj.correctIndex] ?? '';

  let userAnswerText = 'No answer provided';
  if (qType === 'fill_blank') {
    if (typeof userAnswer === 'string' && userAnswer.trim()) {
      userAnswerText = userAnswer.trim();
    }
  } else if (Number.isInteger(userAnswer) && userAnswer >= 0) {
    userAnswerText = questionObj.options?.[userAnswer] ?? `Option ${userAnswer + 1}`;
  }

  const optionsSummary =
    Array.isArray(questionObj.options) && questionObj.options.length > 0
      ? `Options:\n${questionObj.options.map((o, i) => `  ${i + 1}. ${o}`).join('\n')}`
      : 'Question format: Fill-in-the-blank';

  const historyLines = Array.isArray(chatHistory)
    ? chatHistory
        .slice(-6)
        .map((m) => {
          const role = m?.role === 'assistant' ? 'Tutor' : 'Student';
          const text = String(m?.content || '').trim().slice(0, 400);
          return text ? `${role}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n')
    : '';

  const systemInstruction = `You are QuizForge AI Tutor, a supportive, concise, and crystal-clear study coach.
Explain concepts directly, clarify why the student's chosen answer was right or wrong, and answer their follow-up question in 2-4 crisp sentences or short bullet points. Keep total length under ~220 words.`;

  const prompt = `QUESTION CONTEXT:
Question: ${questionObj.question}
${optionsSummary}
Student's Answer: ${userAnswerText}
Correct Answer: ${correctAnswerText}
Reference Explanation: ${questionObj.explanation}
${historyLines ? `\nRECENT CONVERSATION:\n${historyLines}\n` : ''}
STUDENT'S FOLLOW-UP QUESTION:
${String(followUpMessage || '').trim()}`;

  if (_tutorCaller) {
    const reply = await _tutorCaller({ systemInstruction, prompt });
    return { reply: String(reply || '').trim() };
  }

  const ai = getGeminiClient();
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.4,
        maxOutputTokens: 320,
      },
    });
  } catch (apiErr) {
    let msg = apiErr?.message || 'AI Tutor could not generate a response right now.';
    try {
      const parsedErr = JSON.parse(msg);
      if (parsedErr?.error?.message) {
        msg = parsedErr.error.message;
      }
    } catch {
      // Keep original error message
    }
    const err = new Error(msg);
    err.statusCode =
      apiErr?.status && apiErr.status >= 400 && apiErr.status < 600 ? apiErr.status : 502;
    throw err;
  }

  const reply = String(response?.text || '').trim();
  if (!reply) {
    const err = new Error('AI Tutor returned an empty reply. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  return { reply };
}

function getSupportFallbackReply(question) {
  const q = String(question || '').toLowerCase();

  if (q.includes('pdf') || q.includes('upload') || q.includes('docx') || q.includes('scan') || q.includes('file')) {
    return 'QuizForge accepts .pdf, .docx, .txt, and .md files up to 5 MB. If a PDF triggers the "< 100 chars / scanned PDF" error, it contains images instead of selectable text—try copying the text into Paste Notes or uploading a .docx/.txt file. Files are parsed in RAM and discarded immediately.';
  }
  if (q.includes('share') || q.includes('link') || q.includes('public') || q.includes('leaderboard')) {
    return 'To share a quiz, open it in Quiz History or Answer Review and toggle "Share Publicly". Friends can play via the /share/:slug link without creating an account and appear on the guest leaderboard.';
  }
  if (q.includes('misconception') || q.includes('confidence')) {
    return 'During a quiz, tag each answer as Low, Medium, or High confidence. Any question you miss with High confidence is saved to your Misconception Bank in the left sidebar, where you can launch a focused Remediation Drill.';
  }
  if (q.includes('export') || q.includes('delete') || q.includes('privacy') || q.includes('data')) {
    return 'Visit Terms & Privacy in the sidebar (or footer) and click "Download My Data (JSON)" to export your profile, quizzes, and tickets anytime. To request account deletion, open a ticket under Account & Privacy in Support & Help.';
  }
  if (q.includes('120') || q.includes('question') || q.includes('limit') || q.includes('rate')) {
    return 'You can generate between 1 and 120 questions per quiz (requests above 20 are automatically batch-chunked and deduplicated). Quiz generation is rate-limited to 10 requests per 15 minutes per IP.';
  }
  if (q.includes('refresh') || q.includes('save') || q.includes('lost') || q.includes('progress')) {
    return 'QuizForge auto-saves your active answers, confidence ratings, flagged questions, and timer locally. Re-open the quiz from History to resume where you left off.';
  }

  return 'I can help with document uploads (.pdf/.docx/.txt/.md up to 5 MB), 1–120 question generation, confidence scoring & Misconception Bank, Daily Due Queue, Flashcards, public sharing, or data export. If you hit an account or bug issue, switch to the "Quick Ticket" tab or open Support & Help (/support).';
}

/**
 * Interactive Customer Support Assistant powered by Gemini with deterministic FAQ fallback.
 */
export async function askSupportAssistant({
  message,
  chatHistory = [],
  _assistantCaller = null,
}) {
  const trimmedMessage = String(message || '').trim().slice(0, 800);
  if (!trimmedMessage) {
    const err = new Error('Please enter a support question.');
    err.statusCode = 400;
    throw err;
  }

  const historyLines = Array.isArray(chatHistory)
    ? chatHistory
        .slice(-6)
        .map((m) => {
          const role = m?.role === 'assistant' ? 'Support' : 'User';
          const text = String(m?.content || '').trim().slice(0, 350);
          return text ? `${role}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n')
    : '';

  const systemInstruction = `You are QuizForge Customer Support Assistant. Answer user questions clearly, concisely (2-4 sentences or short bullets), and accurately based ONLY on these QuizForge product facts:
- Supported uploads: .pdf, .docx, .txt, .md up to 5 MB, parsed strictly in memory (Multer memoryStorage) and never written to disk. Scanned/image-only PDFs with <100 extracted chars are rejected.
- Quiz formats: MCQ Only, True/False, Fill in the Blanks, and Mixed. Supports 1 to 120 questions (auto-batched above 20) and optional exam timers (5, 10, 15 mins).
- Security & Grading: Correct answers and explanations remain hidden server-side until submission.
- Study features: Confidence-Weighted Scoring (High-confidence wrong answers go to Misconception Bank + Remediation Drill), Daily Due Queue (spaced review), Flashcard Vault (3D flip), Topic Analytics, Ask AI Tutor on review, and Crash-Safe local auto-save + F to flag questions.
- Sharing: Users can toggle public share links (/share/:slug) with guest leaderboards (no login needed for guests).
- Rate limits: 10 quiz generations / 15 mins per IP, 5 support tickets / 15 mins per IP.
- Data rights & support: Users can export all personal data as JSON from Terms & Privacy (/terms), or submit a tracked support ticket in Customer Support (/support) or email support@quizforge.app.
If a user reports an unresolved bug, billing/account issue, or requests deletion, advise them to submit a support ticket.`;

  const prompt = `${historyLines ? `CONVERSATION HISTORY:\n${historyLines}\n\n` : ''}USER QUESTION:\n${trimmedMessage}`;

  if (_assistantCaller) {
    const reply = await _assistantCaller({ systemInstruction, prompt });
    return { reply: String(reply || '').trim(), source: 'ai' };
  }

  if (!process.env.GEMINI_API_KEY) {
    return { reply: getSupportFallbackReply(trimmedMessage), source: 'knowledge_base' };
  }

  try {
    const ai = getGeminiClient();
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.3,
        maxOutputTokens: 260,
      },
    });
    const reply = String(response?.text || '').trim();
    if (!reply) {
      return { reply: getSupportFallbackReply(trimmedMessage), source: 'knowledge_base' };
    }
    return { reply, source: 'ai' };
  } catch {
    return { reply: getSupportFallbackReply(trimmedMessage), source: 'knowledge_base' };
  }
}
