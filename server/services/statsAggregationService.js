import { MatchStat, FitnessTest, DisciplineRecord } from '../models/Performance.js';
import { Registration } from '../models/Registration.js';
import { Sport, DEFAULT_CRICKET_WEIGHTS } from '../models/Sport.js';
import { User } from '../models/User.js';
import { evaluatePlayer } from './cricketScoringService.js';

export async function buildPlayerAggregates({ sportId = null, tournamentId = null } = {}) {
  const statFilter = {};
  if (sportId) statFilter.sportId = sportId;
  if (tournamentId) statFilter.tournamentId = tournamentId;

  const [users, matchStats, fitnessTests, disciplineRecords, registrations, cricketSport] = await Promise.all([
    User.find({ role: 'student', isActive: true }).lean(),
    MatchStat.find(statFilter).lean(),
    FitnessTest.find().sort({ date: -1 }).lean(),
    DisciplineRecord.find().lean(),
    Registration.find(sportId ? { sportId } : {}).populate('sportId', 'name').lean(),
    Sport.findOne({ name: 'Cricket' }).lean(),
  ]);

  const weights = cricketSport?.scoringWeights || DEFAULT_CRICKET_WEIGHTS;

  const statsByUser = new Map();
  for (const ms of matchStats) {
    const uid = String(ms.userId);
    if (!statsByUser.has(uid)) {
      statsByUser.set(uid, {
        matches: 0,
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        dismissals: 0,
        ballsBowled: 0,
        runsConceded: 0,
        wickets: 0,
        catches: 0,
        runOuts: 0,
        stumpings: 0,
        maidens: 0,
        inningsRuns: [],
      });
    }
    const agg = statsByUser.get(uid);
    agg.matches += 1;
    agg.runs += ms.runs || 0;
    agg.ballsFaced += ms.ballsFaced || 0;
    agg.fours += ms.fours || 0;
    agg.sixes += ms.sixes || 0;
    if (ms.isOut) agg.dismissals += 1;
    agg.ballsBowled += ms.ballsBowled || 0;
    agg.runsConceded += ms.runsConceded || 0;
    agg.wickets += ms.wickets || 0;
    agg.catches += ms.catches || 0;
    agg.runOuts += ms.runOuts || 0;
    agg.stumpings += ms.stumpings || 0;
    agg.maidens += ms.maidens || 0;
    agg.inningsRuns.push(ms.runs || 0);
  }

  const latestFitnessByUser = new Map();
  for (const ft of fitnessTests) {
    const uid = String(ft.userId);
    if (!latestFitnessByUser.has(uid)) {
      latestFitnessByUser.set(uid, ft.score);
    }
  }

  const penaltyByUser = new Map();
  for (const dr of disciplineRecords) {
    const uid = String(dr.userId);
    penaltyByUser.set(uid, (penaltyByUser.get(uid) || 0) + (dr.pointsPenalty || 0));
  }

  const regByUser = new Map();
  for (const reg of registrations) {
    const uid = String(reg.userId);
    if (!regByUser.has(uid)) {
      regByUser.set(uid, reg);
    }
  }

  // Squad mean average for Bayesian shrinkage
  let sumRuns = 0;
  let sumOuts = 0;
  for (const agg of statsByUser.values()) {
    sumRuns += agg.runs;
    sumOuts += Math.max(1, agg.dismissals);
  }
  const squadMeanAvg = sumOuts > 0 ? sumRuns / sumOuts : 24;

  return users.map((u) => {
    const uid = String(u._id);
    const agg = statsByUser.get(uid) || {};
    const reg = regByUser.get(uid);
    const fitnessScore = latestFitnessByUser.get(uid);
    const disciplinePenalty = penaltyByUser.get(uid) || 0;
    const role = reg?.position || 'Batsman';
    const sportName = reg?.sportId?.name || u.sports?.[0] || 'Cricket';

    const evalInput = {
      id: uid,
      name: u.name,
      role,
      fitnessScore,
      registeredAt: reg?.registeredAt || u.createdAt,
      stats: {
        ...agg,
        fitnessScore,
        disciplinePenalty,
      },
    };

    const evaluated = evaluatePlayer(evalInput, weights, squadMeanAvg);
    return {
      id: uid,
      name: u.name,
      email: u.email,
      department: u.department,
      year: u.year,
      role,
      sport: sportName,
      teamId: u.teamId ? String(u.teamId) : null,
      matches: agg.matches || 0,
      runs: agg.runs || 0,
      ballsFaced: agg.ballsFaced || 0,
      wickets: agg.wickets || 0,
      ballsBowled: agg.ballsBowled || 0,
      runsConceded: agg.runsConceded || 0,
      catches: agg.catches || 0,
      runOuts: agg.runOuts || 0,
      stumpings: agg.stumpings || 0,
      batting: evaluated.factors.batting,
      bowling: evaluated.factors.bowling,
      fielding: evaluated.factors.fielding,
      fitness: evaluated.factors.fitness,
      discipline: evaluated.factors.discipline,
      overall: evaluated.score,
      score: evaluated.score,
      provisional: evaluated.provisional,
      provisionalReasons: evaluated.provisionalReasons,
      factors: evaluated.factors,
      tieMetrics: evaluated.tieMetrics,
      balanceRatio: evaluated.balanceRatio,
      strikeRate: evaluated.tieMetrics.strikeRate,
      economy: evaluated.tieMetrics.economy < 99 ? evaluated.tieMetrics.economy : 0,
    };
  });
}
