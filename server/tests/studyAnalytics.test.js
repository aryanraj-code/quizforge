import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/index.js';
import User from '../src/models/User.js';
import Quiz from '../src/models/Quiz.js';
import { signAuthToken } from '../src/middleware/authMiddleware.js';
import {
  aggregateTopicAnalytics,
  collectDailyDueQuestions,
  collectUserMisconceptions,
  evaluateQuestionDueStatus,
} from '../src/services/studyAnalyticsService.js';

describe('studyAnalyticsService unit logic', () => {
  it('identifies high-confidence misconceptions from latest attempt', () => {
    const quizzes = [
      {
        _id: 'quiz1',
        title: 'Bio 101',
        difficulty: 'medium',
        questions: [
          {
            _id: 'q1',
            type: 'mcq',
            question: 'Powerhouse?',
            options: ['Mitochondria', 'Nucleus', 'Golgi', 'Ribosome'],
            correctIndex: 0,
            explanation: 'Mitochondria produce ATP.',
          },
          {
            _id: 'q2',
            type: 'fill_blank',
            question: 'Water formula is ___.',
            options: [],
            correctIndex: null,
            acceptedAnswers: ['H2O'],
            explanation: 'H2O is water.',
          },
        ],
        attempts: [
          {
            userAnswers: [1, 'CO2'], // both wrong
            confidences: ['high', 'low'], // q1 is high-confidence trap, q2 is low-confidence
            submittedAt: new Date(),
          },
        ],
      },
    ];

    const misconceptions = collectUserMisconceptions(quizzes);
    assert.equal(misconceptions.length, 1);
    assert.equal(misconceptions[0].questionId, 'q1');
    assert.equal(misconceptions[0].userAnswer, 1);
  });

  it('evaluates due questions (missed, >3 days old, or newly reviewed) and prioritizes missed first', () => {
    const now = new Date('2026-12-13T12:00:00Z');
    const fourDaysAgo = new Date('2026-12-09T10:00:00Z');
    const oneHourAgo = new Date('2026-12-13T11:00:00Z');

    const quizzes = [
      {
        _id: 'qA',
        title: 'Old Quiz',
        difficulty: 'easy',
        questions: [
          {
            _id: 'old1',
            type: 'mcq',
            question: 'Old correct question?',
            options: ['A', 'B', 'C', 'D'],
            correctIndex: 0,
          },
          {
            _id: 'fresh1',
            type: 'mcq',
            question: 'Reviewed just now?',
            options: ['A', 'B', 'C', 'D'],
            correctIndex: 0,
            lastReviewedAt: oneHourAgo,
            lastReviewedCorrect: true,
          },
          {
            _id: 'missed1',
            type: 'true_false',
            question: 'Missed on attempt?',
            options: ['True', 'False'],
            correctIndex: 0,
          },
        ],
        attempts: [
          {
            userAnswers: [0, 1, 1], // old1 right, fresh1 wrong on attempt (but reviewed right 1h ago), missed1 wrong
            submittedAt: fourDaysAgo,
          },
        ],
      },
    ];

    const statusOld = evaluateQuestionDueStatus(quizzes[0], quizzes[0].questions[0], 0, now);
    assert.equal(statusOld.isDue, true);

    const statusFresh = evaluateQuestionDueStatus(quizzes[0], quizzes[0].questions[1], 1, now);
    assert.equal(statusFresh.isDue, false);

    const due = collectDailyDueQuestions(quizzes, 10, now);
    assert.equal(due.totalDue, 2);
    assert.equal(due.items[0].questionId, 'missed1'); // Missed prioritized over >3 days
    assert.equal(due.items[1].questionId, 'old1');
    // Ensure sanitized (no correctIndex or explanation)
    assert.equal(due.items[0].correctIndex, undefined);
    assert.equal(due.items[0].explanation, undefined);
  });

  it('aggregates topic analytics across quiz.tags sorted lowest accuracy first', () => {
    const quizzes = [
      {
        title: 'Quiz 1',
        tags: ['Algorithms', 'Graphs'],
        attempts: [
          { score: 2, totalQuestions: 4, misconceptionCount: 1 }, // 50%
        ],
      },
      {
        title: 'Quiz 2',
        tags: ['Algorithms'],
        attempts: [
          { score: 4, totalQuestions: 4, misconceptionCount: 0 }, // 100% -> combined Algorithms = 6/8 = 75%
        ],
      },
    ];

    const analytics = aggregateTopicAnalytics(quizzes);
    assert.equal(analytics.length, 2);
    assert.equal(analytics[0].tag, 'Graphs');
    assert.equal(analytics[0].averageAccuracy, 50);
    assert.equal(analytics[0].misconceptions, 1);

    assert.equal(analytics[1].tag, 'Algorithms');
    assert.equal(analytics[1].averageAccuracy, 75);
    assert.equal(analytics[1].quizzesCount, 2);
    assert.equal(analytics[1].attemptsCount, 2);
  });
});

describe('New sidebar, misconception, daily-review, and topic-analytics HTTP endpoints', () => {
  let server;
  let baseUrl;
  let dbConnected = false;
  let authToken;
  let userId;

  before(async () => {
    try {
      await mongoose.connect('mongodb://localhost:27017/quizforge_analytics_test', {
        serverSelectionTimeoutMS: 2000,
      });
      dbConnected = true;
      await mongoose.connection.dropDatabase();

      const user = await User.create({
        name: 'Analytics Tester',
        email: 'analytics@test.dev',
        passwordHash: 'hash',
        streak: { current: 4, lastActiveDate: new Date() },
      });
      userId = user._id;
      authToken = signAuthToken(user);

      await Quiz.create({
        userId,
        title: 'Systems Quiz',
        sourceType: 'topic',
        difficulty: 'hard',
        questionMode: 'mixed',
        tags: ['Operating Systems', 'Memory'],
        questions: [
          {
            type: 'mcq',
            question: 'Which table maps virtual pages to physical frames?',
            options: ['Page table', 'FAT', 'Inode', 'ARP cache'],
            correctIndex: 0,
            explanation: 'Page tables handle virtual-to-physical translation.',
          },
          {
            type: 'fill_blank',
            question: 'A cache hit ratio of 100% means zero ___.',
            options: [],
            correctIndex: null,
            acceptedAnswers: ['misses', 'cache misses'],
            explanation: 'Every lookup hits the cache without misses.',
          },
        ],
        attempts: [
          {
            userAnswers: [1, 'misses'], // q1 wrong + high confidence -> misconception; q2 right
            confidences: ['high', 'high'],
            misconceptionCount: 1,
            score: 1,
            totalQuestions: 2,
            percentage: 50,
            timeTakenSeconds: 45,
            submittedAt: new Date(),
          },
        ],
      });
    } catch {
      dbConnected = false;
    }

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (dbConnected) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('serves sidebar-summary, misconceptions, drill, daily-review, daily-review/grade, and topic-analytics', async (t) => {
    if (!dbConnected) {
      t.skip('Local MongoDB not reachable for integration test');
      return;
    }

    const headers = {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json',
    };

    // 1. Sidebar summary
    const sumRes = await fetch(`${baseUrl}/api/quizzes/sidebar-summary`, { headers });
    assert.equal(sumRes.status, 200);
    const summary = await sumRes.json();
    assert.equal(summary.totalQuizzes, 1);
    assert.equal(summary.dueReviewCount, 1);
    assert.equal(summary.misconceptionTotal, 1);
    assert.equal(summary.studyStreak, 4);

    // 2. Misconceptions list
    const misRes = await fetch(`${baseUrl}/api/quizzes/misconceptions`, { headers });
    assert.equal(misRes.status, 200);
    const misData = await misRes.json();
    assert.equal(misData.misconceptions.length, 1);
    assert.equal(misData.misconceptions[0].quizTitle, 'Systems Quiz');

    // 3. Topic analytics
    const topicRes = await fetch(`${baseUrl}/api/quizzes/topic-analytics`, { headers });
    assert.equal(topicRes.status, 200);
    const topicData = await topicRes.json();
    assert.equal(topicData.topics.length, 2);
    assert.equal(topicData.topics[0].averageAccuracy, 50);
    assert.equal(topicData.topics[0].misconceptions, 1);

    // 4. Daily review queue (sanitized)
    const dailyRes = await fetch(`${baseUrl}/api/quizzes/daily-review`, { headers });
    assert.equal(dailyRes.status, 200);
    const dailyData = await dailyRes.json();
    assert.equal(dailyData.items.length, 1);
    assert.equal(dailyData.items[0].correctIndex, undefined);
    assert.equal(dailyData.items[0].explanation, undefined);

    // 5. Grade daily review item correctly -> reduces dueReviewCount to 0
    const gradeRes = await fetch(`${baseUrl}/api/quizzes/daily-review/grade`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        quizId: dailyData.items[0].quizId,
        questionId: dailyData.items[0].questionId,
        userAnswer: 0,
      }),
    });
    assert.equal(gradeRes.status, 200);
    const gradeData = await gradeRes.json();
    assert.equal(gradeData.result.isCorrect, true);

    const sumAfter = await (await fetch(`${baseUrl}/api/quizzes/sidebar-summary`, { headers })).json();
    assert.equal(sumAfter.dueReviewCount, 0);

    // 6. Misconception drill creates a sanitized drill quiz
    const drillRes = await fetch(`${baseUrl}/api/quizzes/misconceptions/drill`, {
      method: 'POST',
      headers,
    });
    assert.equal(drillRes.status, 201);
    const drillData = await drillRes.json();
    assert.equal(drillData.quiz.questions.length, 1);
    assert.equal(drillData.quiz.questions[0].correctIndex, undefined);
  });
});
