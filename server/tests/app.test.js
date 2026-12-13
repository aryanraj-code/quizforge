import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/index.js';
import { signAuthToken } from '../src/middleware/authMiddleware.js';

describe('Express API routes, auth protection & upload middleware', () => {
  let server;
  let baseUrl;
  let authToken;

  before(async () => {
    const app = createApp();
    authToken = signAuthToken({
      _id: '507f1f77bcf86cd799439011',
      email: 'tester@quizforge.app',
      name: 'Test Runner',
    });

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
  });

  it('GET /api/health returns service status JSON', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, 'ok');
    assert.equal(data.service, 'quizforge-server');
  });

  it('rejects unauthenticated requests to protected quiz routes with 401', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes/history`);
    assert.equal(res.status, 401);
    const data = await res.json();
    assert.match(data.error, /Authentication required/i);
  });

  it('GET /api/quizzes/:id/retake validates ObjectId format with 400', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes/not-a-valid-id/retake`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.match(data.error, /Invalid quiz ID/i);
  });

  it('POST /api/quizzes/generate rejects short notes with 400', async () => {
    const res = await fetch(`${baseUrl}/api/quizzes/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ sourceType: 'notes', content: 'too short' }),
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.match(data.error, /too short/i);
  });

  it('POST /api/quizzes/generate rejects unsupported file extensions with 400', async () => {
    const form = new FormData();
    form.append('sourceType', 'file');
    form.append('file', new Blob(['binary'], { type: 'application/octet-stream' }), 'malware.exe');

    const res = await fetch(`${baseUrl}/api/quizzes/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
      body: form,
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.match(data.error, /Unsupported file type/i);
  });

  it('POST /api/quizzes/generate rejects <100 char document with scanned-PDF 400 error', async () => {
    const form = new FormData();
    form.append('sourceType', 'file');
    form.append('file', new Blob(['Short text'], { type: 'text/plain' }), 'short.txt');

    const res = await fetch(`${baseUrl}/api/quizzes/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
      body: form,
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.match(data.error, /Unreadable or scanned document detected/i);
  });

  it('POST /api/quizzes/generate rejects >5 MB upload cleanly with 400 JSON', async () => {
    const form = new FormData();
    form.append('sourceType', 'file');
    const oversized = new Uint8Array(5 * 1024 * 1024 + 1024);
    form.append('file', new Blob([oversized], { type: 'text/plain' }), 'big.txt');

    const res = await fetch(`${baseUrl}/api/quizzes/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
      body: form,
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.match(data.error, /5 MB/i);
  });

  it('returns 404 JSON for unknown /api routes', async () => {
    const res = await fetch(`${baseUrl}/api/unknown-route`);
    assert.equal(res.status, 404);
    const data = await res.json();
    assert.match(data.error, /not found/i);
  });

  it('configures trust proxy = 1 and comma-separated CORS origins cleanly', async () => {
    const prevClientUrl = process.env.CLIENT_URL;
    process.env.CLIENT_URL = 'http://localhost:5173, https://quizforge.vercel.app/';

    const prodApp = createApp();
    assert.equal(prodApp.get('trust proxy'), 1);

    const tempServer = await new Promise((resolve) => {
      const s = prodApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    const tempUrl = `http://127.0.0.1:${tempServer.address().port}`;

    try {
      const allowedRes = await fetch(`${tempUrl}/api/health`, {
        headers: { Origin: 'https://quizforge.vercel.app' },
      });
      assert.equal(allowedRes.status, 200);
      assert.equal(
        allowedRes.headers.get('access-control-allow-origin'),
        'https://quizforge.vercel.app'
      );

      const blockedRes = await fetch(`${tempUrl}/api/health`, {
        headers: { Origin: 'https://evil-site.example.com' },
      });
      assert.equal(blockedRes.status, 403);
    } finally {
      if (prevClientUrl === undefined) {
        delete process.env.CLIENT_URL;
      } else {
        process.env.CLIENT_URL = prevClientUrl;
      }
      await new Promise((resolve) => tempServer.close(resolve));
    }
  });
});
