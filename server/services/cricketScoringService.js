import { DEFAULT_CRICKET_WEIGHTS } from '../models/Sport.js';

export function validateWeights(weights) {
  const keys = ['batting', 'bowling', 'fielding', 'fitness', 'consistency', 'discipline', 'experience'];
  for (const k of keys) {
    if (typeof weights[k] !== 'number' || Number.isNaN(weights[k]) || weights[k] < 0) {
      return { valid: false, message: `Weight "${k}" must be a non-negative number.` };
    }
  }
  const sum = keys.reduce((acc, k) => acc + weights[k], 0);
  if (Math.abs(sum - 100) > 1e-6) {
    return { valid: false, message: `Scoring weights must sum to 100 (currently ${sum}).` };
  }
  return { valid: true };
}

function clamp01(val) {
  return Math.max(0, Math.min(1, val));
}

function stdDev(nums) {
  if (!nums || nums.length < 2) return 0;
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  const variance = nums.reduce((acc, x) => acc + (x - mean) ** 2, 0) / nums.length;
  return Math.sqrt(variance);
}

/**
 * Pure Bayesian-shrunk batting metric (0..1) combining average, strike rate,
 * fifties/hundreds bonus, and innings consistency.
 */
export function computeBattingMetric(stats, squadMeanAvg = 24) {
  const matches = stats.matches ?? 0;
  const runsList = stats.inningsRuns || [];
  const totalRuns = stats.runs ?? runsList.reduce((a, b) => a + b, 0);
  const ballsFaced = stats.ballsFaced ?? 0;
  const dismissals = stats.dismissals ?? Math.max(1, matches);
  const rawAvg = dismissals > 0 ? totalRuns / dismissals : totalRuns;

  // Bayesian shrinkage toward squad mean for small samples (prior weight C = 5)
  const C = 5;
  const shrunkAvg = (matches * rawAvg + C * squadMeanAvg) / (matches + C);
  const avgNorm = clamp01(shrunkAvg / 55);

  const strikeRate = ballsFaced > 0 ? (totalRuns / ballsFaced) * 100 : 0;
  const shrunkSR = ballsFaced > 0 ? (matches * strikeRate + C * 115) / (matches + C) : 0;
  const srNorm = clamp01(shrunkSR / 160);

  const fifties = runsList.filter((r) => r >= 50 && r < 100).length + (stats.fifties || 0);
  const hundreds = runsList.filter((r) => r >= 100).length + (stats.hundreds || 0);
  const milestoneBonus = clamp01((fifties * 0.08 + hundreds * 0.18));

  const sd = stdDev(runsList);
  const consistencyBonus = runsList.length >= 2 ? clamp01(1 - sd / 45) : 0.4;

  const score = clamp01(avgNorm * 0.48 + srNorm * 0.34 + milestoneBonus * 0.1 + consistencyBonus * 0.08);
  return {
    metric: Number(score.toFixed(4)),
    strikeRate: Number(strikeRate.toFixed(2)),
    shrunkAvg: Number(shrunkAvg.toFixed(2)),
    stdDev: Number(sd.toFixed(2)),
  };
}

/**
 * Pure bowling metric (0..1) combining wickets/match, economy, and bowling average,
 * normalized by overs bowled so high wickets with poor economy does not win unfairly.
 */
export function computeBowlingMetric(stats) {
  const matches = stats.matches ?? 0;
  const ballsBowled = stats.ballsBowled ?? 0;
  const oversBowled = ballsBowled / 6;
  const runsConceded = stats.runsConceded ?? 0;
  const wickets = stats.wickets ?? 0;

  if (oversBowled <= 0) {
    return { metric: 0, economy: 0, bowlingAverage: 999, wicketsPerMatch: 0 };
  }

  const economy = runsConceded / oversBowled;
  const wicketsPerMatch = matches > 0 ? wickets / matches : 0;
  const bowlingAverage = wickets > 0 ? runsConceded / wickets : 60;

  // Bayesian shrinkage on economy toward 7.5 RPO for low overs
  const shrunkEcon = (oversBowled * economy + 10 * 7.5) / (oversBowled + 10);
  const econNorm = clamp01((11 - shrunkEcon) / 6.5); // 4.5 RPO -> 1.0, 11 -> 0
  const wpmNorm = clamp01(wicketsPerMatch / 2.5);
  const avgNorm = clamp01((45 - bowlingAverage) / 30);

  const metric = clamp01(econNorm * 0.4 + wpmNorm * 0.35 + avgNorm * 0.25);
  return {
    metric: Number(metric.toFixed(4)),
    economy: Number(economy.toFixed(2)),
    bowlingAverage: Number(bowlingAverage.toFixed(2)),
    wicketsPerMatch: Number(wicketsPerMatch.toFixed(2)),
  };
}

function getEffectiveRoleWeights(baseWeights, role) {
  const w = { ...DEFAULT_CRICKET_WEIGHTS, ...baseWeights };
  const normalizedRole = (role || '').toLowerCase();

  if (normalizedRole === 'batsman') {
    const shifted = w.bowling * 0.85;
    return {
      ...w,
      batting: w.batting + shifted,
      bowling: w.bowling - shifted,
    };
  }
  if (normalizedRole === 'bowler') {
    const shifted = w.batting * 0.85;
    return {
      ...w,
      bowling: w.bowling + shifted,
      batting: w.batting - shifted,
    };
  }
  if (normalizedRole === 'wicketkeeper') {
    const shifted = w.bowling * 0.85;
    return {
      ...w,
      fielding: w.fielding + shifted * 0.7,
      batting: w.batting + shifted * 0.3,
      bowling: w.bowling - shifted,
    };
  }
  // All-Rounder keeps balanced batting & bowling weights
  return w;
}

/**
 * Evaluate a single player with role-aware weighting, missing-data handling,
 * and all-rounder balance checking.
 */
export function evaluatePlayer(player, weights = DEFAULT_CRICKET_WEIGHTS, squadMeanAvg = 24) {
  const stats = player.stats || {};
  const missingReasons = [];

  if (stats.runs === undefined || stats.ballsFaced === undefined) {
    missingReasons.push('Missing batting match stats');
  }
  if (player.role !== 'Batsman' && player.role !== 'Wicketkeeper' && stats.ballsBowled === undefined) {
    missingReasons.push('Missing bowling overs stats');
  }
  if (player.fitnessScore === undefined && stats.fitnessScore === undefined) {
    missingReasons.push('No recorded fitness test');
  }

  const bat = computeBattingMetric(stats, squadMeanAvg);
  const bowl = computeBowlingMetric(stats);

  const matches = Math.max(1, stats.matches ?? 0);
  const catches = stats.catches ?? 0;
  const runOuts = stats.runOuts ?? 0;
  const stumpings = stats.stumpings ?? 0;
  const fieldingRaw = (catches + runOuts * 1.5 + stumpings * 1.8) / matches;
  const fieldingMetric = clamp01(fieldingRaw / 1.5);

  const fitnessRaw = player.fitnessScore ?? stats.fitnessScore;
  const fitnessMetric = fitnessRaw !== undefined ? clamp01(fitnessRaw / 100) : 0.5;

  const consistencyMetric = clamp01((bat.metric + (stats.matches >= 5 ? 0.8 : 0.4)) / 2);
  const penalty = stats.disciplinePenalty ?? 0;
  const disciplineMetric = clamp01(1 - penalty / 100);
  const experienceMetric = clamp01((stats.matches ?? 0) / 25);

  // All-rounder balance check: penalize one-dimensional all-rounders slightly
  let effectiveBat = bat.metric;
  let effectiveBowl = bowl.metric;
  let balanceRatio = 1;
  if ((player.role || '').toLowerCase() === 'all-rounder') {
    const hi = Math.max(bat.metric, bowl.metric, 0.01);
    const lo = Math.min(bat.metric, bowl.metric);
    balanceRatio = Number((lo / hi).toFixed(2));
    const balanceMultiplier = 0.7 + 0.3 * balanceRatio;
    effectiveBat *= balanceMultiplier;
    effectiveBowl *= balanceMultiplier;
  }

  const roleWeights = getEffectiveRoleWeights(weights, player.role);
  const totalScore =
    effectiveBat * roleWeights.batting +
    effectiveBowl * roleWeights.bowling +
    fieldingMetric * roleWeights.fielding +
    fitnessMetric * roleWeights.fitness +
    consistencyMetric * roleWeights.consistency +
    disciplineMetric * roleWeights.discipline +
    experienceMetric * roleWeights.experience;

  return {
    id: String(player.id || player._id),
    name: player.name,
    role: player.role || 'Batsman',
    score: Number(totalScore.toFixed(2)),
    provisional: missingReasons.length > 0,
    provisionalReasons: missingReasons,
    balanceRatio,
    factors: {
      batting: Number((effectiveBat * 100).toFixed(1)),
      bowling: Number((effectiveBowl * 100).toFixed(1)),
      fielding: Number((fieldingMetric * 100).toFixed(1)),
      fitness: Number((fitnessMetric * 100).toFixed(1)),
      consistency: Number((consistencyMetric * 100).toFixed(1)),
      discipline: Number((disciplineMetric * 100).toFixed(1)),
      experience: Number((experienceMetric * 100).toFixed(1)),
    },
    tieMetrics: {
      strikeRate: bat.strikeRate,
      economy: bowl.economy > 0 ? bowl.economy : 99,
      matches: stats.matches ?? 0,
      discipline: Number((disciplineMetric * 100).toFixed(1)),
      registeredAt: player.registeredAt ? new Date(player.registeredAt).getTime() : Number.MAX_SAFE_INTEGER,
    },
  };
}

/**
 * Deterministic tie-breaking comparator returning { comparison, decidingRule }.
 */
export function compareEvaluatedPlayers(a, b) {
  if (Math.abs(b.score - a.score) > 1e-6) {
    return { comparison: b.score - a.score, decidingRule: 'evaluation_score' };
  }
  if (Math.abs(b.tieMetrics.strikeRate - a.tieMetrics.strikeRate) > 1e-6) {
    return { comparison: b.tieMetrics.strikeRate - a.tieMetrics.strikeRate, decidingRule: 'batting_strike_rate' };
  }
  if (Math.abs(a.tieMetrics.economy - b.tieMetrics.economy) > 1e-6) {
    return { comparison: a.tieMetrics.economy - b.tieMetrics.economy, decidingRule: 'bowling_economy' };
  }
  if (b.tieMetrics.matches !== a.tieMetrics.matches) {
    return { comparison: b.tieMetrics.matches - a.tieMetrics.matches, decidingRule: 'matches_played' };
  }
  if (Math.abs(b.tieMetrics.discipline - a.tieMetrics.discipline) > 1e-6) {
    return { comparison: b.tieMetrics.discipline - a.tieMetrics.discipline, decidingRule: 'discipline_score' };
  }
  if (a.tieMetrics.registeredAt !== b.tieMetrics.registeredAt) {
    return { comparison: a.tieMetrics.registeredAt - b.tieMetrics.registeredAt, decidingRule: 'earlier_registration' };
  }
  return { comparison: String(a.id).localeCompare(String(b.id)), decidingRule: 'id_order' };
}

export function sortEvaluatedPlayers(evaluated) {
  const sorted = [...evaluated].sort((a, b) => compareEvaluatedPlayers(a, b).comparison);
  const tieBreakLogs = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    if (Math.abs(sorted[i].score - sorted[i + 1].score) <= 1e-6) {
      const { decidingRule } = compareEvaluatedPlayers(sorted[i], sorted[i + 1]);
      tieBreakLogs.push({
        winnerId: sorted[i].id,
        winnerName: sorted[i].name,
        runnerUpId: sorted[i + 1].id,
        runnerUpName: sorted[i + 1].name,
        decidingRule,
      });
    }
  }
  return { sorted, tieBreakLogs };
}

export const PLAYER_OF_TOURNAMENT_FORMULA =
  'POT Score = 30% Runs Index + 30% Wickets Index + 15% Strike Rate/Economy Efficiency + 15% Fielding Impact + 10% Match-Winning Performances (normalized across tournament participants so no single discipline dominates)';

export function computePlayerOfTournament(playersAggregates) {
  if (!playersAggregates || playersAggregates.length === 0) return [];
  const maxRuns = Math.max(1, ...playersAggregates.map((p) => p.runs || 0));
  const maxWickets = Math.max(1, ...playersAggregates.map((p) => p.wickets || 0));
  const maxFielding = Math.max(1, ...playersAggregates.map((p) => (p.catches || 0) + (p.runOuts || 0) * 1.5 + (p.stumpings || 0) * 1.5));
  const maxImpact = Math.max(1, ...playersAggregates.map((p) => p.matchWinningPerformances || 0));

  return playersAggregates
    .map((p) => {
      const runsNorm = (p.runs || 0) / maxRuns;
      const wicketsNorm = (p.wickets || 0) / maxWickets;
      const sr = p.ballsFaced > 0 ? (p.runs / p.ballsFaced) * 100 : 0;
      const econ = p.ballsBowled > 0 ? p.runsConceded / (p.ballsBowled / 6) : 10;
      const batEff = clamp01(sr / 160);
      const bowlEff = p.ballsBowled > 0 ? clamp01((10 - econ) / 6) : 0;
      const effNorm = Math.max(batEff, bowlEff, (batEff + bowlEff) / 2);
      const fieldingNorm = ((p.catches || 0) + (p.runOuts || 0) * 1.5 + (p.stumpings || 0) * 1.5) / maxFielding;
      const impactNorm = (p.matchWinningPerformances || 0) / maxImpact;

      const potScore = (runsNorm * 30 + wicketsNorm * 30 + effNorm * 15 + fieldingNorm * 15 + impactNorm * 10);
      return {
        ...p,
        potScore: Number(potScore.toFixed(2)),
      };
    })
    .sort((a, b) => b.potScore - a.potScore);
}
