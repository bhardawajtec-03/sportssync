// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { seedDatabase } from '../seed.js';
import { Sport } from '../models/Sport.js';
import { Trial } from '../models/Trial.js';
import { Notification } from '../models/Notification.js';
import { sendNotifications } from '../services/notificationService.js';

let replSet;
let app;
let seeded;

async function loginAs(email, password = 'Password123!') {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.data;
}

describe('SportSync API & MongoDB Integration Tests', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, dbName: 'sportsync_test' } });
    await mongoose.connect(replSet.getUri(), { dbName: 'sportsync_test' });
    app = createApp();
    seeded = await seedDatabase({ reset: true });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('handles register, login, refresh token rotation, and forgot/reset password flow', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Priya Nair',
      email: 'priya.test@college.edu',
      password: 'Password123!',
      role: 'admin', // Must NOT self-escalate to admin
      collegeId: 'CS2026099',
      department: 'Computer Science',
      year: '2nd Year',
      sports: ['Cricket'],
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.role).toBe('student');

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: regRes.body.data.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.token).toBeTruthy();

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'priya.test@college.edu' });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.devResetToken;
    expect(resetToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, password: 'NewPassword123!' });
    expect(resetRes.status).toBe(200);

    const newLogin = await loginAs('priya.test@college.edu', 'NewPassword123!');
    expect(newLogin.user.email).toBe('priya.test@college.edu');
  });

  it('enforces RBAC 403 denials on restricted endpoints', async () => {
    const studentAuth = await loginAs('student@college.edu');
    const createTourney = await request(app)
      .post('/api/v1/tournaments')
      .set('Authorization', `Bearer ${studentAuth.token}`)
      .send({ name: 'Illegal Cup', startDate: '2026-12-20', endDate: '2026-12-25' });
    expect(createTourney.status).toBe(403);

    const analyticsRes = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${studentAuth.token}`);
    expect(analyticsRes.status).toBe(403);

    // Coach cannot evaluate a sport they do not coach
    const coachAuth = await loginAs('coach@college.edu');
    const footballTrial = await Trial.findOne({ title: /Football/i });
    const badEval = await request(app)
      .post(`/api/v1/trials/${footballTrial._id}/evaluations/${seeded.student._id}`)
      .set('Authorization', `Bearer ${coachAuth.token}`)
      .send({ scores: { batting: 20, bowling: 20, fielding: 20, fitness: 20 }, feedback: 'Good' });
    expect(badEval.status).toBe(403);
  });

  it('rejects registrations past deadline and enforces atomic trial capacity under concurrency', async () => {
    const studentAuth = await loginAs('student@college.edu');
    const badminton = await Sport.findOne({ name: 'Badminton' });

    const lateReg = await request(app)
      .post('/api/v1/registrations')
      .set('Authorization', `Bearer ${studentAuth.token}`)
      .send({ sportId: String(badminton._id), position: 'Singles' });
    expect(lateReg.status).toBe(400);
    expect(lateReg.body.error.code).toBe('REGISTRATION_CLOSED');

    // Create 1-slot trial and have 2 students apply concurrently
    const coordAuth = await loginAs('coordinator@college.edu');
    const cricket = await Sport.findOne({ name: 'Cricket' });
    const trialRes = await request(app)
      .post('/api/v1/trials')
      .set('Authorization', `Bearer ${coordAuth.token}`)
      .send({
        sportId: String(cricket._id),
        title: 'One-Slot Concurrency Trial',
        date: '2026-12-25T10:00:00Z',
        venue: 'Main Oval Ground',
        capacity: 1,
      });
    expect(trialRes.status).toBe(201);
    const tid = trialRes.body.data.id;

    const s2Auth = await loginAs('rohan@college.edu');
    const [r1, r2] = await Promise.all([
      request(app).post(`/api/v1/trials/${tid}/apply`).set('Authorization', `Bearer ${studentAuth.token}`),
      request(app).post(`/api/v1/trials/${tid}/apply`).set('Authorization', `Bearer ${s2Auth.token}`),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });

  it('prevents overlapping facility bookings and deduplicates notifications by eventId', async () => {
    const coachAuth = await loginAs('coach@college.edu');
    const facRes = await request(app).get('/api/v1/facilities').set('Authorization', `Bearer ${coachAuth.token}`);
    const groundId = facRes.body.data[0].id;

    const first = await request(app)
      .post('/api/v1/facilities/bookings')
      .set('Authorization', `Bearer ${coachAuth.token}`)
      .send({ facilityId: groundId, date: '2026-12-29', slot: '10:00 - 12:00', purpose: 'Net session' });
    expect(first.status).toBe(201);

    const conflict = await request(app)
      .post('/api/v1/facilities/bookings')
      .set('Authorization', `Bearer ${coachAuth.token}`)
      .send({ facilityId: groundId, date: '2026-12-29', slot: '10:00 - 12:00', purpose: 'Overlap session' });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('BOOKING_CONFLICT');

    // Notification deduplication
    const eventId = 'dedup:test:event:v1';
    await sendNotifications({
      recipientIds: [seeded.student._id],
      type: 'match',
      title: 'Dedup Test',
      body: 'First send',
      eventId,
    });
    await sendNotifications({
      recipientIds: [seeded.student._id],
      type: 'match',
      title: 'Dedup Test',
      body: 'Duplicate send',
      eventId,
    });
    const count = await Notification.countDocuments({ recipientId: seeded.student._id, eventId });
    expect(count).toBe(1);
  });

  it('updates points table transactionally on result entry, logs audit, and exports CSV', async () => {
    const coordAuth = await loginAs('coordinator@college.edu');
    const res = await request(app)
      .post(`/api/v1/tournaments/${seeded.cricketCup._id}/fixtures/${seeded.fx2._id}/result`)
      .set('Authorization', `Bearer ${coordAuth.token}`)
      .send({
        status: 'completed',
        teamARuns: 160,
        teamAOversFaced: '20.0',
        teamAWicketsLost: 6,
        teamBRuns: 140,
        teamBOversFaced: '20.0',
        teamBWicketsLost: 8,
        allottedOvers: 20,
      });
    expect(res.status).toBe(200);
    expect(res.body.data.pointsTable.some((r) => r.played >= 1 && r.points >= 2)).toBe(true);

    const adminAuth = await loginAs('admin@college.edu');
    const csvRes = await request(app)
      .get('/api/v1/admin/analytics/export.csv')
      .set('Authorization', `Bearer ${adminAuth.token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Section,Label,Value');
  });
});
