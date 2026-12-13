import rateLimit from 'express-rate-limit';

/**
 * Rate limiter strictly applied to POST /api/quizzes/generate.
 * Limits each IP to 10 quiz generation requests per 15-minute window.
 */
export const generateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many quiz generation requests. Please try again in 15 minutes.',
  },
});

/**
 * Rate limiter applied to POST /api/quizzes/:id/tutor.
 */
export const tutorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many AI Tutor requests. Please wait a few minutes before asking again.',
  },
});

/**
 * Rate limiter applied to POST /api/support/tickets (max 5 tickets per 15 mins per IP).
 */
export const supportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many support tickets submitted. Please try again in 15 minutes.',
  },
});

/**
 * Rate limiter applied to POST /api/support/assistant.
 */
export const supportAssistantLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many support chat requests. Please wait a few minutes or open a support ticket.',
  },
});
