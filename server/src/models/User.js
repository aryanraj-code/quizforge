import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 160,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  domain: {
    type: String,
    default: 'Computer Science & Engineering',
    trim: true,
    maxlength: 80,
  },
  avatarType: {
    type: String,
    enum: ['cartoon', 'upload'],
    default: 'cartoon',
  },
  cartoonId: {
    type: String,
    default: 'bot-indigo',
    trim: true,
    maxlength: 40,
  },
  avatarImage: {
    type: String,
    default: null,
  },
  streak: {
    current: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastActiveDate: {
      type: Date,
      default: null,
    },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

/**
 * Update daily study streak based on UTC calendar days.
 */
export function computeUpdatedStreak(streak = {}, now = new Date()) {
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const current = Number(streak?.current || 0);
  const last = streak?.lastActiveDate ? new Date(streak.lastActiveDate) : null;

  if (!last || Number.isNaN(last.getTime())) {
    return { current: 1, lastActiveDate: now };
  }

  const lastUtc = Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate());
  const diffDays = Math.round((todayUtc - lastUtc) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    return { current: Math.max(current, 1), lastActiveDate: now };
  }
  if (diffDays === 1) {
    return { current: current + 1, lastActiveDate: now };
  }
  return { current: 1, lastActiveDate: now };
}

const User = mongoose.model('User', userSchema);

export default User;
