/**
 * Convert cricket overs notation (e.g. 3.4 -> 22 balls, 20 -> 120 balls) to integer balls.
 */
export function oversToBalls(overs) {
  if (typeof overs === 'number' && Number.isInteger(overs)) {
    return overs * 6;
  }
  const str = String(overs ?? '0').trim();
  const [wholePart, ballPart = '0'] = str.split('.');
  const completedOvers = Number(wholePart);
  const partialBalls = Number(ballPart);
  if (
    Number.isNaN(completedOvers) ||
    Number.isNaN(partialBalls) ||
    completedOvers < 0 ||
    partialBalls < 0 ||
    partialBalls > 5
  ) {
    throw new Error(`Invalid overs notation "${overs}". Partial balls must be 0..5.`);
  }
  return completedOvers * 6 + partialBalls;
}

export function ballsToOvers(balls) {
  const safeBalls = Math.max(0, Math.round(balls || 0));
  const completed = Math.floor(safeBalls / 6);
  const rem = safeBalls % 6;
  return `${completed}.${rem}`;
}

/**
 * Recalculate full points table & NRR from scratch over all fixtures in a tournament.
 * Pure function so it can run inside a MongoDB transaction or unit tests.
 */
export function calculatePointsAndNRR(teams, fixtures, defaultAllottedOvers = 20) {
  const table = new Map();
  for (const team of teams) {
    const id = String(team._id || team.id);
    table.set(id, {
      teamId: id,
      teamName: team.name,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      noResult: 0,
      points: 0,
      runsFor: 0,
      ballsFaced: 0,
      runsAgainst: 0,
      ballsBowled: 0,
      nrr: 0,
    });
  }

  for (const fx of fixtures) {
    const status = (fx.status || '').toLowerCase();
    if (!['completed', 'no result', 'rain-affected'].includes(status)) continue;

    const aId = String(fx.teamAId?._id || fx.teamAId);
    const bId = String(fx.teamBId?._id || fx.teamBId);
    const rowA = table.get(aId);
    const rowB = table.get(bId);
    if (!rowA || !rowB) continue;

    const sc = fx.scorecard || {};
    if (status === 'no result' || sc.isNoResult) {
      rowA.played += 1;
      rowB.played += 1;
      rowA.noResult += 1;
      rowB.noResult += 1;
      rowA.points += 1;
      rowB.points += 1;
      // No Result has zero NRR impact
      continue;
    }

    rowA.played += 1;
    rowB.played += 1;

    if (sc.isTie) {
      rowA.tied += 1;
      rowB.tied += 1;
      rowA.points += 1;
      rowB.points += 1;
    } else if (sc.winnerTeamId && String(sc.winnerTeamId) === aId) {
      rowA.won += 1;
      rowA.points += 2;
      rowB.lost += 1;
    } else if (sc.winnerTeamId && String(sc.winnerTeamId) === bId) {
      rowB.won += 1;
      rowB.points += 2;
      rowA.lost += 1;
    }

    // Official NRR rule: all-out innings counts as full allotted overs
    const allottedBalls = (sc.allottedOvers || defaultAllottedOvers) * 6;
    const effABallsFaced = sc.teamAAllOut ? allottedBalls : (sc.teamABallsFaced || 0);
    const effBBallsFaced = sc.teamBAllOut ? allottedBalls : (sc.teamBBallsFaced || 0);

    rowA.runsFor += sc.teamARuns || 0;
    rowA.ballsFaced += effABallsFaced;
    rowA.runsAgainst += sc.teamBRuns || 0;
    rowA.ballsBowled += effBBallsFaced;

    rowB.runsFor += sc.teamBRuns || 0;
    rowB.ballsFaced += effBBallsFaced;
    rowB.runsAgainst += sc.teamARuns || 0;
    rowB.ballsBowled += effABallsFaced;
  }

  const rows = Array.from(table.values()).map((row) => {
    const oversFor = row.ballsFaced / 6;
    const oversAgainst = row.ballsBowled / 6;
    const forRate = oversFor > 0 ? row.runsFor / oversFor : 0;
    const againstRate = oversAgainst > 0 ? row.runsAgainst / oversAgainst : 0;
    const nrr = Number((forRate - againstRate).toFixed(3));
    return { ...row, nrr };
  });

  rows.sort((a, b) => b.points - a.points || b.nrr - a.nrr || b.won - a.won);
  return rows;
}
