import crypto from 'crypto';
import express from 'express';
import mongoose from 'mongoose';
import Quiz from '../models/Quiz.js';
import User, { computeUpdatedStreak } from '../models/User.js';
import { protect } from '../middleware/authMiddleware.js';
import { handleStudyUpload } from '../middleware/upload.js';
import { generateLimiter, tutorLimiter } from '../middleware/rateLimiter.js';
import { parseStudyInput } from '../services/parserService.js';
import {
  askAiTutor,
  clampQuestionCount,
  evaluateSingleAnswer,
  generateValidatedQuiz,
  gradeQuizAttempt,
  sanitizeQuizForClient,
  shuffleQuestionOptions,
} from '../services/geminiService.js';
import {
  aggregateTopicAnalytics,
  collectDailyDueQuestions,
  collectUserMisconceptions,
  evaluateQuestionDueStatus,
} from '../services/studyAnalyticsService.js';

const router = express.Router();

const ALLOWED_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const ALLOWED_SOURCE_TYPES = new Set(['topic', 'notes', 'file']);
const ALLOWED_TIME_LIMITS = new Set([0, 5, 10, 15]);
const ALLOWED_QUESTION_MODES = new Set(['mcq', 'true_false', 'fill_blank', 'mixed']);

function sortLeaderboardEntries(entries = []) {
  return [...entries].sort((a, b) => {
    if ((b.percentage ?? 0) !== (a.percentage ?? 0)) {
      return (b.percentage ?? 0) - (a.percentage ?? 0);
    }
    if ((a.timeTakenSeconds ?? 0) !== (b.timeTakenSeconds ?? 0)) {
      return (a.timeTakenSeconds ?? 0) - (b.timeTakenSeconds ?? 0);
    }
    return new Date(a.submittedAt || 0) - new Date(b.submittedAt || 0);
  });
}

function validateObjectId(id, res) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ error: 'Invalid quiz ID format.' });
    return false;
  }
  return true;
}

function ensureDatabaseConnected(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      error: 'Database is offline. Configure MONGODB_URI in server/.env and restart the server.',
    });
    return false;
  }
  return true;
}

/**
 * GET /api/quizzes/public/:slug
 * Public quiz play & leaderboard (no JWT required when isPublic: true).
 * Answer keys and explanations are strictly stripped via sanitizeQuizForClient.
 */
router.get('/public/:slug', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const slug = String(req.params.slug || '').trim();
    if (!slug || slug.length > 32) {
      return res.status(404).json({ error: 'Shared quiz not found.' });
    }

    const quiz = await Quiz.findOne({ shareSlug: slug, isPublic: true }).lean();
    if (!quiz) {
      return res.status(404).json({ error: 'Shared quiz not found or is private.' });
    }

    const leaderboard = sortLeaderboardEntries(quiz.publicLeaderboard).slice(0, 10);

    res.json({
      quiz: sanitizeQuizForClient(quiz),
      leaderboard,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/quizzes/public/:slug/submit
 * Grade guest answers server-side and record top-50 leaderboard entry.
 */
router.post('/public/:slug/submit', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const slug = String(req.params.slug || '').trim();
    if (!slug || slug.length > 32) {
      return res.status(404).json({ error: 'Shared quiz not found.' });
    }

    const { guestName = '', answers = [], confidences = [], timeTakenSeconds = 0 } =
      req.body || {};

    const trimmedGuest = String(guestName).trim();
    if (!trimmedGuest || trimmedGuest.length > 40) {
      return res
        .status(400)
        .json({ error: 'Guest name is required (1 to 40 characters).' });
    }

    if (!Array.isArray(answers)) {
      return res.status(400).json({ error: 'Body must contain an "answers" array.' });
    }

    const quiz = await Quiz.findOne({ shareSlug: slug, isPublic: true });
    if (!quiz) {
      return res.status(404).json({ error: 'Shared quiz not found or is private.' });
    }

    const sanitizedTime = Math.max(0, Math.round(Number(timeTakenSeconds) || 0));
    const graded = gradeQuizAttempt(
      quiz.questions,
      answers,
      Array.isArray(confidences) ? confidences : []
    );

    quiz.publicLeaderboard.push({
      guestName: trimmedGuest,
      score: graded.score,
      totalQuestions: graded.totalQuestions,
      percentage: graded.percentage,
      timeTakenSeconds: sanitizedTime,
      submittedAt: new Date(),
    });

    quiz.publicLeaderboard = sortLeaderboardEntries(quiz.publicLeaderboard).slice(0, 50);
    await quiz.save();

    res.json({
      score: graded.score,
      totalQuestions: graded.totalQuestions,
      percentage: graded.percentage,
      misconceptionCount: graded.misconceptionCount,
      timeTakenSeconds: sanitizedTime,
      results: graded.results,
      leaderboard: quiz.publicLeaderboard.slice(0, 10),
    });
  } catch (err) {
    next(err);
  }
});

// All remaining quiz endpoints require authenticated user
router.use(protect);

function cloneQuestionForDrill(q) {
  const qType = q.type || 'mcq';
  if (qType === 'fill_blank') {
    return {
      type: 'fill_blank',
      question: q.question,
      options: [],
      correctIndex: null,
      acceptedAnswers: [...(q.acceptedAnswers || [])],
      explanation: q.explanation,
    };
  }
  if (qType === 'true_false') {
    return {
      type: 'true_false',
      question: q.question,
      options: ['True', 'False'],
      correctIndex: q.correctIndex,
      acceptedAnswers: [],
      explanation: q.explanation,
    };
  }
  return shuffleQuestionOptions({
    type: 'mcq',
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
  });
}

/**
 * GET /api/quizzes/sidebar-summary
 * Lightweight live counts for the left-side navigation table.
 */
router.get('/sidebar-summary', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const [user, quizzes] = await Promise.all([
      User.findById(req.user.id).select('streak').lean(),
      Quiz.find({ userId: req.user.id })
        .select('questions attempts createdAt')
        .lean(),
    ]);

    const now = new Date();
    let dueReviewCount = 0;

    for (const quiz of quizzes) {
      const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
      for (let idx = 0; idx < questions.length; idx += 1) {
        if (evaluateQuestionDueStatus(quiz, questions[idx], idx, now).isDue) {
          dueReviewCount += 1;
        }
      }
    }

    const misconceptions = collectUserMisconceptions(quizzes);

    res.json({
      totalQuizzes: quizzes.length,
      dueReviewCount,
      misconceptionTotal: misconceptions.length,
      studyStreak: user?.streak?.current ?? 0,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quizzes/misconceptions
 * List all questions where the latest attempt had high confidence and an incorrect answer.
 */
router.get('/misconceptions', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const quizzes = await Quiz.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .select('title difficulty questions attempts createdAt')
      .lean();

    const misconceptions = collectUserMisconceptions(quizzes);
    res.json({ misconceptions });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/quizzes/misconceptions/drill
 * Create a focused quiz from up to 10 high-confidence misconception questions.
 */
router.post('/misconceptions/drill', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const quizzes = await Quiz.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .select('title difficulty questions attempts createdAt')
      .lean();

    const misconceptions = collectUserMisconceptions(quizzes).slice(0, 10);
    if (misconceptions.length === 0) {
      return res.status(400).json({
        error: 'No high-confidence misconceptions found to drill right now.',
      });
    }

    const drillQuestions = misconceptions.map((item) => cloneQuestionForDrill(item));
    const hasMixed = drillQuestions.some((q) => q.type !== 'mcq');

    const drillQuiz = await Quiz.create({
      userId: req.user.id,
      title: `Misconception Remediation Drill (${drillQuestions.length} Qs)`,
      sourceType: 'notes',
      difficulty: 'medium',
      questionMode: hasMixed ? 'mixed' : 'mcq',
      timeLimitMinutes: 0,
      tags: ['Misconception Drill', 'Remediation'],
      questions: drillQuestions,
    });

    res.status(201).json({
      quiz: sanitizeQuizForClient(drillQuiz),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quizzes/daily-review
 * Pull up to 10 due/missed questions across all user quizzes (sanitized without answers).
 */
router.get('/daily-review', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const quizzes = await Quiz.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .select('title difficulty questions attempts createdAt')
      .lean();

    const daily = collectDailyDueQuestions(quizzes, 10, new Date());
    res.json(daily);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/quizzes/daily-review/grade
 * Grade one or more daily review answers server-side and record review timestamps.
 */
router.post('/daily-review/grade', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const rawItems = Array.isArray(req.body?.items)
      ? req.body.items
      : req.body?.quizId && req.body?.questionId
        ? [req.body]
        : [];

    if (rawItems.length === 0) {
      return res.status(400).json({
        error: 'Provide { quizId, questionId, userAnswer } or an items array.',
      });
    }

    const quizIds = [
      ...new Set(
        rawItems
          .map((item) => String(item.quizId || ''))
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      ),
    ];

    const quizzes = await Quiz.find({
      _id: { $in: quizIds },
      userId: req.user.id,
    });

    const quizMap = new Map(quizzes.map((q) => [String(q._id), q]));
    const modifiedQuizzes = new Set();
    const results = [];
    const now = new Date();

    for (const item of rawItems) {
      const quiz = quizMap.get(String(item.quizId));
      if (!quiz) continue;

      const question = quiz.questions.id(item.questionId);
      if (!question) continue;

      const qType = question.type || 'mcq';
      const { userAnswer, isCorrect } = evaluateSingleAnswer(question, item.userAnswer);

      question.lastReviewedAt = now;
      question.lastReviewedCorrect = isCorrect;
      modifiedQuizzes.add(quiz);

      results.push({
        quizId: String(quiz._id),
        questionId: String(question._id),
        type: qType,
        userAnswer,
        correctIndex: qType === 'fill_blank' ? null : question.correctIndex,
        acceptedAnswers: qType === 'fill_blank' ? question.acceptedAnswers || [] : [],
        isCorrect,
        explanation: question.explanation,
      });
    }

    if (results.length === 0) {
      return res.status(404).json({ error: 'No matching quiz questions found to grade.' });
    }

    await Promise.all([...modifiedQuizzes].map((q) => q.save()));

    const user = await User.findById(req.user.id);
    if (user) {
      user.streak = computeUpdatedStreak(user.streak);
      await user.save();
    }

    res.json({
      result: results[0],
      results,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quizzes/topic-analytics
 * Aggregate accuracy & misconceptions across quiz.tags sorted lowest accuracy first.
 */
router.get('/topic-analytics', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const quizzes = await Quiz.find({ userId: req.user.id })
      .select('title tags attempts')
      .lean();

    const topics = aggregateTopicAnalytics(quizzes);
    res.json({ topics });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quizzes/stats
 * Aggregated analytics, streak, recent attempt trend, and recent quizzes for Dashboard.
 */
router.get('/stats', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const [user, quizzes] = await Promise.all([
      User.findById(req.user.id).select('streak').lean(),
      Quiz.find({ userId: req.user.id })
        .sort({ createdAt: -1 })
        .select(
          'title sourceType difficulty questionMode timeLimitMinutes tags questions attempts createdAt'
        )
        .lean(),
    ]);

    let totalAttempts = 0;
    let totalPercentage = 0;
    let questionsMastered = 0;
    const allAttempts = [];
    const topicBestMap = new Map();

    for (const quiz of quizzes) {
      const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];
      totalAttempts += attempts.length;

      let quizBest = null;
      for (const att of attempts) {
        const pct = att.percentage ?? 0;
        totalPercentage += pct;
        questionsMastered += att.score ?? 0;
        if (quizBest === null || pct > quizBest) {
          quizBest = pct;
        }
        allAttempts.push({
          quizId: String(quiz._id),
          quizTitle: quiz.title,
          percentage: pct,
          score: att.score ?? 0,
          totalQuestions: att.totalQuestions ?? 0,
          submittedAt: att.submittedAt || quiz.createdAt,
        });
      }

      if (quizBest !== null) {
        const topicLabel = (quiz.tags && quiz.tags[0]) || quiz.title;
        const prev = topicBestMap.get(topicLabel) ?? -1;
        if (quizBest > prev) {
          topicBestMap.set(topicLabel, quizBest);
        }
      }
    }

    let bestTopic = null;
    let bestTopicScore = -1;
    for (const [topic, score] of topicBestMap.entries()) {
      if (score > bestTopicScore) {
        bestTopicScore = score;
        bestTopic = topic;
      }
    }

    allAttempts.sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
    const recentTrend = allAttempts.slice(-7);

    const recentQuizzes = quizzes.slice(0, 3).map((quiz) => {
      const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];
      const bestScore =
        attempts.length > 0 ? Math.max(...attempts.map((a) => a.percentage ?? 0)) : null;

      return {
        _id: quiz._id,
        title: quiz.title,
        sourceType: quiz.sourceType,
        difficulty: quiz.difficulty,
        questionMode: quiz.questionMode || 'mcq',
        timeLimitMinutes: quiz.timeLimitMinutes ?? 0,
        tags: quiz.tags || [],
        questionCount: Array.isArray(quiz.questions) ? quiz.questions.length : 0,
        attemptCount: attempts.length,
        bestScore,
        createdAt: quiz.createdAt,
      };
    });

    res.json({
      totalQuizzes: quizzes.length,
      totalAttempts,
      averageScore: totalAttempts > 0 ? Math.round(totalPercentage / totalAttempts) : 0,
      questionsMastered,
      bestTopic,
      studyStreak: user?.streak?.current ?? 0,
      recentTrend,
      recentQuizzes,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quizzes/history
 * List user's quizzes sorted newest-first with optional search, difficulty, and sourceType filters.
 */
router.get('/history', async (req, res, next) => {
  try {
    if (!ensureDatabaseConnected(res)) return;

    const { search = '', difficulty = '', sourceType = '' } = req.query;
    const query = { userId: req.user.id };

    if (difficulty && ALLOWED_DIFFICULTIES.has(String(difficulty).toLowerCase())) {
      query.difficulty = String(difficulty).toLowerCase();
    }

    if (sourceType && ALLOWED_SOURCE_TYPES.has(String(sourceType).toLowerCase())) {
      query.sourceType = String(sourceType).toLowerCase();
    }

    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [{ title: regex }, { tags: regex }];
    }

    const quizzes = await Quiz.find(query)
      .sort({ createdAt: -1 })
      .select(
        'title sourceType difficulty questionMode timeLimitMinutes tags isPublic shareSlug questions attempts createdAt'
      )
      .lean();

    const history = quizzes.map((quiz) => {
      const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];
      const bestScore =
        attempts.length > 0
          ? Math.max(...attempts.map((attempt) => attempt.percentage ?? 0))
          : null;

      return {
        _id: quiz._id,
        title: quiz.title,
        sourceType: quiz.sourceType,
        difficulty: quiz.difficulty,
        questionMode: quiz.questionMode || 'mcq',
        timeLimitMinutes: quiz.timeLimitMinutes ?? 0,
        tags: quiz.tags || [],
        isPublic: Boolean(quiz.isPublic),
        shareSlug: quiz.shareSlug || null,
        questionCount: Array.isArray(quiz.questions) ? quiz.questions.length : 0,
        attemptCount: attempts.length,
        bestScore,
        createdAt: quiz.createdAt,
      };
    });

    res.json({ quizzes: history });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quizzes/:id/retake
 * Return a user's saved quiz sanitized WITHOUT answers/explanations for retaking.
 */
router.get('/:id/retake', async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;
    if (!ensureDatabaseConnected(res)) return;

    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    res.json({ quiz: sanitizeQuizForClient(quiz) });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/quizzes/:id/flashcards
 * Return quiz questions formatted as active-recall flashcards (front, back, explanation).
 */
router.get('/:id/flashcards', async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;
    if (!ensureDatabaseConnected(res)) return;

    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const cards = (quiz.questions || []).map((q) => {
      const qType = q.type || 'mcq';
      const back =
        qType === 'fill_blank'
          ? q.acceptedAnswers?.[0] || ''
          : q.options?.[q.correctIndex] || '';

      return {
        id: String(q._id),
        front: q.question,
        back,
        explanation: q.explanation,
      };
    });

    res.json({
      quizId: String(quiz._id),
      title: quiz.title,
      difficulty: quiz.difficulty,
      tags: quiz.tags || [],
      cards,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/quizzes/generate
 * Generate and persist a user-owned quiz, returning sanitized questions (no answers/explanations).
 */
router.post('/generate', generateLimiter, handleStudyUpload, async (req, res, next) => {
  try {
    const rawBody = req.body || {};
    const requestedSourceType = req.file
      ? 'file'
      : ['topic', 'notes', 'file'].includes(rawBody.sourceType)
        ? rawBody.sourceType
        : 'notes';

    const difficulty = ALLOWED_DIFFICULTIES.has(String(rawBody.difficulty).toLowerCase())
      ? String(rawBody.difficulty).toLowerCase()
      : 'medium';

    const numQuestions = clampQuestionCount(rawBody.numQuestions, 5);

    const parsedTimeLimit = parseInt(rawBody.timeLimitMinutes, 10);
    const timeLimitMinutes = ALLOWED_TIME_LIMITS.has(parsedTimeLimit) ? parsedTimeLimit : 0;

    const questionMode = ALLOWED_QUESTION_MODES.has(String(rawBody.questionMode).toLowerCase())
      ? String(rawBody.questionMode).toLowerCase()
      : 'mcq';

    const parsedInput = await parseStudyInput({
      sourceType: requestedSourceType,
      content: rawBody.content,
      file: req.file,
    });

    if (!ensureDatabaseConnected(res)) return;

    const generated = await generateValidatedQuiz({
      sourceType: parsedInput.sourceType,
      content: parsedInput.content,
      numQuestions,
      difficulty,
      questionMode,
    });

    const savedQuiz = await Quiz.create({
      userId: req.user.id,
      title: generated.title,
      sourceType: parsedInput.sourceType,
      difficulty,
      questionMode,
      timeLimitMinutes,
      tags: generated.tags,
      questions: generated.questions,
    });

    // SECURITY CRITICAL: Strip correctIndex, acceptedAnswers, and explanation before sending to browser
    res.status(201).json({
      quiz: sanitizeQuizForClient(savedQuiz),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/quizzes/:id/submit
 * Grade mixed-format answers and confidence ratings server-side, record attempt, and return review.
 */
router.post('/:id/submit', async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;
    if (!ensureDatabaseConnected(res)) return;

    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user.id });
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const { answers = [], confidences = [], timeTakenSeconds = 0 } = req.body || {};
    if (!Array.isArray(answers)) {
      return res.status(400).json({ error: 'Body must contain an "answers" array.' });
    }

    const sanitizedTime = Math.max(0, Math.round(Number(timeTakenSeconds) || 0));
    const graded = gradeQuizAttempt(
      quiz.questions,
      answers,
      Array.isArray(confidences) ? confidences : []
    );

    quiz.attempts.push({
      userAnswers: graded.userAnswers,
      confidences: graded.confidences,
      misconceptionCount: graded.misconceptionCount,
      score: graded.score,
      totalQuestions: graded.totalQuestions,
      percentage: graded.percentage,
      timeTakenSeconds: sanitizedTime,
      submittedAt: new Date(),
    });

    await quiz.save();

    const user = await User.findById(req.user.id);
    if (user) {
      user.streak = computeUpdatedStreak(user.streak);
      await user.save();
    }

    res.json({
      quizId: String(quiz._id),
      score: graded.score,
      totalQuestions: graded.totalQuestions,
      percentage: graded.percentage,
      misconceptionCount: graded.misconceptionCount,
      timeTakenSeconds: sanitizedTime,
      results: graded.results,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/quizzes/:id/practice-missed
 * Clone missed questions of any type (mcq, true_false, fill_blank) into a targeted follow-up quiz.
 */
router.post('/:id/practice-missed', async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;
    if (!ensureDatabaseConnected(res)) return;

    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];
    if (attempts.length === 0) {
      return res.status(400).json({ error: 'No attempt found for this quiz yet.' });
    }

    const latestAttempt = attempts[attempts.length - 1];
    const missedQuestions = [];

    for (let idx = 0; idx < (quiz.questions || []).length; idx += 1) {
      const q = quiz.questions[idx];
      const userAns = latestAttempt.userAnswers?.[idx];
      const { isCorrect } = evaluateSingleAnswer(q, userAns);
      if (isCorrect) continue;

      missedQuestions.push(cloneQuestionForDrill(q));
    }

    if (missedQuestions.length === 0) {
      return res.status(400).json({
        error: 'You answered every question correctly on your latest attempt!',
      });
    }

    const hasMixed = missedQuestions.some((q) => q.type !== 'mcq');
    const baseTitle = quiz.title.replace(/^Missed Practice:\s*/i, '');
    const targetedTitle = `Missed Practice: ${baseTitle}`.slice(0, 200);

    const practiceQuiz = await Quiz.create({
      userId: req.user.id,
      title: targetedTitle,
      sourceType: quiz.sourceType,
      difficulty: quiz.difficulty,
      questionMode: hasMixed ? 'mixed' : 'mcq',
      timeLimitMinutes: 0,
      tags: [...new Set(['Missed Review', ...(quiz.tags || [])])].slice(0, 3),
      questions: missedQuestions,
    });

    res.status(201).json({
      quiz: sanitizeQuizForClient(practiceQuiz),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/quizzes/:id/share
 * Toggle or set public sharing status and generate an 8-char URL-safe shareSlug.
 */
router.patch('/:id/share', async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;
    if (!ensureDatabaseConnected(res)) return;

    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user.id });
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    quiz.isPublic =
      typeof req.body?.isPublic === 'boolean' ? req.body.isPublic : !quiz.isPublic;

    if (quiz.isPublic && !quiz.shareSlug) {
      let candidate = crypto.randomBytes(6).toString('base64url');
      // Guard against rare slug collision
      // eslint-disable-next-line no-await-in-loop
      while (await Quiz.exists({ shareSlug: candidate })) {
        candidate = crypto.randomBytes(6).toString('base64url');
      }
      quiz.shareSlug = candidate;
    }

    await quiz.save();

    res.json({
      isPublic: quiz.isPublic,
      shareSlug: quiz.shareSlug || null,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/quizzes/:id/tutor
 * Contextual "Ask AI Tutor" follow-up responder for a single quiz question.
 */
router.post('/:id/tutor', tutorLimiter, async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;
    if (!ensureDatabaseConnected(res)) return;

    const { questionIndex, userAnswer, followUpMessage, chatHistory = [] } =
      req.body || {};

    if (!Number.isInteger(questionIndex) || questionIndex < 0) {
      return res
        .status(400)
        .json({ error: 'questionIndex must be a non-negative integer.' });
    }

    const trimmedMessage =
      typeof followUpMessage === 'string' ? followUpMessage.trim() : '';
    if (!trimmedMessage || trimmedMessage.length > 1000) {
      return res.status(400).json({
        error: 'followUpMessage is required (1 to 1000 characters).',
      });
    }

    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const questionObj = quiz.questions?.[questionIndex];
    if (!questionObj) {
      return res.status(400).json({ error: 'questionIndex is out of range for this quiz.' });
    }

    const { reply } = await askAiTutor({
      questionObj,
      userAnswer,
      followUpMessage: trimmedMessage,
      chatHistory,
    });

    res.json({ reply });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/quizzes/:id
 * Delete a user-owned quiz from history.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;
    if (!ensureDatabaseConnected(res)) return;

    const deleted = await Quiz.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    res.json({ message: 'Quiz deleted successfully.', id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
