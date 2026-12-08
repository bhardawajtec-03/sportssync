// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  compareEvaluatedPlayers,
  computeBattingMetric,
  evaluatePlayer,
  validateWeights,
} from '../services/cricketScoringService.js';
import { selectOptimalPlayingXI } from '../services/selectionService.js';
import { calculatePointsAndNRR, oversToBalls } from '../services/nrrService.js';
import { generateTournamentSchedule, validateSchedule } from '../services/schedulerService.js';

describe('Cricket Scoring & Tie-Breaking Service', () => {
  it('validates that scoring weights sum to exactly 100', () => {
    expect(
      validateWeights({
        batting: 25,
        bowling: 25,
        fielding: 15,
        fitness: 10,
        consistency: 10,
        discipline: 5,
        experience: 10,
      }).valid
    ).toBe(true);

    expect(
      validateWeights({
        batting: 30,
        bowling: 25,
        fielding: 15,
        fitness: 10,
        consistency: 10,
        discipline: 5,
        experience: 10,
      }).valid
    ).toBe(false);
  });

  it('applies Bayesian shrinkage so small-sample fluke does not outrank consistent veteran', () => {
    const fluke = computeBattingMetric({
      matches: 2,
      runs: 110,
      ballsFaced: 85,
      dismissals: 2,
      inningsRuns: [80, 30],
    });
    const consistent = computeBattingMetric({
      matches: 12,
      runs: 600,
      ballsFaced: 440,
      dismissals: 10,
      inningsRuns: [52, 48, 55, 44, 60, 50, 49, 51, 47, 54, 46, 44],
    });
    expect(consistent.metric).toBeGreaterThan(fluke.metric);
  });

  it('checks all-rounder balance and marks incomplete player stats as provisional', () => {
    const incomplete = evaluatePlayer({
      id: 'p-inc',
      name: 'Newcomer',
      role: 'All-Rounder',
      stats: {},
    });
    expect(incomplete.provisional).toBe(true);
    expect(incomplete.provisionalReasons.length).toBeGreaterThan(0);

    const balanced = evaluatePlayer({
      id: 'ar-bal',
      name: 'Balanced AR',
      role: 'All-Rounder',
      fitnessScore: 90,
      stats: { matches: 10, runs: 320, ballsFaced: 240, ballsBowled: 180, runsConceded: 170, wickets: 14, catches: 6 },
    });
    const oneDimensional = evaluatePlayer({
      id: 'ar-one',
      name: 'OneDim AR',
      role: 'All-Rounder',
      fitnessScore: 90,
      stats: { matches: 10, runs: 320, ballsFaced: 240, ballsBowled: 6, runsConceded: 18, wickets: 0, catches: 6 },
    });
    expect(balanced.balanceRatio).toBeGreaterThan(oneDimensional.balanceRatio);
    expect(balanced.score).toBeGreaterThan(oneDimensional.score);
  });

  it('breaks equal scores deterministically and logs deciding rule', () => {
    const p1 = {
      id: 'a',
      name: 'Alpha',
      score: 82.5,
      tieMetrics: { strikeRate: 142.0, economy: 7.2, matches: 10, discipline: 100, registeredAt: 2000 },
    };
    const p2 = {
      id: 'b',
      name: 'Beta',
      score: 82.5,
      tieMetrics: { strikeRate: 128.0, economy: 6.5, matches: 12, discipline: 100, registeredAt: 1000 },
    };
    const res = compareEvaluatedPlayers(p1, p2);
    expect(res.comparison).toBeLessThan(0); // p1 wins due to higher SR
    expect(res.decidingRule).toBe('batting_strike_rate');
  });
});

describe('Playing XI Constraint Selection Service', () => {
  const makePlayer = (id, role, score) => ({
    id,
    name: `Player ${id}`,
    role,
    score,
    factors: { fielding: 80, experience: 70 },
    tieMetrics: { strikeRate: 130, economy: 7, matches: 10, discipline: 100, registeredAt: 1000 },
  });

  it('selects exact 11 satisfying all role constraints without double-counting', () => {
    const pool = [
      makePlayer('b1', 'Batsman', 90),
      makePlayer('b2', 'Batsman', 88),
      makePlayer('b3', 'Batsman', 85),
      makePlayer('b4', 'Batsman', 82),
      makePlayer('b5', 'Batsman', 80),
      makePlayer('b6', 'Batsman', 76),
      makePlayer('w1', 'Wicketkeeper', 86),
      makePlayer('w2', 'Wicketkeeper', 79),
      makePlayer('ar1', 'All-Rounder', 89),
      makePlayer('bw1', 'Bowler', 87),
      makePlayer('bw2', 'Bowler', 84),
      makePlayer('bw3', 'Bowler', 81),
      makePlayer('bw4', 'Bowler', 77),
    ];

    const res = selectOptimalPlayingXI(pool);
    expect(res.success).toBe(true);
    expect(res.xi).toHaveLength(11);
    expect(new Set(res.xi.map((p) => p.id)).size).toBe(11);
    expect(res.xi.filter((p) => p.role === 'Batsman').length).toBeGreaterThanOrEqual(5);
    expect(res.xi.filter((p) => p.role === 'Bowler' || p.role === 'All-Rounder').length).toBeGreaterThanOrEqual(4);
    expect(res.xi.filter((p) => p.role === 'Wicketkeeper')).toHaveLength(1);
    expect(res.xi.filter((p) => p.role === 'All-Rounder').length).toBeGreaterThanOrEqual(1);
    expect(res.captainId).not.toBe(res.viceCaptainId);
    expect(res.substitutes.length).toBeLessThanOrEqual(4);
  });

  it('flags missing wicketkeeper and suggests best fielder instead of silently failing', () => {
    const pool = [
      makePlayer('b1', 'Batsman', 90),
      makePlayer('b2', 'Batsman', 88),
      makePlayer('b3', 'Batsman', 85),
      makePlayer('b4', 'Batsman', 82),
      makePlayer('b5', 'Batsman', 80),
      makePlayer('b6', 'Batsman', 78),
      makePlayer('ar1', 'All-Rounder', 89),
      makePlayer('bw1', 'Bowler', 87),
      makePlayer('bw2', 'Bowler', 84),
      makePlayer('bw3', 'Bowler', 81),
      makePlayer('bw4', 'Bowler', 77),
      makePlayer('bw5', 'Bowler', 75),
    ];
    const res = selectOptimalPlayingXI(pool, { confirmKeeperFallback: false });
    expect(res.success).toBe(false);
    expect(res.requiresConfirmation).toBe(true);
    expect(res.errorCode).toBe('NO_WICKETKEEPER');
    expect(res.suggestion).toBeTruthy();

    const confirmed = selectOptimalPlayingXI(pool, { confirmKeeperFallback: true });
    expect(confirmed.success).toBe(true);
    expect(confirmed.xi).toHaveLength(11);
  });
});

describe('NRR & Points Table Service', () => {
  it('converts partial overs to balls accurately (3.4 overs = 22 balls)', () => {
    expect(oversToBalls('3.4')).toBe(22);
    expect(oversToBalls(20)).toBe(120);
    expect(() => oversToBalls('3.7')).toThrow();
  });

  it('uses full allotted overs for all-out innings and handles no-result matches', () => {
    const teams = [
      { id: 't1', name: 'Team 1' },
      { id: 't2', name: 'Team 2' },
    ];
    const fixtures = [
      {
        teamAId: 't1',
        teamBId: 't2',
        status: 'completed',
        scorecard: {
          teamARuns: 180,
          teamABallsFaced: 120,
          teamAAllOut: false,
          teamBRuns: 120,
          teamBBallsFaced: oversToBalls('15.0'),
          teamBAllOut: true, // All out in 15 overs -> counts as 20.0 overs!
          allottedOvers: 20,
          winnerTeamId: 't1',
        },
      },
      {
        teamAId: 't1',
        teamBId: 't2',
        status: 'no result',
        scorecard: { isNoResult: true },
      },
    ];

    const table = calculatePointsAndNRR(teams, fixtures, 20);
    const t1 = table.find((r) => r.teamId === 't1');
    const t2 = table.find((r) => r.teamId === 't2');

    expect(t1.points).toBe(3); // 2 win + 1 NR
    expect(t2.points).toBe(1); // 0 loss + 1 NR
    expect(t1.nrr).toBe(3.0); // (180/20) - (120/20) = 9 - 6 = +3.0
    expect(t2.nrr).toBe(-3.0);
  });
});

describe('Tournament Scheduler Service', () => {
  const teams = [
    { id: 't1', name: 'T1', groupName: 'League Stage' },
    { id: 't2', name: 'T2', groupName: 'League Stage' },
    { id: 't3', name: 'T3', groupName: 'League Stage' },
    { id: 't4', name: 'T4', groupName: 'League Stage' },
  ];
  const grounds = [
    { id: 'g1', name: 'Oval 1' },
    { id: 'g2', name: 'Oval 2' },
  ];

  it('generates conflict-free schedule respecting rest and blackout dates', () => {
    const res = generateTournamentSchedule({
      teams,
      grounds,
      format: 'round-robin',
      startDate: '2026-12-10',
      endDate: '2026-12-15',
      dailyWindowStart: '09:00',
      dailyWindowEnd: '18:00',
      matchDurationMinutes: 180,
      minRestMinutes: 120,
      blackoutDates: ['2026-12-12'],
    });

    expect(res.success).toBe(true);
    expect(res.fixtures).toHaveLength(6); // C(4,2) = 6
    const check = validateSchedule(res.fixtures, {
      minRestMinutes: 120,
      blackoutDates: ['2026-12-12'],
      dailyWindowStart: '09:00',
      dailyWindowEnd: '18:00',
    });
    expect(check.valid).toBe(true);
    expect(res.fixtures.some((f) => f.date === '2026-12-12')).toBe(false);
  });

  it('returns named constraint error when schedule is impossible', () => {
    const res = generateTournamentSchedule({
      teams,
      grounds: [{ id: 'g1', name: 'Single Ground' }],
      format: 'round-robin',
      startDate: '2026-12-10',
      endDate: '2026-12-10',
      dailyWindowStart: '09:00',
      dailyWindowEnd: '12:00',
      matchDurationMinutes: 180,
      minRestMinutes: 120,
    });

    expect(res.success).toBe(false);
    expect(res.constraint).toBe('INSUFFICIENT_SLOTS');
  });
});
