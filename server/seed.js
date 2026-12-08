import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from './config/db.js';
import { FacilityBooking, Ground } from './models/Facility.js';
import { Fixture, PointsTable } from './models/Fixture.js';
import { AuditLog, Notification } from './models/Notification.js';
import { DisciplineRecord, FitnessTest, MatchStat } from './models/Performance.js';
import { Registration } from './models/Registration.js';
import { DEFAULT_CRICKET_WEIGHTS, Sport } from './models/Sport.js';
import { Selection, Team, TeamPlayer } from './models/Team.js';
import { Tournament } from './models/Tournament.js';
import { Trial, TrialApplication, TrialScore } from './models/Trial.js';
import { User } from './models/User.js';
import { calculatePointsAndNRR, oversToBalls } from './services/nrrService.js';

export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Sport.deleteMany({}),
      Registration.deleteMany({}),
      Trial.deleteMany({}),
      TrialApplication.deleteMany({}),
      TrialScore.deleteMany({}),
      Tournament.deleteMany({}),
      Team.deleteMany({}),
      TeamPlayer.deleteMany({}),
      Selection.deleteMany({}),
      Ground.deleteMany({}),
      Fixture.deleteMany({}),
      PointsTable.deleteMany({}),
      FacilityBooking.deleteMany({}),
      MatchStat.deleteMany({}),
      FitnessTest.deleteMany({}),
      DisciplineRecord.deleteMany({}),
      Notification.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash('Password123!', 12);

  const [student, coach, coordinator, admin] = await User.insertMany([
    {
      name: 'Aarav Sharma',
      email: 'student@college.edu',
      passwordHash,
      role: 'student',
      collegeId: 'CS2024018',
      department: 'Computer Science',
      year: '3rd Year',
      sports: ['Cricket', 'Badminton'],
    },
    {
      name: 'Vikram Rathore',
      email: 'coach@college.edu',
      passwordHash,
      role: 'coach',
      collegeId: 'FAC-SP-04',
      department: 'Physical Education',
      year: 'Staff',
      sports: ['Cricket'],
    },
    {
      name: 'Meera Nair',
      email: 'coordinator@college.edu',
      passwordHash,
      role: 'coordinator',
      collegeId: 'CRD-2026-01',
      department: 'Sports Council',
      year: '4th Year',
      sports: ['Cricket', 'Football', 'Basketball'],
    },
    {
      name: 'Dr. Rajesh Kulkarni',
      email: 'admin@college.edu',
      passwordHash,
      role: 'admin',
      collegeId: 'ADM-001',
      department: 'Administration',
      year: 'Faculty',
      sports: [],
    },
  ]);

  const squadRoster = [
    { name: 'Rohan Verma', email: 'rohan@college.edu', collegeId: 'CS2024021', department: 'Computer Science', year: '3rd Year', pos: 'Batsman', runs: 540, bf: 380, balls: 0, rc: 0, w: 0, cat: 7, fit: 88 },
    { name: 'Ishaan Patel', email: 'ishaan@college.edu', collegeId: 'CS2024022', department: 'Computer Science', year: '2nd Year', pos: 'Wicketkeeper', runs: 465, bf: 330, balls: 0, rc: 0, w: 0, cat: 14, st: 6, fit: 90 },
    { name: 'Kabir Mehta', email: 'kabir@college.edu', collegeId: 'ME2024010', department: 'Mechanical', year: '4th Year', pos: 'Bowler', runs: 92, bf: 88, balls: 240, rc: 245, w: 21, cat: 4, fit: 86 },
    { name: 'Siddharth Rao', email: 'sid@college.edu', collegeId: 'EC2024011', department: 'Electronics', year: '3rd Year', pos: 'Batsman', runs: 495, bf: 360, balls: 0, rc: 0, w: 0, cat: 6, fit: 84 },
    { name: 'Arjun Nair', email: 'arjun@college.edu', collegeId: 'CS2024025', department: 'Computer Science', year: '2nd Year', pos: 'Bowler', runs: 75, bf: 72, balls: 216, rc: 230, w: 18, cat: 5, fit: 87 },
    { name: 'Devansh Joshi', email: 'devansh@college.edu', collegeId: 'ME2024014', department: 'Mechanical', year: '3rd Year', pos: 'All-Rounder', runs: 380, bf: 280, balls: 180, rc: 195, w: 12, cat: 8, fit: 92 },
    { name: 'Pranav Kulkarni', email: 'pranav@college.edu', collegeId: 'EC2024019', department: 'Electronics', year: '1st Year', pos: 'Batsman', runs: 410, bf: 305, balls: 0, rc: 0, w: 0, cat: 5, fit: 82 },
    { name: 'Yashwant Singh', email: 'yashwant@college.edu', collegeId: 'CV2024007', department: 'Civil', year: '4th Year', pos: 'Bowler', runs: 60, bf: 55, balls: 228, rc: 255, w: 16, cat: 3, fit: 85 },
    { name: 'Nikhil Deshmukh', email: 'nikhil@college.edu', collegeId: 'CS2024031', department: 'Computer Science', year: '3rd Year', pos: 'Batsman', runs: 355, bf: 270, balls: 0, rc: 0, w: 0, cat: 6, fit: 80 },
    { name: 'Tanmay Kapoor', email: 'tanmay@college.edu', collegeId: 'EC2024028', department: 'Electronics', year: '2nd Year', pos: 'Batsman', runs: 330, bf: 255, balls: 0, rc: 0, w: 0, cat: 4, fit: 83 },
    { name: 'Varun Iyer', email: 'varun@college.edu', collegeId: 'ME2024029', department: 'Mechanical', year: '3rd Year', pos: 'Bowler', runs: 48, bf: 44, balls: 192, rc: 210, w: 15, cat: 4, fit: 86 },
    { name: 'Aditya Menon', email: 'aditya@college.edu', collegeId: 'CS2024040', department: 'Computer Science', year: '1st Year', pos: 'All-Rounder', runs: 290, bf: 220, balls: 150, rc: 170, w: 9, cat: 6, fit: 89 },
    { name: 'Karan Malhotra', email: 'karan@college.edu', collegeId: 'CV2024012', department: 'Civil', year: '2nd Year', pos: 'Batsman', runs: 275, bf: 215, balls: 0, rc: 0, w: 0, cat: 5, fit: 79 },
    { name: 'Harshvardhan Roy', email: 'harsh@college.edu', collegeId: 'EC2024033', department: 'Electronics', year: '4th Year', pos: 'Wicketkeeper', runs: 310, bf: 245, balls: 0, rc: 0, w: 0, cat: 10, st: 4, fit: 84 },
  ];

  const extraStudents = await User.insertMany(
    squadRoster.map((p) => ({
      name: p.name,
      email: p.email,
      passwordHash,
      role: 'student',
      collegeId: p.collegeId,
      department: p.department,
      year: p.year,
      sports: ['Cricket'],
    }))
  );

  const [cricket, football, basketball, badminton] = await Sport.insertMany([
    {
      name: 'Cricket',
      category: 'Team Sport',
      status: 'open',
      deadline: new Date('2026-12-30T23:59:00Z'),
      rolesAllowed: ['Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper'],
      scoringWeights: DEFAULT_CRICKET_WEIGHTS,
    },
    {
      name: 'Football',
      category: 'Team Sport',
      status: 'open',
      deadline: new Date('2026-12-28T23:59:00Z'),
      rolesAllowed: ['Forward', 'Midfielder', 'Defender', 'Goalkeeper'],
      scoringWeights: DEFAULT_CRICKET_WEIGHTS,
    },
    {
      name: 'Basketball',
      category: 'Court Sport',
      status: 'open',
      deadline: new Date('2026-12-26T23:59:00Z'),
      rolesAllowed: ['Point Guard', 'Shooting Guard', 'Forward', 'Center'],
      scoringWeights: DEFAULT_CRICKET_WEIGHTS,
    },
    {
      name: 'Badminton',
      category: 'Racket Sport',
      status: 'closed',
      deadline: new Date('2026-12-01T23:59:00Z'),
      rolesAllowed: ['Singles', 'Doubles'],
      scoringWeights: DEFAULT_CRICKET_WEIGHTS,
    },
  ]);

  // Registrations
  await Registration.insertMany([
    { userId: student._id, sportId: cricket._id, position: 'All-Rounder', status: 'approved' },
    { userId: student._id, sportId: badminton._id, position: 'Singles', status: 'pending' },
    ...extraStudents.map((u, idx) => ({
      userId: u._id,
      sportId: cricket._id,
      position: squadRoster[idx].pos,
      status: 'approved',
    })),
  ]);

  // Trials
  const [cricketTrial, footballTrial] = await Trial.insertMany([
    {
      sportId: cricket._id,
      title: 'Varsity Cricket Selection Trials — Batch A',
      date: new Date('2026-12-18T09:00:00Z'),
      venue: 'Main Oval Ground',
      capacity: 30,
      appliedCount: 6,
      createdBy: coordinator._id,
    },
    {
      sportId: football._id,
      title: 'Inter-College Football Trials',
      date: new Date('2026-12-21T15:00:00Z'),
      venue: 'Athletic Turf Field',
      capacity: 25,
      appliedCount: 3,
      createdBy: coordinator._id,
    },
  ]);

  const trialCandidates = [student, ...extraStudents.slice(0, 5)];
  await TrialApplication.insertMany(
    trialCandidates.map((u) => ({
      trialId: cricketTrial._id,
      userId: u._id,
      status: u._id.equals(student._id) ? 'shortlisted' : 'applied',
    }))
  );

  await TrialScore.create({
    userId: student._id,
    trialId: cricketTrial._id,
    sportId: cricket._id,
    criteria: { batting: 23, bowling: 20, fielding: 22, fitness: 24 },
    score: 89,
    coachId: coach._id,
    feedback: 'Strong front-foot drive and reliable death-over yorkers. High agility in the infield.',
    shortlisted: true,
  });

  // Grounds
  const [mainOval, turfPitch, basketballCourt, kitRoom] = await Ground.insertMany([
    { name: 'Main Oval Ground', type: 'Ground', capacity: 450, openHour: 6, closeHour: 21 },
    { name: 'Turf Pitch 2', type: 'Ground', capacity: 180, openHour: 6, closeHour: 21 },
    { name: 'Indoor Basketball Arena', type: 'Court', capacity: 300, openHour: 7, closeHour: 22 },
    { name: 'Cricket Kit Locker A', type: 'Equipment', capacity: 20, openHour: 6, closeHour: 21 },
  ]);

  // Tournaments
  const [cricketCup, basketCup] = await Tournament.insertMany([
    {
      sportId: cricket._id,
      name: 'Inter-Department Cricket Cup 2026',
      format: 'group-knockout',
      startDate: '2026-12-05',
      endDate: '2026-12-28',
      venue: 'Main Oval Ground',
      teamsCount: 4,
      oversPerMatch: 20,
      matchDurationMinutes: 180,
      minRestMinutes: 120,
      status: 'live',
      createdBy: coordinator._id,
    },
    {
      sportId: basketball._id,
      name: 'Winter Basketball Invitational',
      format: 'round-robin',
      startDate: '2026-12-19',
      endDate: '2026-12-27',
      venue: 'Indoor Basketball Arena',
      teamsCount: 4,
      oversPerMatch: 20,
      status: 'upcoming',
      createdBy: coordinator._id,
    },
  ]);

  // Teams
  const [cseStrikers, mechTitans, eceMavericks, civilSpartans] = await Team.insertMany([
    {
      tournamentId: cricketCup._id,
      sportId: cricket._id,
      name: 'CSE Strikers',
      groupName: 'Group A',
      captainId: student._id,
      viceCaptainId: extraStudents[0]._id,
      coachId: coach._id,
      selectionVersion: 1,
    },
    {
      tournamentId: cricketCup._id,
      sportId: cricket._id,
      name: 'Mech Titans',
      groupName: 'Group A',
      captainId: extraStudents[2]._id,
      viceCaptainId: extraStudents[5]._id,
      coachId: coach._id,
      selectionVersion: 1,
    },
    {
      tournamentId: cricketCup._id,
      sportId: cricket._id,
      name: 'ECE Mavericks',
      groupName: 'Group B',
      captainId: extraStudents[3]._id,
      viceCaptainId: extraStudents[6]._id,
      coachId: coach._id,
      selectionVersion: 1,
    },
    {
      tournamentId: cricketCup._id,
      sportId: cricket._id,
      name: 'Civil Spartans',
      groupName: 'Group B',
      captainId: extraStudents[7]._id,
      viceCaptainId: extraStudents[12]._id,
      coachId: coach._id,
      selectionVersion: 1,
    },
  ]);

  // Assign CSE Strikers 11 XI + 3 subs (valid cricket constraints: 5 batsmen, 4 bowlers/AR, 1 WK, 1 AR)
  const cseXI = [
    { user: student, role: 'All-Rounder' },
    { user: extraStudents[0], role: 'Batsman' },
    { user: extraStudents[1], role: 'Wicketkeeper' },
    { user: extraStudents[2], role: 'Bowler' },
    { user: extraStudents[3], role: 'Batsman' },
    { user: extraStudents[4], role: 'Bowler' },
    { user: extraStudents[5], role: 'All-Rounder' },
    { user: extraStudents[6], role: 'Batsman' },
    { user: extraStudents[7], role: 'Bowler' },
    { user: extraStudents[8], role: 'Batsman' },
    { user: extraStudents[9], role: 'Batsman' },
  ];
  const cseSubs = [
    { user: extraStudents[10], role: 'Bowler' },
    { user: extraStudents[11], role: 'All-Rounder' },
    { user: extraStudents[12], role: 'Batsman' },
  ];

  await TeamPlayer.insertMany([
    ...cseXI.map((p) => ({ teamId: cseStrikers._id, userId: p.user._id, role: p.role, isSubstitute: false })),
    ...cseSubs.map((p) => ({ teamId: cseStrikers._id, userId: p.user._id, role: p.role, isSubstitute: true })),
  ]);

  await Selection.insertMany([
    ...cseXI.map((p) => ({
      teamId: cseStrikers._id,
      userId: p.user._id,
      version: 1,
      status: 'xi',
      role: p.role,
      isSubstitute: false,
      decidedBy: coach._id,
      reason: 'Initial Varsity Cup squad selection',
    })),
    ...cseSubs.map((p) => ({
      teamId: cseStrikers._id,
      userId: p.user._id,
      version: 1,
      status: 'substitute',
      role: p.role,
      isSubstitute: true,
      decidedBy: coach._id,
      reason: 'Initial Varsity Cup squad selection',
    })),
  ]);

  await User.updateMany(
    { _id: { $in: [...cseXI, ...cseSubs].map((p) => p.user._id) } },
    { $set: { teamId: cseStrikers._id } }
  );

  // Fixtures (1 completed, 1 finished waiting for result entry, 2 upcoming)
  const [fx1, fx2] = await Fixture.insertMany([
    {
      tournamentId: cricketCup._id,
      teamAId: cseStrikers._id,
      teamBId: mechTitans._id,
      groupName: 'Group A',
      groundId: mainOval._id,
      startsAt: new Date('2026-12-06T09:00:00Z'),
      endsAt: new Date('2026-12-06T12:00:00Z'),
      status: 'completed',
      scorecard: {
        summary: 'CSE Strikers won by 24 runs',
        topBatters: ['Aarav Sharma 68(44)', 'Rohan Verma 52(39)'],
        topBowlers: ['Kabir Mehta 3/26', 'Arjun Nair 2/21'],
        teamARuns: 176,
        teamABallsFaced: oversToBalls('20.0'),
        teamAWicketsLost: 5,
        teamAAllOut: false,
        teamBRuns: 152,
        teamBBallsFaced: oversToBalls('19.2'),
        teamBWicketsLost: 10,
        teamBAllOut: true,
        allottedOvers: 20,
        winnerTeamId: cseStrikers._id,
        isTie: false,
        isNoResult: false,
      },
    },
    {
      tournamentId: cricketCup._id,
      teamAId: eceMavericks._id,
      teamBId: civilSpartans._id,
      groupName: 'Group B',
      groundId: turfPitch._id,
      startsAt: new Date('2026-12-07T09:00:00Z'),
      endsAt: new Date('2026-12-07T12:00:00Z'),
      status: 'scheduled',
    },
    {
      tournamentId: cricketCup._id,
      teamAId: cseStrikers._id,
      teamBId: eceMavericks._id,
      groupName: 'Knockout',
      groundId: mainOval._id,
      startsAt: new Date('2026-12-20T14:00:00Z'),
      endsAt: new Date('2026-12-20T17:00:00Z'),
      status: 'scheduled',
    },
    {
      tournamentId: cricketCup._id,
      teamAId: mechTitans._id,
      teamBId: civilSpartans._id,
      groupName: 'Knockout',
      groundId: turfPitch._id,
      startsAt: new Date('2026-12-21T09:00:00Z'),
      endsAt: new Date('2026-12-21T12:00:00Z'),
      status: 'scheduled',
    },
  ]);

  // MatchStats for Aarav & roster so leaderboard & evaluation scores are real
  await MatchStat.insertMany([
    {
      fixtureId: fx1._id,
      tournamentId: cricketCup._id,
      sportId: cricket._id,
      userId: student._id,
      teamId: cseStrikers._id,
      runs: 68,
      ballsFaced: 44,
      fours: 7,
      sixes: 3,
      isOut: true,
      ballsBowled: 24,
      runsConceded: 24,
      wickets: 2,
      catches: 2,
      maidens: 0,
    },
    ...extraStudents.map((u, idx) => {
      const r = squadRoster[idx];
      return {
        fixtureId: fx1._id,
        tournamentId: cricketCup._id,
        sportId: cricket._id,
        userId: u._id,
        teamId: idx % 2 === 0 ? cseStrikers._id : mechTitans._id,
        runs: Math.round(r.runs / 8),
        ballsFaced: Math.round(r.bf / 8),
        fours: 4,
        sixes: 1,
        isOut: true,
        ballsBowled: Math.round(r.balls / 6),
        runsConceded: Math.round(r.rc / 6),
        wickets: Math.round(r.w / 6),
        catches: Math.max(1, Math.round(r.cat / 4)),
        stumpings: r.st || 0,
      };
    }),
  ]);

  // Points table
  const teamsList = [cseStrikers, mechTitans, eceMavericks, civilSpartans];
  const fixturesList = await Fixture.find({ tournamentId: cricketCup._id }).lean();
  const ptRows = calculatePointsAndNRR(teamsList, fixturesList, 20);
  await PointsTable.insertMany(ptRows.map((row) => ({ ...row, tournamentId: cricketCup._id })));

  // Fitness & Discipline records
  const months = ['2026-08-15', '2026-09-15', '2026-10-15', '2026-11-15', '2026-12-04'];
  await FitnessTest.insertMany([
    ...months.map((d, idx) => ({
      userId: student._id,
      testType: 'Beep Test',
      value: 10.5 + idx * 0.4,
      score: 78 + idx * 3,
      recordedBy: coach._id,
      date: new Date(d),
    })),
    ...extraStudents.map((u, idx) => ({
      userId: u._id,
      testType: 'Beep Test',
      value: 11.2,
      score: squadRoster[idx].fit,
      recordedBy: coach._id,
      date: new Date('2026-12-04'),
    })),
  ]);

  await DisciplineRecord.create({
    userId: student._id,
    type: 'commendation',
    notes: 'Punctual captaincy and sportsmanship award',
    pointsPenalty: 0,
    recordedBy: coach._id,
  });

  // Facility Bookings
  const todayStr = new Date().toISOString().slice(0, 10);
  await FacilityBooking.insertMany([
    {
      resourceId: mainOval._id,
      date: todayStr,
      slot: '08:00 - 10:00',
      startsAt: new Date(`${todayStr}T08:00:00.000Z`),
      endsAt: new Date(`${todayStr}T10:00:00.000Z`),
      purpose: 'CSE Strikers Net Practice',
      bookedBy: coach._id,
      status: 'approved',
      approvedBy: admin._id,
    },
    {
      resourceId: turfPitch._id,
      date: todayStr,
      slot: '14:00 - 16:00',
      startsAt: new Date(`${todayStr}T14:00:00.000Z`),
      endsAt: new Date(`${todayStr}T16:00:00.000Z`),
      purpose: 'Hostel Friendly Scrimmage',
      bookedBy: student._id,
      status: 'pending',
    },
  ]);

  // Notifications & Audit logs
  await Notification.insertMany([
    {
      recipientId: student._id,
      type: 'trial',
      title: 'Shortlisted in Varsity Cricket Trials',
      body: 'Coach Vikram Rathore scored your Batch A trial at 89/100 and shortlisted you for CSE Strikers.',
      eventId: 'seed:notif:trial:aarav',
    },
    {
      recipientId: student._id,
      type: 'match',
      title: 'Upcoming Knockout Fixture',
      body: 'CSE Strikers vs ECE Mavericks scheduled on 2026-12-20 at 14:00 (Main Oval Ground).',
      eventId: 'seed:notif:fixture:aarav',
    },
  ]);

  await AuditLog.insertMany([
    {
      actorId: coordinator._id,
      actorName: coordinator.name,
      action: 'CREATED_TOURNAMENT',
      entity: 'Tournament',
      entityId: String(cricketCup._id),
      target: cricketCup.name,
    },
    {
      actorId: coach._id,
      actorName: coach.name,
      action: 'RECORDED_TRIAL_SCORE',
      entity: 'TrialScore',
      entityId: String(cricketTrial._id),
      target: `${student.name} (89/100)`,
    },
    {
      actorId: coach._id,
      actorName: coach.name,
      action: 'UPDATED_TEAM_SELECTION',
      entity: 'Team',
      entityId: String(cseStrikers._id),
      target: 'CSE Strikers (v1)',
    },
  ]);

  return { student, coach, coordinator, admin, cricketCup, basketCup, fx2 };
}

export async function seedIfEmpty() {
  const count = await User.countDocuments();
  if (count === 0) {
    console.log('Empty database detected — seeding initial SportSync campus dataset...');
    await seedDatabase({ reset: false });
    console.log('Seed completed.');
  }
}

// Run as CLI script: node server/seed.js
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  connectDB()
    .then(() => seedDatabase({ reset: true }))
    .then(() => {
      console.log('SportSync database seeded successfully.');
      return disconnectDB();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}
