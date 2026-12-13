import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['mcq', 'true_false', 'fill_blank'],
      default: 'mcq',
    },
    question: {
      type: String,
      required: true,
      trim: true,
    },
    options: {
      type: [String],
      default: [],
    },
    correctIndex: {
      type: Number,
      default: null,
    },
    acceptedAnswers: {
      type: [String],
      default: [],
    },
    explanation: {
      type: String,
      required: true,
      trim: true,
    },
    lastReviewedAt: {
      type: Date,
      default: null,
    },
    lastReviewedCorrect: {
      type: Boolean,
      default: null,
    },
  },
  { _id: true }
);

const attemptSchema = new mongoose.Schema(
  {
    userAnswers: {
      type: [mongoose.Schema.Types.Mixed],
      required: true,
    },
    confidences: {
      type: [String],
      enum: ['low', 'medium', 'high'],
      default: [],
    },
    misconceptionCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: 1,
    },
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    timeTakenSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const leaderboardEntrySchema = new mongoose.Schema(
  {
    guestName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: 1,
    },
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    timeTakenSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const quizSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  sourceType: {
    type: String,
    enum: ['topic', 'notes', 'file'],
    required: true,
  },
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    default: 'medium',
  },
  questionMode: {
    type: String,
    enum: ['mcq', 'true_false', 'fill_blank', 'mixed'],
    default: 'mcq',
  },
  timeLimitMinutes: {
    type: Number,
    default: 0,
    min: 0,
  },
  tags: {
    type: [String],
    default: [],
  },
  isPublic: {
    type: Boolean,
    default: false,
  },
  shareSlug: {
    type: String,
    unique: true,
    sparse: true,
    index: true,
  },
  publicLeaderboard: {
    type: [leaderboardEntrySchema],
    default: [],
  },
  questions: {
    type: [questionSchema],
    required: true,
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length >= 1,
      message: 'A quiz must contain at least 1 valid question.',
    },
  },
  attempts: {
    type: [attemptSchema],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

quizSchema.index({ userId: 1, createdAt: -1 });

const Quiz = mongoose.model('Quiz', quizSchema);

export default Quiz;
