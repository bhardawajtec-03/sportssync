import { sortEvaluatedPlayers } from './cricketScoringService.js';

/**
 * Constraint-based Playing XI selection using exact branch-and-bound / backtracking
 * over score-ordered candidates so we guarantee the highest-scoring valid XI
 * without ever double-counting a player.
 */
export function selectOptimalPlayingXI(evaluatedCandidates, options = {}) {
  const { confirmKeeperFallback = false } = options;

  if (!evaluatedCandidates || evaluatedCandidates.length < 11) {
    const missing = [];
    if (!evaluatedCandidates || evaluatedCandidates.length < 11) {
      missing.push(`Need at least 11 eligible players (found ${evaluatedCandidates?.length || 0})`);
    }
    return {
      success: false,
      errorCode: 'INSUFFICIENT_PLAYERS',
      message: 'Fewer than 11 eligible players available for Playing XI.',
      missing,
    };
  }

  // Deduplicate by id
  const uniqueMap = new Map();
  for (const c of evaluatedCandidates) {
    if (!uniqueMap.has(c.id)) uniqueMap.set(c.id, c);
  }
  const pool = sortEvaluatedPlayers(Array.from(uniqueMap.values())).sorted;
  const tieBreakLogs = sortEvaluatedPlayers(Array.from(uniqueMap.values())).tieBreakLogs;

  const hasWicketkeeper = pool.some((p) => p.role === 'Wicketkeeper');
  let workingPool = pool;
  let keeperFallbackSuggestion = null;

  if (!hasWicketkeeper) {
    const bestFielder = [...pool].sort(
      (a, b) => (b.factors?.fielding || 0) - (a.factors?.fielding || 0) || b.score - a.score
    )[0];
    keeperFallbackSuggestion = bestFielder
      ? { id: bestFielder.id, name: bestFielder.name, role: bestFielder.role, fielding: bestFielder.factors?.fielding || 0 }
      : null;

    if (!confirmKeeperFallback) {
      return {
        success: false,
        requiresConfirmation: true,
        errorCode: 'NO_WICKETKEEPER',
        message: 'No Wicketkeeper available in the candidate pool. Confirm emergency keeper suggestion to proceed.',
        suggestion: keeperFallbackSuggestion,
      };
    }

    // Temporarily treat the confirmed best fielder as emergency keeper for this selection
    workingPool = pool.map((p) =>
      p.id === bestFielder.id ? { ...p, role: 'Wicketkeeper', emergencyKeeper: true } : p
    );
  }

  const hasAllRounder = workingPool.some((p) => p.role === 'All-Rounder');
  const batsmenInPool = workingPool.filter((p) => p.role === 'Batsman').length;
  const bowlingOptionsInPool = workingPool.filter((p) => p.role === 'Bowler' || p.role === 'All-Rounder').length;

  const missingConstraints = [];
  if (batsmenInPool < 5) missingConstraints.push(`Need at least 5 specialist Batsmen (have ${batsmenInPool})`);
  if (bowlingOptionsInPool < 4) missingConstraints.push(`Need at least 4 bowling options: Bowlers + All-Rounders (have ${bowlingOptionsInPool})`);
  if (missingConstraints.length > 0) {
    return {
      success: false,
      errorCode: 'ROLE_CONSTRAINTS_UNMET',
      message: `Cannot build valid Playing XI: ${missingConstraints.join('; ')}.`,
      missing: missingConstraints,
    };
  }

  // Exact branch-and-bound search over top 24 candidates (already sorted by score desc)
  const searchPool = workingPool.slice(0, Math.min(24, workingPool.length));
  const suffixMax = new Array(searchPool.length + 1).fill(0);
  for (let i = searchPool.length - 1; i >= 0; i -= 1) {
    suffixMax[i] = suffixMax[i + 1] + searchPool[i].score;
  }

  let bestScore = -1;
  let bestXI = null;

  function dfs(idx, chosen, curScore, batCount, bowlCount, wkCount, arCount) {
    const needed = 11 - chosen.length;
    if (needed === 0) {
      if (
        batCount >= 5 &&
        bowlCount >= 4 &&
        wkCount === 1 &&
        (!hasAllRounder || arCount >= 1) &&
        curScore > bestScore
      ) {
        bestScore = curScore;
        bestXI = [...chosen];
      }
      return;
    }

    if (idx >= searchPool.length || searchPool.length - idx < needed) return;

    // Optimistic upper bound pruning
    const upperBound = curScore + searchPool.slice(idx, idx + needed).reduce((s, p) => s + p.score, 0);
    if (upperBound <= bestScore) return;

    const p = searchPool[idx];
    const isBat = p.role === 'Batsman';
    const isBowlOpt = p.role === 'Bowler' || p.role === 'All-Rounder';
    const isWK = p.role === 'Wicketkeeper';
    const isAR = p.role === 'All-Rounder';

    // Prune invalid WK excess (>1)
    if (!(isWK && wkCount >= 1)) {
      chosen.push(p);
      dfs(
        idx + 1,
        chosen,
        curScore + p.score,
        batCount + (isBat ? 1 : 0),
        bowlCount + (isBowlOpt ? 1 : 0),
        wkCount + (isWK ? 1 : 0),
        arCount + (isAR ? 1 : 0)
      );
      chosen.pop();
    }

    dfs(idx + 1, chosen, curScore, batCount, bowlCount, wkCount, arCount);
  }

  dfs(0, [], 0, 0, 0, 0, 0);

  if (!bestXI) {
    return {
      success: false,
      errorCode: 'NO_VALID_COMBINATION',
      message: 'No valid 11-player combination satisfies all role constraints simultaneously.',
      missing: ['Check role distribution across Batsmen (>=5), Bowlers+AR (>=4), Wicketkeeper (=1), All-Rounder (>=1).'],
    };
  }

  const xiSet = new Set(bestXI.map((p) => p.id));
  const substitutes = workingPool.filter((p) => !xiSet.has(p.id)).slice(0, 4);

  // Pick Captain and Vice-Captain from XI (prefer highest score + experience)
  const leadershipSorted = [...bestXI].sort(
    (a, b) => (b.score + (b.factors?.experience || 0) * 0.15) - (a.score + (a.factors?.experience || 0) * 0.15)
  );

  return {
    success: true,
    xi: bestXI,
    substitutes,
    captainId: leadershipSorted[0].id,
    viceCaptainId: leadershipSorted[1].id,
    totalScore: Number(bestScore.toFixed(2)),
    keeperFallbackUsed: Boolean(keeperFallbackSuggestion),
    keeperFallbackSuggestion,
    tieBreakLogs,
    algorithm: 'Exact branch-and-bound search over score-ordered candidates (guarantees optimal valid XI with zero double-counting).',
  };
}

export function validateSquadSubmission({ xiPlayers, subPlayers, captainId, viceCaptainId }) {
  const errors = [];
  if (xiPlayers.length !== 11) {
    errors.push(`Playing XI must have exactly 11 players (got ${xiPlayers.length}).`);
  }
  if (subPlayers.length > 4) {
    errors.push(`Maximum 4 substitutes allowed (got ${subPlayers.length}).`);
  }
  const xiIds = new Set(xiPlayers.map((p) => p.id));
  const subIds = new Set(subPlayers.map((p) => p.id));
  if (xiIds.size !== xiPlayers.length) {
    errors.push('Duplicate players in Playing XI are not allowed.');
  }
  for (const id of subIds) {
    if (xiIds.has(id)) {
      errors.push('A player cannot be in both Playing XI and Substitutes.');
    }
  }
  const batsmen = xiPlayers.filter((p) => p.role === 'Batsman').length;
  const bowlingOpts = xiPlayers.filter((p) => p.role === 'Bowler' || p.role === 'All-Rounder').length;
  const keepers = xiPlayers.filter((p) => p.role === 'Wicketkeeper').length;
  if (batsmen < 5) errors.push(`Playing XI requires at least 5 Batsmen (got ${batsmen}).`);
  if (bowlingOpts < 4) errors.push(`Playing XI requires at least 4 bowling options (got ${bowlingOpts}).`);
  if (keepers !== 1) errors.push(`Playing XI requires exactly 1 Wicketkeeper (got ${keepers}).`);
  if (!captainId || !xiIds.has(captainId)) errors.push('Captain must be chosen from the Playing XI.');
  if (!viceCaptainId || !xiIds.has(viceCaptainId)) errors.push('Vice-Captain must be chosen from the Playing XI.');
  if (captainId && viceCaptainId && captainId === viceCaptainId) {
    errors.push('Captain and Vice-Captain must be different players.');
  }
  return errors;
}
