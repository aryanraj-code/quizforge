import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/index.js';
import User from '../src/models/User.js';
import SupportTicket from '../src/models/SupportTicket.js';
import { signAuthToken } from '../src/middleware/authMiddleware.js';
import { askSupportAssistant } from '../src/services/geminiService.js';

const TEST_MONGO_URI = 'mongodb://localhost:27017/quizforge_support_test';

let server;
let baseUrl;
let testUser;
let authToken;

describe('Support Center & Data Export API', () => {
  before(async () => {
    await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 2000 });
    await mongoose.connection.dropDatabase();

    testUser = await User.create({
      name: 'Support Tester',
      email: 'support-tester@quizforge.test',
      passwordHash: 'hashed-password-placeholder',
      domain: 'Computer Science & Engineering',
    });
    authToken = signAuthToken(testUser);

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects invalid support ticket payloads with 400', async () => {
    const res = await fetch(`${baseUrl}/api/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Guest',
        email: 'not-an-email',
        category: 'bug',
        subject: '',
        message: '',
      }),
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.ok(data.error);
  });

  it('creates a guest support ticket without JWT (userId: null)', async () => {
    const res = await fetch(`${baseUrl}/api/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Support Tester',
        email: testUser.email,
        category: 'bug',
        subject: 'Guest bug report',
        message: 'Testing guest submission using matching email.',
      }),
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.message, "Support request received. We'll get back to you shortly.");
    assert.equal(data.ticket.userId, null);
    assert.equal(data.ticket.status, 'open');
  });

  it('creates an authenticated support ticket when Bearer JWT is provided', async () => {
    const res = await fetch(`${baseUrl}/api/support/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        name: testUser.name,
        email: testUser.email,
        category: 'feedback',
        subject: 'Authenticated feature feedback',
        message: 'Adding dark mode charts looks awesome.',
      }),
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(String(data.ticket.userId), String(testUser._id));
    assert.equal(data.ticket.category, 'feedback');
  });

  it('requires authentication on GET /api/support/my-tickets', async () => {
    const res = await fetch(`${baseUrl}/api/support/my-tickets`);
    assert.equal(res.status, 401);
  });

  it('returns user and matching-email tickets sorted newest first on GET /api/support/my-tickets', async () => {
    await SupportTicket.create({
      name: 'Other User',
      email: 'other@quizforge.test',
      category: 'bug',
      subject: 'Unrelated issue',
      message: 'Should not appear in support-tester results.',
    });

    const res = await fetch(`${baseUrl}/api/support/my-tickets`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.tickets.length, 2);
    assert.equal(data.tickets[0].subject, 'Authenticated feature feedback');
    assert.equal(data.tickets[1].subject, 'Guest bug report');
  });

  it('requires authentication on GET /api/auth/export-data', async () => {
    const res = await fetch(`${baseUrl}/api/auth/export-data`);
    assert.equal(res.status, 401);
  });

  it('exports user data JSON bundle with attachment header on GET /api/auth/export-data', async () => {
    const res = await fetch(`${baseUrl}/api/auth/export-data`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(res.status, 200);
    const disposition = res.headers.get('content-disposition') || '';
    assert.match(disposition, /quizforge-data-export\.json/);

    const bundle = await res.json();
    assert.ok(bundle.exportedAt);
    assert.equal(bundle.user.email, testUser.email);
    assert.equal(bundle.user.passwordHash, undefined);
    assert.ok(Array.isArray(bundle.quizzes));
    assert.ok(Array.isArray(bundle.supportTickets));
    assert.equal(bundle.supportTickets.length, 2);
  });

  it('allows ticket owner to reply and mark ticket resolved', async () => {
    const created = await SupportTicket.create({
      userId: testUser._id,
      name: testUser.name,
      email: testUser.email,
      category: 'quiz_issue',
      subject: 'Reply and resolve flow',
      message: 'Initial description of issue.',
    });

    const resolveRes = await fetch(`${baseUrl}/api/support/tickets/${created._id}/resolve`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(resolveRes.status, 200);
    const resolvedData = await resolveRes.json();
    assert.equal(resolvedData.ticket.status, 'resolved');

    const replyRes = await fetch(`${baseUrl}/api/support/tickets/${created._id}/reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ message: 'Following up, still seeing the issue.' }),
    });
    assert.equal(replyRes.status, 200);
    const repliedData = await replyRes.json();
    assert.equal(repliedData.ticket.status, 'open');
    assert.equal(repliedData.ticket.replies.length, 1);
    assert.equal(repliedData.ticket.replies[0].sender, 'user');
  });

  it('responds from POST /api/support/assistant and validates empty message', async () => {
    const badRes = await fetch(`${baseUrl}/api/support/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(badRes.status, 400);

    const mockReply = await askSupportAssistant({
      message: 'Why did my PDF fail?',
      _assistantCaller: async ({ prompt }) => {
        assert.match(prompt, /Why did my PDF fail\?/);
        return 'Scanned image PDFs under 100 chars are rejected.';
      },
    });
    assert.equal(mockReply.source, 'ai');
    assert.match(mockReply.reply, /Scanned image PDFs/);

    const fallbackRes = await fetch(`${baseUrl}/api/support/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'How do I share a quiz?' }),
    });
    assert.equal(fallbackRes.status, 200);
    const fallbackData = await fallbackRes.json();
    assert.ok(fallbackData.reply && fallbackData.reply.length > 10);
  });
});
