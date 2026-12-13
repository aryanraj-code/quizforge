import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/index.js';
import { computeUpdatedStreak } from '../src/models/User.js';

describe('Auth routes & streak logic', () => {
  let server;
  let baseUrl;
  let dbConnected = false;

  before(async () => {
    try {
      await mongoose.connect('mongodb://localhost:27017/quizforge_test', {
        serverSelectionTimeoutMS: 2000,
      });
      dbConnected = true;
      await mongoose.connection.dropDatabase();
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

  it('computes daily study streaks across same-day, consecutive-day, and broken streaks', () => {
    const day1 = new Date('2026-12-10T10:00:00Z');
    const sameDay = new Date('2026-12-10T22:00:00Z');
    const day2 = new Date('2026-12-11T08:00:00Z');
    const day5 = new Date('2026-12-14T08:00:00Z');

    const s1 = computeUpdatedStreak({}, day1);
    assert.equal(s1.current, 1);

    const sSame = computeUpdatedStreak(s1, sameDay);
    assert.equal(sSame.current, 1);

    const sNext = computeUpdatedStreak(sSame, day2);
    assert.equal(sNext.current, 2);

    const sReset = computeUpdatedStreak(sNext, day5);
    assert.equal(sReset.current, 1);
  });

  it('POST /api/auth/register registers user, rejects duplicate email, and POST /api/auth/login signs in', async (t) => {
    if (!dbConnected) {
      t.skip('Local MongoDB not reachable for integration test');
      return;
    }

    // Reject weak password
    const badRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ada', email: 'ada@test.dev', password: '123' }),
    });
    assert.equal(badRes.status, 400);

    // Register valid user
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ada Lovelace',
        email: 'ada@test.dev',
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.ok(regData.token);
    assert.equal(regData.user.email, 'ada@test.dev');
    assert.equal(regData.user.streak.current, 1);

    // Reject duplicate email
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ada Again',
        email: 'ada@test.dev',
        password: 'password123',
      }),
    });
    assert.equal(dupRes.status, 409);

    // Reject wrong password on login
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ada@test.dev', password: 'wrongpassword' }),
    });
    assert.equal(badLogin.status, 401);

    // Successful login
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ada@test.dev', password: 'password123' }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.ok(loginData.token);
    assert.equal(loginData.user.name, 'Ada Lovelace');

    // Protected /api/auth/me works with JWT
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.email, 'ada@test.dev');
    assert.equal(meData.user.avatarType, 'cartoon');

    // PUT /api/auth/profile updates name, domain, and cartoon avatar
    const profRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({
        name: 'Ada Byron',
        domain: 'Artificial Intelligence & Data Science',
        avatarType: 'cartoon',
        cartoonId: 'owl-violet',
      }),
    });
    assert.equal(profRes.status, 200);
    const profData = await profRes.json();
    assert.equal(profData.user.name, 'Ada Byron');
    assert.equal(profData.user.domain, 'Artificial Intelligence & Data Science');
    assert.equal(profData.user.cartoonId, 'owl-violet');

    // PUT /api/auth/profile accepts valid base64 image upload
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const uploadRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({
        name: 'Ada Byron',
        domain: 'Artificial Intelligence & Data Science',
        avatarType: 'upload',
        avatarImage: tinyPng,
      }),
    });
    assert.equal(uploadRes.status, 200);
    const uploadData = await uploadRes.json();
    assert.equal(uploadData.user.avatarType, 'upload');
    assert.equal(uploadData.user.avatarImage, tinyPng);

    // PUT /api/auth/profile rejects invalid data URL or oversized (>1.5 MB) upload with 400
    const badImgRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({
        name: 'Ada Byron',
        avatarType: 'upload',
        avatarImage: 'https://evil.example/avatar.png',
      }),
    });
    assert.equal(badImgRes.status, 400);

    const bigBase64 = 'A'.repeat(2_200_000); // > 1.5 MB decoded
    const bigImgRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({
        name: 'Ada Byron',
        avatarType: 'upload',
        avatarImage: `data:image/jpeg;base64,${bigBase64}`,
      }),
    });
    assert.equal(bigImgRes.status, 400);
  });
});
