import express from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User, { computeUpdatedStreak } from '../models/User.js';
import Quiz from '../models/Quiz.js';
import SupportTicket from '../models/SupportTicket.js';
import { protect, signAuthToken } from '../middleware/authMiddleware.js';

const router = express.Router();

const DEMO_EMAIL = 'demo@quizforge.app';
const MAX_AVATAR_BYTES = Math.round(1.5 * 1024 * 1024); // 1.5 MB
const DATA_URL_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i;

function ensureDb(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      error: 'Database is offline. Configure MONGODB_URI in server/.env and restart the server.',
    });
    return false;
  }
  return true;
}

export function formatUserResponse(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    domain: user.domain || 'Computer Science & Engineering',
    avatarType: user.avatarType || 'cartoon',
    cartoonId: user.cartoonId || 'bot-indigo',
    avatarImage: user.avatarImage || null,
    streak: {
      current: user.streak?.current ?? 0,
      lastActiveDate: user.streak?.lastActiveDate ?? null,
    },
  };
}

async function seedDemoQuizzesForUser(userId) {
  const existingCount = await Quiz.countDocuments({ userId });
  if (existingCount > 0) return;

  const now = Date.now();
  const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000);
  const yesterday = new Date(now - 24 * 60 * 60 * 1000);

  await Quiz.create([
    {
      userId,
      title: 'JavaScript Closures & Async Patterns',
      sourceType: 'topic',
      difficulty: 'medium',
      questionMode: 'mcq',
      timeLimitMinutes: 5,
      tags: ['JavaScript', 'Async/Await', 'Closures'],
      createdAt: twoDaysAgo,
      questions: [
        {
          type: 'mcq',
          question: 'What defines a closure in JavaScript?',
          options: [
            'A function bundled together with references to its surrounding lexical state',
            'A syntax block that automatically catches all synchronous exceptions',
            'A special type of object that prevents garbage collection on all variables',
            'A method used exclusively to terminate Promise chains early',
          ],
          correctIndex: 0,
          explanation:
            'A closure gives an inner function access to its outer function scope even after the outer function has returned.',
        },
        {
          type: 'mcq',
          question: 'Which microtask queue runs before setTimeout(..., 0) callbacks?',
          options: [
            'requestAnimationFrame queue',
            'Promise reaction jobs (.then/.catch/.finally)',
            'I/O polling callbacks',
            'setImmediate callbacks',
          ],
          correctIndex: 1,
          explanation:
            'Promise continuations are queued as microtasks and always drain before the next macrotask such as setTimeout.',
        },
        {
          type: 'mcq',
          question: 'What does Promise.allSettled() return once all input promises complete?',
          options: [
            'Only the value of the first fulfilled promise',
            'An array of outcome objects describing fulfilled values or rejection reasons',
            'An immediate rejection as soon as any single promise fails',
            'A single boolean indicating whether every promise succeeded',
          ],
          correctIndex: 1,
          explanation:
            'Promise.allSettled waits for every promise to settle and returns { status, value | reason } objects for each.',
        },
        {
          type: 'mcq',
          question: 'What value does an async function always wrap its return value in?',
          options: [
            'A Generator iterator',
            'A Promise',
            'An EventEmitter',
            'A synchronous Proxy',
          ],
          correctIndex: 1,
          explanation:
            'Every async function automatically returns a Promise resolving to its returned value or rejecting with any thrown error.',
        },
      ],
      attempts: [
        {
          userAnswers: [0, 1, 2, 1],
          confidences: ['high', 'high', 'high', 'medium'],
          misconceptionCount: 1,
          score: 3,
          totalQuestions: 4,
          percentage: 75,
          timeTakenSeconds: 94,
          submittedAt: twoDaysAgo,
        },
      ],
    },
    {
      userId,
      title: 'Cellular Respiration & ATP Synthesis',
      sourceType: 'notes',
      difficulty: 'easy',
      questionMode: 'mcq',
      timeLimitMinutes: 0,
      tags: ['Biology', 'Metabolism', 'ATP'],
      createdAt: yesterday,
      questions: [
        {
          type: 'mcq',
          question: 'Where in the cell does glycolysis take place?',
          options: [
            'Mitochondrial matrix',
            'Cytoplasm',
            'Nucleolus',
            'Endoplasmic reticulum',
          ],
          correctIndex: 1,
          explanation:
            'Glycolysis is an anaerobic pathway occurring in the cytoplasm that splits glucose into two pyruvate molecules.',
        },
        {
          type: 'mcq',
          question: 'Which molecule serves as the final electron acceptor in the electron transport chain?',
          options: ['Carbon dioxide', 'NADH', 'Oxygen', 'Pyruvate'],
          correctIndex: 2,
          explanation:
            'Oxygen accepts low-energy electrons and combines with H+ ions at the end of the ETC to form water.',
        },
        {
          type: 'mcq',
          question: 'Which enzyme synthesizes ATP using the proton-motive force across the inner mitochondrial membrane?',
          options: ['Hexokinase', 'ATP synthase', 'Rubisco', 'DNA polymerase'],
          correctIndex: 1,
          explanation:
            'ATP synthase drives phosphorylation of ADP to ATP via chemiosmosis as protons flow down their gradient.',
        },
      ],
      attempts: [
        {
          userAnswers: [1, 2, 1],
          confidences: ['high', 'high', 'medium'],
          misconceptionCount: 0,
          score: 3,
          totalQuestions: 3,
          percentage: 100,
          timeTakenSeconds: 58,
          submittedAt: yesterday,
        },
      ],
    },
  ]);
}

/**
 * POST /api/auth/register
 */
router.post('/register', async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;

    const { name = '', email = '', password = '', domain } = req.body || {};
    const trimmedName = String(name).trim();
    const normalizedEmail = String(email).trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      return res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      passwordHash,
      domain: domain ? String(domain).trim().slice(0, 80) : undefined,
      streak: { current: 1, lastActiveDate: new Date() },
    });

    const token = signAuthToken(user);

    res.status(201).json({
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;

    const { email = '', password = '' } = req.body || {};
    const normalizedEmail = String(email).trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    user.streak = computeUpdatedStreak(user.streak);
    await user.save();

    const token = signAuthToken(user);

    res.json({
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/guest
 * 1-click "Continue as Demo Student" sandbox login pre-seeded with 2 sample quizzes & attempts.
 */
router.post('/guest', async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;

    let user = await User.findOne({ email: DEMO_EMAIL });
    if (!user) {
      const passwordHash = await bcrypt.hash('demo_student_quizforge_2026', 10);
      user = await User.create({
        name: 'Demo Student',
        email: DEMO_EMAIL,
        passwordHash,
        domain: 'Computer Science & Engineering',
        avatarType: 'cartoon',
        cartoonId: 'owl-violet',
        streak: { current: 3, lastActiveDate: new Date() },
      });
    } else {
      user.streak = computeUpdatedStreak(user.streak);
      if (user.streak.current < 3) {
        user.streak.current = 3;
      }
      await user.save();
    }

    await seedDemoQuizzesForUser(user._id);

    const token = signAuthToken(user);

    res.json({
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', protect, async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;

    const user = await User.findById(req.user.id).select('-passwordHash').lean();
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    const quizzes = await Quiz.find({ userId: req.user.id })
      .select('attempts questions')
      .lean();

    let totalAttempts = 0;
    let pctSum = 0;
    let questionsMastered = 0;

    for (const quiz of quizzes) {
      const attempts = Array.isArray(quiz.attempts) ? quiz.attempts : [];
      totalAttempts += attempts.length;
      for (const att of attempts) {
        pctSum += att.percentage ?? 0;
        questionsMastered += att.score ?? 0;
      }
    }

    res.json({
      user: formatUserResponse(user),
      stats: {
        totalQuizzes: quizzes.length,
        totalAttempts,
        averageScore: totalAttempts > 0 ? Math.round(pctSum / totalAttempts) : 0,
        questionsMastered,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/auth/profile
 * Update user's display name, domain/subject, and avatar (cartoon or base64 upload <= 1.5 MB).
 */
router.put('/profile', protect, async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;

    const {
      name,
      domain,
      avatarType = 'cartoon',
      cartoonId = 'bot-indigo',
      avatarImage = null,
    } = req.body || {};

    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (!trimmedName || trimmedName.length > 60) {
      return res
        .status(400)
        .json({ error: 'Display name must be between 1 and 60 characters.' });
    }

    const trimmedDomain =
      typeof domain === 'string' && domain.trim()
        ? domain.trim()
        : 'Computer Science & Engineering';
    if (trimmedDomain.length > 80) {
      return res.status(400).json({ error: 'Domain must be 80 characters or fewer.' });
    }

    if (!['cartoon', 'upload'].includes(avatarType)) {
      return res.status(400).json({ error: 'avatarType must be "cartoon" or "upload".' });
    }

    let validatedImage = null;
    if (avatarType === 'upload') {
      if (typeof avatarImage !== 'string') {
        return res.status(400).json({
          error: 'An uploaded base64 image Data URL is required when avatarType is "upload".',
        });
      }

      const match = avatarImage.match(DATA_URL_IMAGE_RE);
      if (!match) {
        return res.status(400).json({
          error:
            'Avatar image must be a valid base64 Data URL (PNG, JPEG, or WebP).',
        });
      }

      const approxBytes = Buffer.byteLength(match[2], 'base64');
      if (approxBytes > MAX_AVATAR_BYTES) {
        return res.status(400).json({
          error: 'Avatar image exceeds the 1.5 MB size limit.',
        });
      }

      validatedImage = avatarImage;
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    user.name = trimmedName;
    user.domain = trimmedDomain;
    user.avatarType = avatarType;
    if (avatarType === 'cartoon') {
      user.cartoonId = String(cartoonId || 'bot-indigo').trim().slice(0, 40) || 'bot-indigo';
      user.avatarImage = null;
    } else {
      user.avatarImage = validatedImage;
    }

    await user.save();

    res.json({
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/export-data
 * Downloadable JSON bundle of the user's profile, quizzes, attempt history, and support tickets.
 */
router.get('/export-data', protect, async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;

    const user = await User.findById(req.user.id).select('-passwordHash').lean();
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    const [quizzes, supportTickets] = await Promise.all([
      Quiz.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean(),
      SupportTicket.find({
        $or: [{ userId: req.user.id }, { email: user.email }],
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    res.setHeader('Content-Disposition', 'attachment; filename="quizforge-data-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      user: formatUserResponse(user),
      quizzes,
      supportTickets,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
