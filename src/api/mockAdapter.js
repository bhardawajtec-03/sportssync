/**
 * DEVELOPMENT-ONLY MOCK ADAPTER
 * Enabled ONLY when VITE_USE_MOCKS=true.
 * Do NOT ship mocks in production; set VITE_USE_MOCKS=false and configure VITE_API_URL.
 */

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

const MOCK_USERS = [
  {
    id: 'u-stu-1',
    name: 'Aarav Sharma',
    email: 'student@college.edu',
    password: 'Password123!',
    role: 'student',
    collegeId: 'CS2024018',
    department: 'Computer Science',
    year: '3rd Year',
    sports: ['Cricket', 'Badminton'],
    teamId: 'team-cs',
    emailNotifications: true,
    stats: {
      matches: 18,
      runs: 642,
      wickets: 14,
      discipline: 'Exemplary (0 warnings)',
      fitnessHistory: [
        { month: 'Aug', score: 78 },
        { month: 'Sep', score: 82 },
        { month: 'Oct', score: 85 },
        { month: 'Nov', score: 88 },
        { month: 'Dec', score: 91 },
      ],
    },
  },
  {
    id: 'u-coa-1',
    name: 'Vikram Rathore',
    email: 'coach@college.edu',
    password: 'Password123!',
    role: 'coach',
    collegeId: 'FAC-SP-04',
    department: 'Physical Education',
    year: 'Staff',
    sports: ['Cricket'],
    emailNotifications: true,
  },
  {
    id: 'u-cor-1',
    name: 'Meera Nair',
    email: 'coordinator@college.edu',
    password: 'Password123!',
    role: 'coordinator',
    collegeId: 'CRD-2026-01',
    department: 'Sports Council',
    year: '4th Year',
    sports: ['Cricket', 'Football', 'Athletics'],
    emailNotifications: true,
  },
  {
    id: 'u-adm-1',
    name: 'Dr. Rajesh Kulkarni',
    email: 'admin@college.edu',
    password: 'Password123!',
    role: 'admin',
    collegeId: 'ADM-001',
    department: 'Administration',
    year: 'Faculty',
    sports: [],
    emailNotifications: true,
  },
];

const state = {
  sports: [
    {
      id: 'sp-cricket',
      name: 'Cricket',
      category: 'Team Sport',
      status: 'open',
      deadline: '2026-12-20T23:59:00Z',
      positions: ['Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper'],
      registeredCount: 86,
    },
    {
      id: 'sp-football',
      name: 'Football',
      category: 'Team Sport',
      status: 'open',
      deadline: '2026-12-22T23:59:00Z',
      positions: ['Forward', 'Midfielder', 'Defender', 'Goalkeeper'],
      registeredCount: 74,
    },
    {
      id: 'sp-basketball',
      name: 'Basketball',
      category: 'Court Sport',
      status: 'open',
      deadline: '2026-12-18T23:59:00Z',
      positions: ['Point Guard', 'Shooting Guard', 'Forward', 'Center'],
      registeredCount: 42,
    },
    {
      id: 'sp-badminton',
      name: 'Badminton',
      category: 'Racket Sport',
      status: 'closed',
      deadline: '2026-12-01T23:59:00Z',
      positions: ['Singles', 'Doubles'],
      registeredCount: 38,
    },
  ],
  registrations: [
    {
      id: 'reg-1',
      userId: 'u-stu-1',
      sportId: 'sp-cricket',
      sportName: 'Cricket',
      position: 'All-Rounder',
      status: 'approved',
      createdAt: '2026-11-28T10:00:00Z',
    },
  ],
  trials: [
    {
      id: 'tr-1',
      sport: 'Cricket',
      title: 'Inter-Department Cricket Selection Trial',
      date: '2026-12-12T08:30:00Z',
      venue: 'Main Oval Ground',
      slotsTotal: 30,
      slotsLeft: 6,
      appliedBy: ['u-stu-1'],
      criteria: [
        { key: 'batting', label: 'Batting Technique', max: 25, weight: '25%' },
        { key: 'bowling', label: 'Bowling Accuracy', max: 25, weight: '25%' },
        { key: 'fielding', label: 'Fielding & Reflexes', max: 25, weight: '25%' },
        { key: 'fitness', label: 'Sprint & Endurance', max: 25, weight: '25%' },
      ],
    },
    {
      id: 'tr-2',
      sport: 'Football',
      title: 'Varsity Football Squad Trial',
      date: '2026-12-14T15:00:00Z',
      venue: 'Turf Arena B',
      slotsTotal: 25,
      slotsLeft: 0,
      appliedBy: [],
      criteria: [
        { key: 'batting', label: 'Ball Control', max: 25, weight: '25%' },
        { key: 'bowling', label: 'Passing Vision', max: 25, weight: '25%' },
        { key: 'fielding', label: 'Defensive Positioning', max: 25, weight: '25%' },
        { key: 'fitness', label: 'Stamina', max: 25, weight: '25%' },
      ],
    },
    {
      id: 'tr-3',
      sport: 'Basketball',
      title: 'Men & Women Basketball Open Trial',
      date: '2026-12-16T16:30:00Z',
      venue: 'Indoor Court 1',
      slotsTotal: 20,
      slotsLeft: 9,
      appliedBy: [],
      criteria: [
        { key: 'batting', label: 'Shooting', max: 25, weight: '25%' },
        { key: 'bowling', label: 'Dribbling', max: 25, weight: '25%' },
        { key: 'fielding', label: 'Defense', max: 25, weight: '25%' },
        { key: 'fitness', label: 'Agility', max: 25, weight: '25%' },
      ],
    },
  ],
  trialCandidates: {
    'tr-1': [
      { id: 'u-stu-1', name: 'Aarav Sharma', department: 'CS', position: 'All-Rounder', evaluated: true },
      { id: 'p-2', name: 'Rohan Verma', department: 'ME', position: 'Bowler', evaluated: false },
      { id: 'p-3', name: 'Kabir Mehta', department: 'EC', position: 'Wicketkeeper', evaluated: false },
    ],
    'tr-2': [
      { id: 'p-4', name: 'Siddharth Rao', department: 'CE', position: 'Forward', evaluated: false },
    ],
    'tr-3': [
      { id: 'p-5', name: 'Ananya Iyer', department: 'CS', position: 'Point Guard', evaluated: false },
    ],
  },
  trialFeedback: [
    {
      id: 'fb-1',
      trialId: 'tr-1',
      trialTitle: 'Inter-Department Cricket Selection Trial',
      userId: 'u-stu-1',
      sport: 'Cricket',
      date: '2026-12-02T09:00:00Z',
      status: 'selected',
      cutoff: 70,
      totalScore: 84,
      scores: { batting: 22, bowling: 20, fielding: 21, fitness: 21 },
      criteria: [
        { key: 'batting', label: 'Batting Technique', max: 25 },
        { key: 'bowling', label: 'Bowling Accuracy', max: 25 },
        { key: 'fielding', label: 'Fielding & Reflexes', max: 25 },
        { key: 'fitness', label: 'Sprint & Endurance', max: 25 },
      ],
      feedback: 'Strong front-foot drive and reliable death-over yorkers. Keep working on quick singles.',
    },
    {
      id: 'fb-2',
      trialId: 'tr-prev-badminton',
      trialTitle: 'Autumn Badminton Ranking Trial',
      userId: 'u-stu-1',
      sport: 'Badminton',
      date: '2026-11-10T14:00:00Z',
      status: 'not_selected',
      cutoff: 75,
      totalScore: 68,
      scores: { batting: 18, bowling: 16, fielding: 17, fitness: 17 },
      criteria: [
        { key: 'batting', label: 'Smash & Clear', max: 25 },
        { key: 'bowling', label: 'Net Play', max: 25 },
        { key: 'fielding', label: 'Court Coverage', max: 25 },
        { key: 'fitness', label: 'Endurance', max: 25 },
      ],
      feedback: 'Good net drops, but footwork recovery to backcourt needs improvement to meet the 75-point cutoff.',
    },
  ],
  tournaments: [
    {
      id: 't-1',
      name: 'Inter-Department Premier T20',
      sport: 'Cricket',
      status: 'live',
      startDate: '2026-12-05',
      endDate: '2026-12-21',
      venue: 'Main Oval Ground',
      teamsCount: 6,
      rules: [
        '20 overs per side; 4 overs maximum per bowler.',
        'Powerplay in overs 1–6 with maximum 2 fielders outside the 30-yard circle.',
        '2 points for a win, 1 point for No Result/Tie, 0 for loss.',
        'Top 4 teams qualify for the semifinals based on Points then Net Run Rate (NRR).',
      ],
      fixtures: [
        {
          id: 'fx-1',
          group: 'Group A',
          date: '2026-12-07',
          time: '14:00',
          teamA: 'CS Strikers',
          teamB: 'ME Titans',
          ground: 'Main Oval Ground',
          status: 'live',
          scorecard: {
            summary: 'CS Strikers 164/4 (18.2 ov) vs ME Titans (Yet to bat)',
            topBatters: ['Aarav Sharma 68* (42)', 'Dev Patel 44 (31)'],
            topBowlers: ['Rohan Verma 2/28 (4.0)'],
          },
        },
        {
          id: 'fx-2',
          group: 'Group A',
          date: '2026-12-08',
          time: '09:30',
          teamA: 'EC Warriors',
          teamB: 'CE United',
          ground: 'Main Oval Ground',
          status: 'scheduled',
          scorecard: null,
        },
        {
          id: 'fx-3',
          group: 'Group B',
          date: '2026-12-06',
          time: '14:00',
          teamA: 'CS Strikers',
          teamB: 'EE Royals',
          ground: 'Practice Oval 2',
          status: 'completed',
          scorecard: {
            summary: 'CS Strikers 172/6 (20 ov) beat EE Royals 149/8 (20 ov) by 23 runs',
            topBatters: ['Aarav Sharma 54 (35)', 'Kunal Roy 41 (28)'],
            topBowlers: ['Aarav Sharma 3/21 (4.0)', 'Nikhil Joshi 2/29 (4.0)'],
          },
        },
        {
          id: 'fx-4',
          group: 'Group B',
          date: '2026-12-09',
          time: '14:00',
          teamA: 'IT Mavericks',
          teamB: 'EE Royals',
          ground: 'Main Oval Ground',
          status: 'scheduled',
          scorecard: null,
        },
      ],
      pointsTable: [
        { teamId: 'team-cs', team: 'CS Strikers', played: 3, won: 3, lost: 0, points: 6, nrr: 1.425 },
        { teamId: 'team-me', team: 'ME Titans', played: 3, won: 2, lost: 1, points: 4, nrr: 0.612 },
        { teamId: 'team-ec', team: 'EC Warriors', played: 3, won: 2, lost: 1, points: 4, nrr: 0.215 },
        { teamId: 'team-ee', team: 'EE Royals', played: 3, won: 1, lost: 2, points: 2, nrr: -0.34 },
        { teamId: 'team-ce', team: 'CE United', played: 3, won: 1, lost: 2, points: 2, nrr: -0.78 },
        { teamId: 'team-it', team: 'IT Mavericks', played: 3, won: 0, lost: 3, points: 0, nrr: -1.19 },
      ],
    },
    {
      id: 't-2',
      name: 'Winter Varsity Football Cup',
      sport: 'Football',
      status: 'upcoming',
      startDate: '2026-12-18',
      endDate: '2026-12-28',
      venue: 'Turf Arena B',
      teamsCount: 8,
      rules: ['90 minutes (two 45-minute halves).', 'Maximum 5 substitutions in 3 windows.'],
      fixtures: [
        {
          id: 'fx-201',
          group: 'Group A',
          date: '2026-12-18',
          time: '16:00',
          teamA: 'CS FC',
          teamB: 'ME Rovers',
          ground: 'Turf Arena B',
          status: 'scheduled',
          scorecard: null,
        },
      ],
      pointsTable: [
        { teamId: 'team-cs-fc', team: 'CS FC', played: 0, won: 0, lost: 0, points: 0, nrr: 0.0 },
        { teamId: 'team-me-fc', team: 'ME Rovers', played: 0, won: 0, lost: 0, points: 0, nrr: 0.0 },
      ],
    },
    {
      id: 't-3',
      name: 'Freshers Basketball Slam',
      sport: 'Basketball',
      status: 'completed',
      startDate: '2026-11-05',
      endDate: '2026-11-18',
      venue: 'Indoor Court 1',
      teamsCount: 6,
      rules: ['FIBA 4x10 minute quarters.'],
      fixtures: [
        {
          id: 'fx-301',
          group: 'Final',
          date: '2026-11-18',
          time: '18:00',
          teamA: 'CS Hoops',
          teamB: 'EC Dunkers',
          ground: 'Indoor Court 1',
          status: 'completed',
          scorecard: {
            summary: 'CS Hoops 74 - 68 EC Dunkers',
            topBatters: ['Ananya Iyer 24 pts'],
            topBowlers: ['Rebounds: 11'],
          },
        },
      ],
      pointsTable: [
        { teamId: 'team-hoops', team: 'CS Hoops', played: 4, won: 4, lost: 0, points: 8, nrr: 0.95 },
      ],
    },
  ],
  teams: [
    {
      id: 'team-cs',
      name: 'CS Strikers',
      sport: 'Cricket',
      captainId: 'u-stu-1',
      viceCaptainId: 'p-102',
      xiIds: ['u-stu-1', 'p-102', 'p-103', 'p-104', 'p-105', 'p-106', 'p-107', 'p-108', 'p-109', 'p-110'],
      subIds: ['p-111', 'p-112'],
    },
    {
      id: 'team-me',
      name: 'ME Titans',
      sport: 'Cricket',
      captainId: 'p-201',
      viceCaptainId: 'p-202',
      xiIds: ['p-201', 'p-202', 'p-203', 'p-204', 'p-205', 'p-206', 'p-207', 'p-208', 'p-209', 'p-210', 'p-211'],
      subIds: ['p-212', 'p-213', 'p-214'],
    },
  ],
  playersPool: [
    { id: 'u-stu-1', name: 'Aarav Sharma', role: 'All-Rounder', sport: 'Cricket', department: 'CS' },
    { id: 'p-102', name: 'Dev Patel', role: 'Batsman', sport: 'Cricket', department: 'CS' },
    { id: 'p-103', name: 'Kabir Mehta', role: 'Wicketkeeper', sport: 'Cricket', department: 'EC' },
    { id: 'p-104', name: 'Nikhil Joshi', role: 'Bowler', sport: 'Cricket', department: 'CS' },
    { id: 'p-105', name: 'Kunal Roy', role: 'Batsman', sport: 'Cricket', department: 'CS' },
    { id: 'p-106', name: 'Pranav Nair', role: 'Bowler', sport: 'Cricket', department: 'CS' },
    { id: 'p-107', name: 'Ishaan Gupta', role: 'All-Rounder', sport: 'Cricket', department: 'CS' },
    { id: 'p-108', name: 'Tushar Kulkarni', role: 'Batsman', sport: 'Cricket', department: 'CS' },
    { id: 'p-109', name: 'Varun Singh', role: 'Bowler', sport: 'Cricket', department: 'CS' },
    { id: 'p-110', name: 'Sahil Khan', role: 'Batsman', sport: 'Cricket', department: 'CS' },
    { id: 'p-111', name: 'Aditya Rao', role: 'Bowler', sport: 'Cricket', department: 'CS' },
    { id: 'p-112', name: 'Manav Desai', role: 'Wicketkeeper', sport: 'Cricket', department: 'CS' },
    { id: 'p-113', name: 'Yashwant Das', role: 'All-Rounder', sport: 'Cricket', department: 'CS' },
    { id: 'p-201', name: 'Rohan Verma', role: 'Bowler', sport: 'Cricket', department: 'ME' },
    { id: 'p-202', name: 'Arjun Malhotra', role: 'Batsman', sport: 'Cricket', department: 'ME' },
    { id: 'p-203', name: 'Harshvardhan', role: 'Wicketkeeper', sport: 'Cricket', department: 'ME' },
    { id: 'p-204', name: 'Vivek Kumar', role: 'All-Rounder', sport: 'Cricket', department: 'ME' },
    { id: 'p-205', name: 'Ritesh Jain', role: 'Bowler', sport: 'Cricket', department: 'ME' },
    { id: 'p-206', name: 'Saurabh Tiwari', role: 'Batsman', sport: 'Cricket', department: 'ME' },
    { id: 'p-207', name: 'Deepak Yadav', role: 'Bowler', sport: 'Cricket', department: 'ME' },
    { id: 'p-208', name: 'Gaurav Bansal', role: 'Batsman', sport: 'Cricket', department: 'ME' },
    { id: 'p-209', name: 'Omkar Patil', role: 'All-Rounder', sport: 'Cricket', department: 'ME' },
    { id: 'p-210', name: 'Nitin Chauhan', role: 'Bowler', sport: 'Cricket', department: 'ME' },
    { id: 'p-211', name: 'Akash Mishra', role: 'Batsman', sport: 'Cricket', department: 'ME' },
    { id: 'p-212', name: 'Chetan Kulkarni', role: 'Batsman', sport: 'Cricket', department: 'ME' },
    { id: 'p-213', name: 'Tarun Bose', role: 'Bowler', sport: 'Cricket', department: 'ME' },
    { id: 'p-214', name: 'Rajat Sen', role: 'Wicketkeeper', sport: 'Cricket', department: 'ME' },
  ],
  leaderboard: [
    { id: 'u-stu-1', name: 'Aarav Sharma', role: 'All-Rounder', sport: 'Cricket', tournamentId: 't-1', matches: 18, batting: 642, bowling: 14, fielding: 12, overall: 94 },
    { id: 'p-102', name: 'Dev Patel', role: 'Batsman', sport: 'Cricket', tournamentId: 't-1', matches: 17, batting: 598, bowling: 2, fielding: 9, overall: 89 },
    { id: 'p-201', name: 'Rohan Verma', role: 'Bowler', sport: 'Cricket', tournamentId: 't-1', matches: 16, batting: 112, bowling: 24, fielding: 8, overall: 91 },
    { id: 'p-103', name: 'Kabir Mehta', role: 'Wicketkeeper', sport: 'Cricket', tournamentId: 't-1', matches: 18, batting: 445, bowling: 0, fielding: 21, overall: 86 },
    { id: 'p-104', name: 'Nikhil Joshi', role: 'Bowler', sport: 'Cricket', tournamentId: 't-1', matches: 15, batting: 84, bowling: 19, fielding: 6, overall: 82 },
    { id: 'p-5', name: 'Ananya Iyer', role: 'Point Guard', sport: 'Basketball', tournamentId: 't-3', matches: 12, batting: 248, bowling: 64, fielding: 42, overall: 90 },
  ],
  facilities: [
    { id: 'fac-1', name: 'Main Oval Ground', type: 'Ground' },
    { id: 'fac-2', name: 'Turf Arena B', type: 'Ground' },
    { id: 'fac-3', name: 'Indoor Court 1', type: 'Court' },
    { id: 'fac-4', name: 'Bowling Machine & Nets', type: 'Equipment' },
  ],
  bookings: [
    {
      id: 'bk-1',
      facilityId: 'fac-1',
      facilityName: 'Main Oval Ground',
      date: '2026-12-07',
      slot: '08:00 - 10:00',
      userId: 'u-stu-1',
      userName: 'Aarav Sharma',
      purpose: 'CS Strikers Net Practice',
      status: 'approved',
    },
    {
      id: 'bk-2',
      facilityId: 'fac-2',
      facilityName: 'Turf Arena B',
      date: '2026-12-07',
      slot: '16:00 - 18:00',
      userId: 'p-4',
      userName: 'Siddharth Rao',
      purpose: 'Football Conditioning',
      status: 'pending',
    },
    {
      id: 'bk-3',
      facilityId: 'fac-4',
      facilityName: 'Bowling Machine & Nets',
      date: '2026-12-07',
      slot: '10:00 - 12:00',
      userId: 'u-stu-1',
      userName: 'Aarav Sharma',
      purpose: 'Pace Bowling Drill',
      status: 'pending',
    },
  ],
  notifications: [
    {
      id: 'n-1',
      type: 'match',
      title: 'Match Today: CS Strikers vs ME Titans',
      body: 'Main Oval Ground at 14:00. Report 45 minutes prior for warm-up.',
      read: false,
      createdAt: '2026-12-07T09:15:00Z',
    },
    {
      id: 'n-2',
      type: 'trial',
      title: 'Trial Shortlist Published',
      body: 'You have been selected in the Inter-Department Cricket Selection Trial.',
      read: false,
      createdAt: '2026-12-06T18:30:00Z',
    },
    {
      id: 'n-3',
      type: 'booking',
      title: 'Facility Booking Approved',
      body: 'Main Oval Ground (08:00 - 10:00) has been approved.',
      read: true,
      createdAt: '2026-12-05T11:20:00Z',
    },
  ],
  auditLogs: [
    { id: 'al-1', actor: 'Dr. Rajesh Kulkarni', action: 'Approved facility booking #bk-1', target: 'Main Oval Ground', timestamp: '2026-12-07T08:05:00Z' },
    { id: 'al-2', actor: 'Meera Nair', action: 'Published T20 Group A schedule', target: 'Inter-Department Premier T20', timestamp: '2026-12-06T17:40:00Z' },
    { id: 'al-3', actor: 'Vikram Rathore', action: 'Submitted trial evaluation', target: 'Aarav Sharma (84/100)', timestamp: '2026-12-06T15:10:00Z' },
    { id: 'al-4', actor: 'Aarav Sharma', action: 'Registered for Cricket', target: 'All-Rounder', timestamp: '2026-12-05T10:00:00Z' },
    { id: 'al-5', actor: 'Dr. Rajesh Kulkarni', action: 'Updated tournament rules', target: 'Winter Varsity Football Cup', timestamp: '2026-12-04T12:20:00Z' },
    { id: 'al-6', actor: 'Meera Nair', action: 'Resolved ground conflict', target: 'Practice Oval 2', timestamp: '2026-12-03T16:45:00Z' },
  ],
};

function getUserFromToken(token) {
  if (!token) return MOCK_USERS[0];
  const id = token.replace('mock-jwt-', '');
  return MOCK_USERS.find((u) => u.id === id) || MOCK_USERS[0];
}

export async function handleMockRequest(method, path, body, { token }) {
  await delay(180);
  const [pathname, queryStr] = path.split('?');
  const params = new URLSearchParams(queryStr || '');
  const currentUser = getUserFromToken(token);

  // Public stats
  if (method === 'GET' && pathname === '/public/stats') {
    return {
      success: true,
      data: { matchesPlayed: 142, playersRegistered: 620, teams: 34, venues: 12 },
      error: null,
    };
  }

  // Auth
  if (method === 'POST' && pathname === '/auth/login') {
    const user = MOCK_USERS.find(
      (u) => u.email.toLowerCase() === String(body?.email || '').toLowerCase() && u.password === body?.password
    );
    if (!user) {
      return {
        success: false,
        data: null,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
      };
    }
    const { password: _, ...safeUser } = user;
    return {
      success: true,
      data: { user: safeUser, token: `mock-jwt-${user.id}`, refreshToken: `mock-refresh-${user.id}` },
      error: null,
    };
  }

  if (method === 'POST' && pathname === '/auth/register') {
    const exists = MOCK_USERS.some((u) => u.email.toLowerCase() === String(body?.email || '').toLowerCase());
    if (exists) {
      return {
        success: false,
        data: null,
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' },
      };
    }
    const newUser = {
      id: `u-${Date.now()}`,
      name: body.name,
      email: body.email,
      password: body.password,
      role: body.role || 'student',
      collegeId: body.collegeId,
      department: body.department,
      year: body.year,
      sports: body.sports || [],
      emailNotifications: true,
      stats: { matches: 0, runs: 0, wickets: 0, discipline: 'Clear', fitnessHistory: [] },
    };
    MOCK_USERS.push(newUser);
    const { password: _, ...safeUser } = newUser;
    return {
      success: true,
      data: { user: safeUser, token: `mock-jwt-${newUser.id}`, refreshToken: `mock-refresh-${newUser.id}` },
      error: null,
    };
  }

  if (method === 'POST' && pathname === '/auth/forgot-password') {
    return { success: true, data: { message: 'Reset instructions sent if the email exists.' }, error: null };
  }

  if (method === 'POST' && pathname === '/auth/reset-password') {
    return { success: true, data: { message: 'Password updated successfully.' }, error: null };
  }

  if (method === 'POST' && pathname === '/auth/logout') {
    return { success: true, data: null, error: null };
  }

  if (method === 'GET' && pathname === '/auth/me') {
    const { password: _, ...safeUser } = currentUser;
    return { success: true, data: safeUser, error: null };
  }

  // Dashboard
  if (method === 'GET' && pathname.startsWith('/dashboard/')) {
    const role = pathname.split('/')[2];
    if (role === 'student') {
      return {
        success: true,
        data: {
          upcomingTrials: state.trials.slice(0, 2),
          registeredSports: state.registrations.filter((r) => r.userId === currentUser.id),
          nextMatch: {
            title: 'CS Strikers vs ME Titans',
            venue: 'Main Oval Ground',
            kickoffIso: '2026-12-08T14:00:00Z',
          },
          personalStats: currentUser.stats || { matches: 0, runs: 0, wickets: 0 },
          announcements: state.notifications.filter((n) => !n.read),
        },
        error: null,
      };
    }
    if (role === 'coach') {
      return {
        success: true,
        data: {
          pendingEvaluations: state.trialCandidates['tr-1'].filter((c) => !c.evaluated),
          shortlistCount: 14,
          upcomingMatches: state.tournaments[0].fixtures.filter((f) => f.status !== 'completed'),
        },
        error: null,
      };
    }
    if (role === 'coordinator') {
      return {
        success: true,
        data: {
          activeTournaments: state.tournaments.filter((t) => t.status !== 'completed'),
          registrationCount: 240,
          scheduleConflicts: [
            {
              id: 'conf-1',
              message: 'Main Oval Ground has overlapping fixtures on 2026-12-09 at 14:00.',
              tournamentId: 't-1',
            },
          ],
          todaysBookings: state.bookings,
        },
        error: null,
      };
    }
    return {
      success: true,
      data: {
        kpis: {
          participationRate: '74%',
          totalRegistrations: 620,
          selectionRatio: '38%',
          facilityUtilization: '82%',
        },
        recentActivity: state.auditLogs.slice(0, 4),
        pendingApprovals: state.bookings.filter((b) => b.status === 'pending'),
      },
      error: null,
    };
  }

  // Global search
  if (method === 'GET' && pathname === '/search') {
    const q = (params.get('q') || '').toLowerCase();
    return {
      success: true,
      data: {
        sports: state.sports.filter((s) => s.name.toLowerCase().includes(q)),
        tournaments: state.tournaments.filter((t) => t.name.toLowerCase().includes(q) || t.sport.toLowerCase().includes(q)),
        players: state.playersPool.filter((p) => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q)),
      },
      error: null,
    };
  }

  // Sports & Registrations
  if (method === 'GET' && pathname === '/sports') {
    return { success: true, data: state.sports, error: null };
  }

  if (method === 'GET' && pathname === '/registrations/me') {
    return {
      success: true,
      data: state.registrations.filter((r) => r.userId === currentUser.id),
      error: null,
    };
  }

  if (method === 'POST' && pathname === '/registrations') {
    const sport = state.sports.find((s) => s.id === body.sportId);
    if (!sport) return { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Sport not found' } };
    if (sport.status !== 'open') {
      return { success: false, data: null, error: { code: 'CLOSED', message: 'Registrations are closed for this sport.' } };
    }
    const already = state.registrations.find((r) => r.userId === currentUser.id && r.sportId === body.sportId);
    if (already) {
      return { success: false, data: null, error: { code: 'DUPLICATE', message: 'Already registered for this sport.' } };
    }
    const reg = {
      id: `reg-${Date.now()}`,
      userId: currentUser.id,
      sportId: sport.id,
      sportName: sport.name,
      position: body.position,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    state.registrations.unshift(reg);
    return { success: true, data: reg, error: null };
  }

  // Trials
  if (method === 'GET' && pathname === '/trials') {
    return {
      success: true,
      data: state.trials.map((t) => ({
        ...t,
        applied: t.appliedBy.includes(currentUser.id),
      })),
      error: null,
    };
  }

  if (method === 'POST' && pathname.match(/^\/trials\/[^/]+\/apply$/)) {
    const trialId = pathname.split('/')[2];
    const trial = state.trials.find((t) => t.id === trialId);
    if (!trial) return { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Trial not found' } };
    if (trial.slotsLeft <= 0) {
      return { success: false, data: null, error: { code: 'FULL', message: 'No slots remaining for this trial.' } };
    }
    if (!trial.appliedBy.includes(currentUser.id)) {
      trial.appliedBy.push(currentUser.id);
      trial.slotsLeft -= 1;
    }
    return { success: true, data: { ...trial, applied: true }, error: null };
  }

  if (method === 'GET' && pathname === '/trials/feedback/me') {
    return {
      success: true,
      data: state.trialFeedback.filter((f) => f.userId === currentUser.id),
      error: null,
    };
  }

  if (method === 'GET' && pathname.match(/^\/trials\/[^/]+\/candidates$/)) {
    const trialId = pathname.split('/')[2];
    return { success: true, data: state.trialCandidates[trialId] || [], error: null };
  }

  if (method === 'POST' && pathname.match(/^\/trials\/[^/]+\/evaluations\/[^/]+$/)) {
    const [, , trialId, , candidateId] = pathname.split('/');
    const list = state.trialCandidates[trialId] || [];
    const cand = list.find((c) => c.id === candidateId);
    if (cand) cand.evaluated = true;
    return { success: true, data: { saved: true, candidateId, ...body }, error: null };
  }

  // Tournaments
  if (method === 'GET' && pathname === '/tournaments') {
    const status = params.get('status');
    const q = (params.get('q') || '').toLowerCase();
    let list = state.tournaments;
    if (status && status !== 'all') list = list.filter((t) => t.status === status);
    if (q) list = list.filter((t) => t.name.toLowerCase().includes(q) || t.sport.toLowerCase().includes(q));
    return { success: true, data: list, error: null };
  }

  if (method === 'GET' && pathname.match(/^\/tournaments\/[^/]+$/)) {
    const id = pathname.split('/')[2];
    const t = state.tournaments.find((item) => item.id === id);
    if (!t) return { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Tournament not found' } };
    return { success: true, data: t, error: null };
  }

  if (method === 'POST' && pathname === '/tournaments') {
    const created = {
      id: `t-${Date.now()}`,
      name: body.name,
      sport: body.sport,
      status: body.status || 'upcoming',
      startDate: body.startDate,
      endDate: body.endDate,
      venue: body.venue,
      teamsCount: Number(body.teamsCount) || 4,
      rules: ['Standard college sports council rules apply.'],
      fixtures: [],
      pointsTable: [],
    };
    state.tournaments.unshift(created);
    return { success: true, data: created, error: null };
  }

  if (method === 'PATCH' && pathname.match(/^\/tournaments\/[^/]+$/)) {
    const id = pathname.split('/')[2];
    const t = state.tournaments.find((item) => item.id === id);
    if (!t) return { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Tournament not found' } };
    Object.assign(t, body);
    return { success: true, data: t, error: null };
  }

  if (method === 'POST' && pathname.match(/^\/tournaments\/[^/]+\/generate-schedule$/)) {
    const id = pathname.split('/')[2];
    const t = state.tournaments.find((item) => item.id === id);
    if (!t) return { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Tournament not found' } };
    const newFixture = {
      id: `fx-${Date.now()}`,
      group: 'Group A',
      date: t.startDate || '2026-12-15',
      time: '10:00',
      teamA: 'CS Strikers',
      teamB: 'IT Mavericks',
      ground: t.venue || 'Main Oval Ground',
      status: 'scheduled',
      scorecard: null,
    };
    t.fixtures.push(newFixture);
    return { success: true, data: t, error: null };
  }

  if (method === 'PATCH' && pathname.match(/^\/tournaments\/[^/]+\/fixtures\/[^/]+$/)) {
    const [, , tId, , fxId] = pathname.split('/');
    const t = state.tournaments.find((item) => item.id === tId);
    const fx = t?.fixtures.find((f) => f.id === fxId);
    if (!fx) return { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Fixture not found' } };
    Object.assign(fx, body);
    return { success: true, data: fx, error: null };
  }

  // Teams
  if (method === 'GET' && pathname === '/teams') {
    return { success: true, data: state.teams, error: null };
  }

  if (method === 'GET' && pathname === '/players') {
    const sport = params.get('sport');
    const list = sport ? state.playersPool.filter((p) => p.sport === sport) : state.playersPool;
    return { success: true, data: list, error: null };
  }

  if (method === 'PUT' && pathname.match(/^\/teams\/[^/]+\/squad$/)) {
    const teamId = pathname.split('/')[2];
    const team = state.teams.find((t) => t.id === teamId);
    if (!team) return { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Team not found' } };
    Object.assign(team, body);
    return { success: true, data: team, error: null };
  }

  // Leaderboard
  if (method === 'GET' && pathname === '/leaderboard') {
    const scope = params.get('scope') || 'all-time';
    const sport = params.get('sport') || 'all';
    let rows = [...state.leaderboard];
    if (scope === 'tournament') {
      rows = rows.filter((r) => r.tournamentId === 't-1');
    } else if (scope === 'sport' && sport !== 'all') {
      rows = rows.filter((r) => r.sport === sport);
    }
    return { success: true, data: rows, error: null };
  }

  // Facilities
  if (method === 'GET' && pathname === '/facilities') {
    return { success: true, data: state.facilities, error: null };
  }

  if (method === 'GET' && pathname === '/facilities/bookings') {
    const date = params.get('date');
    const list = date ? state.bookings.filter((b) => b.date === date) : state.bookings;
    return { success: true, data: list, error: null };
  }

  if (method === 'POST' && pathname === '/facilities/bookings') {
    const conflict = state.bookings.find(
      (b) => b.facilityId === body.facilityId && b.date === body.date && b.slot === body.slot && b.status !== 'rejected'
    );
    if (conflict) {
      return {
        success: false,
        data: null,
        error: { code: 'CONFLICT', message: `Slot already booked by ${conflict.userName} (${conflict.purpose}).` },
      };
    }
    const fac = state.facilities.find((f) => f.id === body.facilityId);
    const created = {
      id: `bk-${Date.now()}`,
      facilityId: body.facilityId,
      facilityName: fac?.name || 'Facility',
      date: body.date,
      slot: body.slot,
      userId: currentUser.id,
      userName: currentUser.name,
      purpose: body.purpose,
      status: 'pending',
    };
    state.bookings.unshift(created);
    return { success: true, data: created, error: null };
  }

  if (method === 'DELETE' && pathname.match(/^\/facilities\/bookings\/[^/]+$/)) {
    const id = pathname.split('/')[3];
    state.bookings = state.bookings.filter((b) => b.id !== id);
    return { success: true, data: { deleted: id }, error: null };
  }

  if (method === 'PATCH' && pathname.match(/^\/facilities\/bookings\/[^/]+$/)) {
    const id = pathname.split('/')[3];
    const bk = state.bookings.find((b) => b.id === id);
    if (!bk) return { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Booking not found' } };
    bk.status = body.status;
    return { success: true, data: bk, error: null };
  }

  // Notifications
  if (method === 'GET' && pathname === '/notifications') {
    return { success: true, data: state.notifications, error: null };
  }

  if (method === 'PATCH' && pathname.match(/^\/notifications\/[^/]+\/read$/)) {
    const id = pathname.split('/')[2];
    const n = state.notifications.find((item) => item.id === id);
    if (n) n.read = true;
    return { success: true, data: n, error: null };
  }

  if (method === 'PATCH' && pathname === '/notifications/read-all') {
    state.notifications.forEach((n) => { n.read = true; });
    return { success: true, data: state.notifications, error: null };
  }

  // Analytics
  if (method === 'GET' && pathname === '/analytics') {
    const dept = params.get('department') || 'all';
    const mult = dept === 'all' ? 1 : 0.35;
    return {
      success: true,
      data: {
        kpis: {
          participation: Math.round(620 * mult),
          registrations: Math.round(780 * mult),
          selections: Math.round(296 * mult),
          utilization: dept === 'all' ? 82 : 76,
        },
        bySport: [
          { sport: 'Cricket', count: Math.round(240 * mult) },
          { sport: 'Football', count: Math.round(185 * mult) },
          { sport: 'Basketball', count: Math.round(115 * mult) },
          { sport: 'Badminton', count: Math.round(80 * mult) },
        ],
        funnel: [
          { stage: 'Registered', count: Math.round(780 * mult) },
          { stage: 'Attended Trial', count: Math.round(540 * mult) },
          { stage: 'Selected', count: Math.round(296 * mult) },
        ],
        facilityUtilization: [
          { facility: 'Main Oval', percent: 91 },
          { facility: 'Turf Arena B', percent: 84 },
          { facility: 'Indoor Court 1', percent: 78 },
          { facility: 'Bowling Nets', percent: 74 },
        ],
        auditLogs: state.auditLogs,
      },
      error: null,
    };
  }

  // Profile
  if (method === 'GET' && pathname === '/profile') {
    const { password: _, ...safeUser } = currentUser;
    return { success: true, data: safeUser, error: null };
  }

  if (method === 'PATCH' && pathname === '/profile') {
    Object.assign(currentUser, body);
    const { password: _, ...safeUser } = currentUser;
    return { success: true, data: safeUser, error: null };
  }

  if (method === 'POST' && pathname === '/profile/password') {
    if (body.currentPassword !== currentUser.password) {
      return { success: false, data: null, error: { code: 'WRONG_PASSWORD', message: 'Current password is incorrect.' } };
    }
    currentUser.password = body.newPassword;
    return { success: true, data: { updated: true }, error: null };
  }

  if (method === 'PATCH' && pathname === '/profile/preferences') {
    currentUser.emailNotifications = Boolean(body.emailNotifications);
    return { success: true, data: { emailNotifications: currentUser.emailNotifications }, error: null };
  }

  return {
    success: false,
    data: null,
    error: { code: 'NOT_FOUND', message: `No mock handler for ${method} ${pathname}` },
  };
}
