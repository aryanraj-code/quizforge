import express from 'express';
import mongoose from 'mongoose';
import SupportTicket from '../models/SupportTicket.js';
import { optionalProtect, protect } from '../middleware/authMiddleware.js';
import { supportAssistantLimiter, supportLimiter } from '../middleware/rateLimiter.js';
import { askSupportAssistant } from '../services/geminiService.js';

const router = express.Router();

const ALLOWED_CATEGORIES = new Set(['bug', 'quiz_issue', 'account_privacy', 'feedback']);

function ensureDb(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      error: 'Database is offline. Configure MONGODB_URI in server/.env and restart the server.',
    });
    return false;
  }
  return true;
}

/**
 * POST /api/support/tickets
 * Public support ticket submission (links userId automatically when JWT is present).
 */
router.post('/tickets', supportLimiter, optionalProtect, async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;

    const { name = '', email = '', category = 'bug', subject = '', message = '' } =
      req.body || {};

    const trimmedName = String(name || req.user?.name || '').trim();
    const normalizedEmail = String(email || req.user?.email || '')
      .trim()
      .toLowerCase();
    const trimmedSubject = String(subject).trim();
    const trimmedMessage = String(message).trim();
    const normalizedCategory = ALLOWED_CATEGORIES.has(String(category))
      ? String(category)
      : 'bug';

    if (!trimmedName || trimmedName.length > 80) {
      return res.status(400).json({ error: 'Name is required (1 to 80 characters).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (!trimmedSubject || trimmedSubject.length > 120) {
      return res.status(400).json({ error: 'Subject is required (1 to 120 characters).' });
    }
    if (!trimmedMessage || trimmedMessage.length > 2000) {
      return res.status(400).json({ error: 'Message is required (1 to 2000 characters).' });
    }

    const ticket = await SupportTicket.create({
      userId: req.user?.id || null,
      name: trimmedName,
      email: normalizedEmail,
      category: normalizedCategory,
      subject: trimmedSubject,
      message: trimmedMessage,
    });

    res.status(201).json({
      ticket,
      message: "Support request received. We'll get back to you shortly.",
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/support/my-tickets
 * Return all tickets submitted by the authenticated user (by userId or email).
 */
router.get('/my-tickets', protect, async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;

    const criteria = [{ userId: req.user.id }];
    if (req.user.email) {
      criteria.push({ email: String(req.user.email).toLowerCase() });
    }

    const tickets = await SupportTicket.find({ $or: criteria })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ tickets });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/support/tickets/:id/reply
 * Append a user follow-up message to an existing support ticket they own.
 */
router.post('/tickets/:id/reply', protect, async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid ticket ID.' });
    }

    const message = String(req.body?.message || '').trim();
    if (!message || message.length > 2000) {
      return res.status(400).json({ error: 'Reply message is required (1 to 2000 characters).' });
    }

    const ownershipCriteria = [{ userId: req.user.id }];
    if (req.user.email) {
      ownershipCriteria.push({ email: String(req.user.email).toLowerCase() });
    }

    const ticket = await SupportTicket.findOne({
      _id: req.params.id,
      $or: ownershipCriteria,
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Support ticket not found.' });
    }

    ticket.replies.push({ sender: 'user', message });
    if (ticket.status === 'resolved') {
      ticket.status = 'open';
    }
    ticket.updatedAt = new Date();
    await ticket.save();

    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/support/tickets/:id/resolve
 * Allow the ticket owner to mark a support ticket as resolved.
 */
router.patch('/tickets/:id/resolve', protect, async (req, res, next) => {
  try {
    if (!ensureDb(res)) return;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid ticket ID.' });
    }

    const ownershipCriteria = [{ userId: req.user.id }];
    if (req.user.email) {
      ownershipCriteria.push({ email: String(req.user.email).toLowerCase() });
    }

    const ticket = await SupportTicket.findOneAndUpdate(
      { _id: req.params.id, $or: ownershipCriteria },
      { $set: { status: 'resolved', updatedAt: new Date() } },
      { new: true }
    );

    if (!ticket) {
      return res.status(404).json({ error: 'Support ticket not found.' });
    }

    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/support/assistant
 * Public interactive Help Assistant backed by Gemini + QuizForge FAQ knowledge base.
 */
router.post('/assistant', supportAssistantLimiter, async (req, res, next) => {
  try {
    const { message = '', chatHistory = [] } = req.body || {};
    const result = await askSupportAssistant({ message, chatHistory });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
