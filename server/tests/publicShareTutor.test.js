import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/index.js';
import User from '../src/models/User.js';
import Quiz from '../src/models/Quiz.js';
import { signAuthToken } from '../src/middleware/authMiddleware.js';
import { askAiTutor } from '../src/services/geminiService.js';

describe('askAiTutor contextual prompt builder', () => {
  it('builds contextual study tutor prompt for mcq and fill_blank questions', async () => {
    let captured = null;
    const res = await askAiTutor({
      questionObj: {
        type: 'mcq',
        question: 'Which protocol is connectionless?',
        options: ['TCP', 'UDP', 'HTTP', 'TLS'],
        correctIndex: 1,
        explanation: 'UDP sends datagrams without a handshake.',
      },
      userAnswer: 0,
      followUpMessage: 'Why is TCP not connectionless?',
      chatHistory: [{ role: 'user', content: 'I picked TCP.' }],
      _tutorCaller: async (payload) => {
        captured = payload;
        return 'TCP establishes a 3-way handshake, whereas UDP is connectionless.';
      },
    });

    assert.match(res.reply, /3-way handshake/);
    assert.match(captured.prompt, /Student's Answer: TCP/);
    assert.match(captured.prompt, /Correct Answer: UDP/);
    assert.match(captured.prompt, /Why is TCP not connectionless\?/);
  });
});

describe('Public share links, guest leaderboards, and AI tutor endpoints', () => {
  let server;
  let baseUrl;
  let dbConnected = false;
  let authToken;
  let quizId;

  before(async () => {
    try {
      await mongoose.connect('mongodb://localhost:27017/quizforge_share_test', {
        serverSelectionTimeoutMS: 2000,
      });
      dbConnected = true;
      await mongoose.connection.dropDatabase();

      const user = await User.create({
        name: 'Share Tester',
        email: 'share@test.dev',
        passwordHash: 'hash',
      });
      authToken = signAuthToken(user);

      const quiz = await Quiz.create({
        userId: user._id,
        title: 'Networking Fundamentals',
        sourceType: 'topic',
        difficulty: 'medium',
        questionMode: 'mixed',
        tags: ['Networking'],
        questions: [
          {
            type: 'mcq',
            question: 'Which port does HTTP use by default?',
            options: ['22', '80', '443', '53'],
            correctIndex: 1,
            explanation: 'Port 80 is standard HTTP.',
          },
          {
            type: 'fill_blank',
            question: 'DNS translates domain names into ___ addresses.',
            options: [],
            correctIndex: null,
            acceptedAnswers: ['IP', 'IPv4'],
            explanation: 'DNS resolves hostnames to IP addresses.',
          },
        ],
      });
      quizId = String(quiz._id);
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

  it('toggles share link, serves sanitized public quiz, grades guest submit, and updates leaderboard', async (t) => {
    if (!dbConnected) {
      t.skip('Local MongoDB not reachable for integration test');
      return;
    }

    // 1. Toggle sharing ON
    const shareRes = await fetch(`${baseUrl}/api/quizzes/${quizId}/share`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ isPublic: true }),
    });
    assert.equal(shareRes.status, 200);
    const shareData = await shareRes.json();
    assert.equal(shareData.isPublic, true);
    assert.equal(typeof shareData.shareSlug, 'string');
    assert.equal(shareData.shareSlug.length, 8);

    const slug = shareData.shareSlug;

    // 2. Public GET (no JWT) returns sanitized quiz (no answers/explanations)
    const pubGetRes = await fetch(`${baseUrl}/api/quizzes/public/${slug}`);
    assert.equal(pubGetRes.status, 200);
    const pubData = await pubGetRes.json();
    assert.equal(pubData.quiz.title, 'Networking Fundamentals');
    assert.equal(pubData.quiz.questions[0].correctIndex, undefined);
    assert.equal(pubData.quiz.questions[0].explanation, undefined);
    assert.equal(pubData.quiz.questions[1].acceptedAnswers, undefined);
    assert.deepEqual(pubData.leaderboard, []);

    // 3. Guest 1 submits 1/2 (50%, 60s)
    const sub1Res = await fetch(`${baseUrl}/api/quizzes/public/${slug}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guestName: 'Bob',
        answers: [1, 'MAC'],
        confidences: ['high', 'low'],
        timeTakenSeconds: 60,
      }),
    });
    assert.equal(sub1Res.status, 200);
    const sub1Data = await sub1Res.json();
    assert.equal(sub1Data.score, 1);
    assert.equal(sub1Data.percentage, 50);
    assert.equal(sub1Data.leaderboard.length, 1);
    assert.equal(sub1Data.leaderboard[0].guestName, 'Bob');

    // 4. Guest 2 submits 2/2 (100%, 40s) -> ranked #1 ahead of Bob
    const sub2Res = await fetch(`${baseUrl}/api/quizzes/public/${slug}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guestName: 'Alice',
        answers: [1, 'ip'],
        confidences: ['high', 'high'],
        timeTakenSeconds: 40,
      }),
    });
    assert.equal(sub2Res.status, 200);
    const sub2Data = await sub2Res.json();
    assert.equal(sub2Data.score, 2);
    assert.equal(sub2Data.percentage, 100);
    assert.equal(sub2Data.leaderboard.length, 2);
    assert.equal(sub2Data.leaderboard[0].guestName, 'Alice');
    assert.equal(sub2Data.leaderboard[1].guestName, 'Bob');

    // 5. Rejects empty guestName with 400
    const badGuestRes = await fetch(`${baseUrl}/api/quizzes/public/${slug}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestName: '   ', answers: [1, 'ip'] }),
    });
    assert.equal(badGuestRes.status, 400);

    // 6. Toggle sharing OFF -> public GET returns 404
    const unshareRes = await fetch(`${baseUrl}/api/quizzes/${quizId}/share`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ isPublic: false }),
    });
    assert.equal(unshareRes.status, 200);
    const hiddenRes = await fetch(`${baseUrl}/api/quizzes/public/${slug}`);
    assert.equal(hiddenRes.status, 404);
  });

  it('validates tutor endpoint auth and input parameters', async (t) => {
    if (!dbConnected) {
      t.skip('Local MongoDB not reachable for integration test');
      return;
    }

    // Unauthenticated -> 401
    const unauth = await fetch(`${baseUrl}/api/quizzes/${quizId}/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionIndex: 0, followUpMessage: 'Help!' }),
    });
    assert.equal(unauth.status, 401);

    // Out-of-range questionIndex -> 400
    const badIdx = await fetch(`${baseUrl}/api/quizzes/${quizId}/tutor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ questionIndex: 99, followUpMessage: 'Why?' }),
    });
    assert.equal(badIdx.status, 400);

    // Empty followUpMessage -> 400
    const emptyMsg = await fetch(`${baseUrl}/api/quizzes/${quizId}/tutor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ questionIndex: 0, followUpMessage: '   ' }),
    });
    assert.equal(emptyMsg.status, 400);
  });
});
