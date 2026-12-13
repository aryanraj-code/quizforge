import { evaluateSingleAnswer } from './geminiService.js';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Determine whether a question is due for spaced-repetition review:
 * - Never attempted and never reviewed, OR
 * - Answered wrong on latest attempt (unless subsequently answered right in daily review), OR
 * - Last correct answer/review is older than 3 days.
 */
export function evaluateQuestionDueStatus(quiz, question, qIndex, now = new Date()) {
  const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];
  const latestAttempt = attempts.length > 0 ? attempts[attempts.length - 1] : null;
  const lastAttemptTime = latestAttempt?.submittedAt
    ? new Date(latestAttempt.submittedAt).getTime()
    : 0;
  const lastReviewedTime = question.lastReviewedAt
    ? new Date(question.lastReviewedAt).getTime()
    : 0;

  // If reviewed via Daily Review more recently than the latest quiz attempt
  if (lastReviewedTime > lastAttemptTime) {
    if (question.lastReviewedCorrect === false) {
      return { isDue: true, reason: 'Missed in recent review' };
    }
    const ageMs = now.getTime() - lastReviewedTime;
    if (ageMs > THREE_DAYS_MS) {
      return { isDue: true, reason: 'Due (>3 days since review)' };
    }
    return { isDue: false, reason: null };
  }

  if (!latestAttempt) {
    return { isDue: true, reason: 'Not yet practiced' };
  }

  const userAns = latestAttempt.userAnswers?.[qIndex];
  const { isCorrect } = evaluateSingleAnswer(question, userAns);

  if (!isCorrect) {
    return { isDue: true, reason: 'Missed on latest attempt' };
  }

  const ageMs = now.getTime() - lastAttemptTime;
  if (ageMs > THREE_DAYS_MS) {
    return { isDue: true, reason: 'Due (>3 days since last attempt)' };
  }

  return { isDue: false, reason: null };
}

/**
 * Collect all high-confidence wrong answers from each quiz's latest attempt.
 */
export function collectUserMisconceptions(quizzes = []) {
  const misconceptions = [];

  for (const quiz of quizzes) {
    const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];
    if (attempts.length === 0) continue;

    const latestAttempt = attempts[attempts.length - 1];
    const confidences = Array.isArray(latestAttempt.confidences)
      ? latestAttempt.confidences
      : [];

    (quiz.questions || []).forEach((q, idx) => {
      const confidence = confidences[idx] || 'medium';
      if (confidence !== 'high') return;

      const rawUserAnswer = latestAttempt.userAnswers?.[idx];
      const { userAnswer, isCorrect } = evaluateSingleAnswer(q, rawUserAnswer);
      if (isCorrect) return;

      const qType = q.type || 'mcq';
      misconceptions.push({
        quizId: String(quiz._id),
        quizTitle: quiz.title,
        difficulty: quiz.difficulty,
        questionId: String(q._id),
        type: qType,
        question: q.question,
        options: Array.isArray(q.options) ? q.options : [],
        userAnswer,
        correctIndex: qType === 'fill_blank' ? null : q.correctIndex,
        acceptedAnswers: qType === 'fill_blank' ? q.acceptedAnswers || [] : [],
        explanation: q.explanation,
        submittedAt: latestAttempt.submittedAt || quiz.createdAt,
      });
    });
  }

  return misconceptions;
}

/**
 * Collect up to `limit` due/missed questions across the user's quizzes (sanitized for client).
 */
export function collectDailyDueQuestions(quizzes = [], limit = 10, now = new Date()) {
  const dueItems = [];

  for (const quiz of quizzes) {
    const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
    for (let idx = 0; idx < questions.length; idx += 1) {
      const q = questions[idx];
      const status = evaluateQuestionDueStatus(quiz, q, idx, now);
      if (!status.isDue) continue;

      dueItems.push({
        quizId: String(quiz._id),
        quizTitle: quiz.title,
        difficulty: quiz.difficulty,
        questionId: String(q._id),
        type: q.type || 'mcq',
        question: q.question,
        options: Array.isArray(q.options) ? q.options : [],
        reason: status.reason,
      });
    }
  }

  // Prioritize missed questions first, then due/unpracticed
  dueItems.sort((a, b) => {
    const priority = (r) =>
      r.includes('Missed') ? 0 : r.includes('Due') ? 1 : 2;
    return priority(a.reason) - priority(b.reason);
  });

  return {
    totalDue: dueItems.length,
    items: dueItems.slice(0, limit),
  };
}

/**
 * Aggregate accuracy and misconceptions per topic tag across all submitted attempts,
 * sorted from lowest accuracy to highest so weak topics appear first.
 */
export function aggregateTopicAnalytics(quizzes = []) {
  const topicMap = new Map();

  for (const quiz of quizzes) {
    const tags =
      Array.isArray(quiz.tags) && quiz.tags.length > 0 ? quiz.tags : [quiz.title || 'General'];
    const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];

    for (const rawTag of tags) {
      const tag = String(rawTag || '').trim();
      if (!tag) continue;

      if (!topicMap.has(tag)) {
        topicMap.set(tag, {
          tag,
          quizzesCount: 0,
          attemptsCount: 0,
          totalScore: 0,
          totalQuestions: 0,
          misconceptions: 0,
        });
      }

      const entry = topicMap.get(tag);
      entry.quizzesCount += 1;

      for (const att of attempts) {
        entry.attemptsCount += 1;
        entry.totalScore += att.score ?? 0;
        entry.totalQuestions += att.totalQuestions ?? 0;
        entry.misconceptions += att.misconceptionCount ?? 0;
      }
    }
  }

  const results = [];
  for (const entry of topicMap.values()) {
    const averageAccuracy =
      entry.totalQuestions > 0
        ? Math.round((entry.totalScore / entry.totalQuestions) * 100)
        : null;

    results.push({
      tag: entry.tag,
      quizzesCount: entry.quizzesCount,
      attemptsCount: entry.attemptsCount,
      averageAccuracy: averageAccuracy ?? 0,
      hasAttempts: entry.attemptsCount > 0,
      misconceptions: entry.misconceptions,
    });
  }

  // Sort attempted topics lowest accuracy first; unattempted topics at end
  results.sort((a, b) => {
    if (a.hasAttempts !== b.hasAttempts) return a.hasAttempts ? -1 : 1;
    if (a.averageAccuracy !== b.averageAccuracy) return a.averageAccuracy - b.averageAccuracy;
    return b.misconceptions - a.misconceptions;
  });

  return results;
}
