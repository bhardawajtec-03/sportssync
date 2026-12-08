const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5050/api/v1').replace(/\/$/, '');

let accessToken = null;
let refreshToken = null;
let onUnauthorizedCallback = null;

export function setAuthTokens(token, refresh = null) {
  accessToken = token || null;
  if (refresh !== undefined) {
    refreshToken = refresh || null;
  }
}

export function getAccessToken() {
  return accessToken;
}

export function clearAuthTokens() {
  accessToken = null;
  refreshToken = null;
}

export function registerUnauthorizedHandler(cb) {
  onUnauthorizedCallback = cb;
}

async function tryRefreshToken() {
  if (!refreshToken || !API_URL) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const payload = await res.json();
    if (payload?.success && payload?.data?.token) {
      accessToken = payload.data.token;
      if (payload.data.refreshToken) {
        refreshToken = payload.data.refreshToken;
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function request(method, path, body = null, options = {}) {
  if (!API_URL) {
    return {
      success: false,
      data: null,
      error: {
        code: 'NOT_CONNECTED',
        message: 'Backend API is not connected. Configure VITE_API_URL in .env to connect to the server.',
      },
    };
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };

  try {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (res.status === 401 && !options._retried && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      const refreshed = await tryRefreshToken();
      if (refreshed) {
        return request(method, path, body, { ...options, _retried: true });
      }
      clearAuthTokens();
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
      return {
        success: false,
        data: null,
        error: { code: 'UNAUTHORIZED', message: 'Session expired. Please sign in again.' },
      };
    }

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        data: null,
        error: json?.error || { code: `HTTP_${res.status}`, message: res.statusText || 'Request failed' },
      };
    }

    return json && typeof json.success === 'boolean'
      ? json
      : { success: true, data: json, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: { code: 'NETWORK_ERROR', message: err.message || 'Unable to reach server' },
    };
  }
}

// Public & Landing
export const getLandingStats = () => request('GET', '/public/stats');

// Auth
export const loginUser = (credentials) => request('POST', '/auth/login', credentials);
export const registerUser = (payload) => request('POST', '/auth/register', payload);
export const forgotPassword = (email) => request('POST', '/auth/forgot-password', { email });
export const resetPassword = (payload) => request('POST', '/auth/reset-password', payload);
export const logoutUser = () => request('POST', '/auth/logout');
export const getCurrentUser = () => request('GET', '/auth/me');

// Dashboard & Global Search
export const getDashboardSummary = (role) => request('GET', `/dashboard/${role}`);
export const globalSearch = (query) => request('GET', `/search?q=${encodeURIComponent(query)}`);

// Sports & Registrations
export const getSports = () => request('GET', '/sports');
export const updateSportWeights = (sportId, weights) => request('PATCH', `/sports/${sportId}/weights`, weights);
export const getMyRegistrations = () => request('GET', '/registrations/me');
export const getAllRegistrations = () => request('GET', '/registrations');
export const registerForSport = (payload) => request('POST', '/registrations', payload);
export const reviewRegistration = (id, status) => request('PATCH', `/registrations/${id}`, { status });

// Trials & Player Evaluation
export const getTrials = () => request('GET', '/trials');
export const createTrial = (payload) => request('POST', '/trials', payload);
export const applyForTrial = (trialId) => request('POST', `/trials/${trialId}/apply`);
export const getMyTrialFeedback = () => request('GET', '/trials/feedback/me');
export const getTrialCandidates = (trialId) => request('GET', `/trials/${trialId}/candidates`);
export const submitTrialEvaluation = (trialId, candidateId, payload) =>
  request('POST', `/trials/${trialId}/evaluations/${candidateId}`, payload);
export const getPlayerEvaluation = (playerId = 'me') => request('GET', `/players/${playerId}/evaluation`);

// Tournaments & Fixtures
export const getTournaments = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request('GET', `/tournaments${qs ? `?${qs}` : ''}`);
};
export const getTournamentDetail = (id) => request('GET', `/tournaments/${id}`);
export const createTournament = (payload) => request('POST', '/tournaments', payload);
export const updateTournament = (id, payload) => request('PATCH', `/tournaments/${id}`, payload);
export const createTournamentTeam = (id, payload) => request('POST', `/tournaments/${id}/teams`, payload);
export const generateTournamentSchedule = (id) => request('POST', `/tournaments/${id}/generate-schedule`);
export const updateFixture = (tournamentId, fixtureId, payload) =>
  request('PATCH', `/tournaments/${tournamentId}/fixtures/${fixtureId}`, payload);
export const enterFixtureResult = (tournamentId, fixtureId, payload) =>
  request('POST', `/tournaments/${tournamentId}/fixtures/${fixtureId}/result`, payload);

// Teams & Squads
export const getTeams = () => request('GET', '/teams');
export const getAvailablePlayers = (sport) => request('GET', `/players?sport=${encodeURIComponent(sport || '')}`);
export const autoSelectTeamXI = (teamId, confirmKeeperFallback = false) =>
  request('POST', `/teams/${teamId}/auto-select`, { confirmKeeperFallback });
export const saveTeamSquad = (teamId, payload) => request('PUT', `/teams/${teamId}/squad`, payload);

// Performance & Leaderboard
export const recordMatchStat = (fixtureId, payload) => request('POST', `/matches/${fixtureId}/stats`, payload);
export const recordFitnessTest = (payload) => request('POST', '/fitness-tests', payload);
export const recordDisciplineRecord = (payload) => request('POST', '/discipline-records', payload);
export const getLeaderboard = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request('GET', `/leaderboard${qs ? `?${qs}` : ''}`);
};

// Facilities
export const getFacilities = () => request('GET', '/facilities');
export const getFacilityBookings = (date) => request('GET', `/facilities/bookings?date=${encodeURIComponent(date)}`);
export const createFacilityBooking = (payload) => request('POST', '/facilities/bookings', payload);
export const cancelFacilityBooking = (bookingId) => request('DELETE', `/facilities/bookings/${bookingId}`);
export const reviewFacilityBooking = (bookingId, decision) =>
  request('PATCH', `/facilities/bookings/${bookingId}`, { status: decision });

// Notifications
export const getNotifications = () => request('GET', '/notifications');
export const markNotificationRead = (id) => request('PATCH', `/notifications/${id}/read`);
export const markAllNotificationsRead = () => request('PATCH', '/notifications/read-all');

// Admin Analytics, Users & Audit Logs
export const getAdminAnalytics = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request('GET', `/analytics${qs ? `?${qs}` : ''}`);
};
export const getAdminUsers = () => request('GET', '/admin/users');
export const updateAdminUserRole = (userId, payload) => request('PATCH', `/admin/users/${userId}/role`, payload);
export async function downloadAnalyticsCsv(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${API_URL}/admin/analytics/export.csv${qs ? `?${qs}` : ''}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!res.ok) return { success: false, error: { message: 'Failed to export analytics CSV.' } };
  const csvText = await res.text();
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sportsync-analytics-${params.department || 'all'}-${params.range || '30d'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { success: true };
}

// Profile & Settings
export const getProfile = () => request('GET', '/profile');
export const updateProfile = (payload) => request('PATCH', '/profile', payload);
export const changePassword = (payload) => request('POST', '/profile/password', payload);
export const updatePreferences = (payload) => request('PATCH', '/profile/preferences', payload);
