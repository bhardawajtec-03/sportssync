function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
}

function addMinutes(dateStr, minutesFromMidnight) {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCMinutes(d.getUTCMinutes() + minutesFromMidnight);
  return d;
}

function enumerateDates(startDate, endDate, blackoutDates = []) {
  const blocked = new Set(blackoutDates);
  const dates = [];
  const cur = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  if (Number.isNaN(cur.getTime()) || Number.isNaN(end.getTime()) || cur > end) {
    return dates;
  }
  while (cur <= end) {
    const iso = cur.toISOString().slice(0, 10);
    if (!blocked.has(iso)) dates.push(iso);
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

/**
 * Separate validator checking schedule invariants:
 * - No team plays two overlapping matches
 * - No ground is double-booked
 * - No duplicate pairings per group
 * - Minimum rest between a team's matches respected
 * - Matches fall within allowed dates (non-blackout) and daily windows
 */
export function validateSchedule(fixtures, config) {
  const { minRestMinutes = 0, blackoutDates = [], dailyWindowStart = '09:00', dailyWindowEnd = '18:00' } = config;
  const blocked = new Set(blackoutDates);
  const winStart = toMinutes(dailyWindowStart);
  const winEnd = toMinutes(dailyWindowEnd);
  const seenPairs = new Set();

  for (let i = 0; i < fixtures.length; i += 1) {
    const f = fixtures[i];
    const startMs = new Date(f.startsAt).getTime();
    const endMs = new Date(f.endsAt).getTime();
    const dateStr = new Date(f.startsAt).toISOString().slice(0, 10);

    if (blocked.has(dateStr)) {
      return { valid: false, constraint: 'BLACKOUT_DATE', message: `Fixture falls on blackout date ${dateStr}.` };
    }

    const startMin = new Date(f.startsAt).getUTCHours() * 60 + new Date(f.startsAt).getUTCMinutes();
    const endMin = new Date(f.endsAt).getUTCHours() * 60 + new Date(f.endsAt).getUTCMinutes();
    if (startMin < winStart || endMin > winEnd) {
      return {
        valid: false,
        constraint: 'TIME_WINDOW_VIOLATION',
        message: `Fixture ${f.teamAId} vs ${f.teamBId} falls outside daily time window ${dailyWindowStart}-${dailyWindowEnd}.`,
      };
    }

    const pairKey = [String(f.teamAId), String(f.teamBId)].sort().join(':') + `:${f.groupName}`;
    if (seenPairs.has(pairKey)) {
      return { valid: false, constraint: 'DUPLICATE_FIXTURE', message: `Duplicate fixture detected (${pairKey}).` };
    }
    seenPairs.add(pairKey);

    for (let j = i + 1; j < fixtures.length; j += 1) {
      const g = fixtures[j];
      const gStart = new Date(g.startsAt).getTime();
      const gEnd = new Date(g.endsAt).getTime();
      const overlaps = startMs < gEnd && gStart < endMs;

      if (overlaps && String(f.groundId) === String(g.groundId)) {
        return { valid: false, constraint: 'GROUND_CONFLICT', message: `Ground ${f.groundId} is double-booked.` };
      }

      const sharesTeam =
        String(f.teamAId) === String(g.teamAId) ||
        String(f.teamAId) === String(g.teamBId) ||
        String(f.teamBId) === String(g.teamAId) ||
        String(f.teamBId) === String(g.teamBId);

      if (sharesTeam) {
        if (overlaps) {
          return { valid: false, constraint: 'TEAM_CONFLICT', message: 'A team is scheduled in two overlapping matches.' };
        }
        const gapMs = Math.max(gStart - endMs, startMs - gEnd);
        if (gapMs < minRestMinutes * 60 * 1000) {
          return {
            valid: false,
            constraint: 'REST_WINDOW_VIOLATION',
            message: `Minimum rest of ${minRestMinutes} minutes violated between matches.`,
          };
        }
      }
    }
  }

  return { valid: true };
}

/**
 * Backtracking scheduler over a 2D (timeSlot x ground) grid.
 */
export function generateTournamentSchedule(config) {
  const {
    teams = [],
    grounds = [],
    format = 'group-knockout',
    startDate,
    endDate,
    dailyWindowStart = '09:00',
    dailyWindowEnd = '18:00',
    matchDurationMinutes = 180,
    minRestMinutes = 120,
    blackoutDates = [],
  } = config;

  if (teams.length < 2) {
    return { success: false, constraint: 'INSUFFICIENT_TEAMS', message: 'At least 2 teams are required to generate fixtures.' };
  }
  if (grounds.length < 1) {
    return { success: false, constraint: 'NO_ACTIVE_GROUNDS', message: 'At least 1 active ground is required.' };
  }

  // Build pairings
  const pairings = [];
  if (format === 'round-robin') {
    for (let i = 0; i < teams.length; i += 1) {
      for (let j = i + 1; j < teams.length; j += 1) {
        pairings.push({
          teamAId: String(teams[i]._id || teams[i].id),
          teamBId: String(teams[j]._id || teams[j].id),
          groupName: 'League Stage',
        });
      }
    }
  } else {
    const byGroup = new Map();
    for (const t of teams) {
      const g = t.groupName || 'Group A';
      if (!byGroup.has(g)) byGroup.set(g, []);
      byGroup.get(g).push(t);
    }
    for (const [groupName, grpTeams] of byGroup.entries()) {
      for (let i = 0; i < grpTeams.length; i += 1) {
        for (let j = i + 1; j < grpTeams.length; j += 1) {
          pairings.push({
            teamAId: String(grpTeams[i]._id || grpTeams[i].id),
            teamBId: String(grpTeams[j]._id || grpTeams[j].id),
            groupName,
          });
        }
      }
    }
  }

  if (pairings.length === 0) {
    return { success: false, constraint: 'NO_PAIRINGS', message: 'No group has 2 or more teams to pair.' };
  }

  const dates = enumerateDates(startDate, endDate, blackoutDates);
  if (dates.length === 0) {
    return {
      success: false,
      constraint: 'BLACKOUT_OR_DATE_RANGE',
      message: 'No valid play dates available between startDate and endDate after excluding blackout dates.',
    };
  }

  const winStart = toMinutes(dailyWindowStart);
  const winEnd = toMinutes(dailyWindowEnd);
  const slots = [];
  for (const dateStr of dates) {
    for (let t = winStart; t + matchDurationMinutes <= winEnd; t += matchDurationMinutes) {
      const startsAt = addMinutes(dateStr, t);
      const endsAt = addMinutes(dateStr, t + matchDurationMinutes);
      for (const ground of grounds) {
        slots.push({
          date: dateStr,
          time: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`,
          startsAt,
          endsAt,
          groundId: String(ground._id || ground.id),
          groundName: ground.name,
        });
      }
    }
  }

  if (slots.length < pairings.length) {
    return {
      success: false,
      constraint: 'INSUFFICIENT_SLOTS',
      message: `Need ${pairings.length} match slots, but only ${slots.length} (date x window x ground) slots exist.`,
    };
  }

  const assigned = new Array(pairings.length).fill(null);
  const usedSlotIdx = new Set();
  const teamIntervals = new Map();
  const restMs = minRestMinutes * 60 * 1000;

  function canPlace(pair, slot) {
    const sStart = slot.startsAt.getTime();
    const sEnd = slot.endsAt.getTime();
    for (const tid of [pair.teamAId, pair.teamBId]) {
      const list = teamIntervals.get(tid) || [];
      for (const iv of list) {
        if (sStart < iv.end + restMs && iv.start < sEnd + restMs) {
          return false;
        }
      }
    }
    return true;
  }

  let steps = 0;
  const MAX_STEPS = 40000;

  function backtrack(idx) {
    if (idx === pairings.length) return true;
    if (steps > MAX_STEPS) return false;
    steps += 1;

    const pair = pairings[idx];
    for (let s = 0; s < slots.length; s += 1) {
      if (usedSlotIdx.has(s)) continue;
      const slot = slots[s];
      if (!canPlace(pair, slot)) continue;

      usedSlotIdx.add(s);
      const iv = { start: slot.startsAt.getTime(), end: slot.endsAt.getTime() };
      for (const tid of [pair.teamAId, pair.teamBId]) {
        if (!teamIntervals.has(tid)) teamIntervals.set(tid, []);
        teamIntervals.get(tid).push(iv);
      }
      assigned[idx] = { ...pair, ...slot };

      if (backtrack(idx + 1)) return true;

      usedSlotIdx.delete(s);
      for (const tid of [pair.teamAId, pair.teamBId]) {
        teamIntervals.get(tid).pop();
      }
      assigned[idx] = null;
    }
    return false;
  }

  const solved = backtrack(0);
  if (!solved) {
    return {
      success: false,
      constraint: 'REST_WINDOW_OR_GROUND_CAPACITY',
      message: `Unable to schedule all ${pairings.length} matches without violating team overlap, ground capacity, or ${minRestMinutes}-minute minimum rest constraints.`,
    };
  }

  const check = validateSchedule(assigned, { minRestMinutes, blackoutDates, dailyWindowStart, dailyWindowEnd });
  if (!check.valid) {
    return { success: false, constraint: check.constraint, message: check.message };
  }

  return { success: true, fixtures: assigned };
}
