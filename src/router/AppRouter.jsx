import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PublicLayout } from '../layouts/PublicLayout';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { DashboardPage } from '../pages/DashboardPage';
import { FacilitiesPage } from '../pages/FacilitiesPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { LandingPage } from '../pages/LandingPage';
import { LeaderboardPage } from '../pages/LeaderboardPage';
import { LoginPage } from '../pages/LoginPage';
import { NotificationsPage } from '../pages/NotificationsPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { SettingsPage } from '../pages/SettingsPage';
import { SportsPage } from '../pages/SportsPage';
import { TeamsPage } from '../pages/TeamsPage';
import { TournamentDetailPage } from '../pages/TournamentDetailPage';
import { TournamentsPage } from '../pages/TournamentsPage';
import { TrialsPage } from '../pages/TrialsPage';
import { useAuth } from '../store/auth';
import { LoadingSkeleton } from '../components/StateViews';

function RequireAuth({ roles, children }) {
  const { isAuthenticated, user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="container" style={{ padding: '48px 20px' }}>
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function PublicOrDashboardLayout() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <DashboardLayout /> : <PublicLayout />;
}

export function AppRouter() {
  return (
    <Routes>
      {/* Public routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Shared public + authenticated tournament routes */}
      <Route element={<PublicOrDashboardLayout />}>
        <Route path="/tournaments" element={<TournamentsPage />} />
        <Route path="/tournaments/:id" element={<TournamentDetailPage />} />
      </Route>

      {/* Authenticated dashboard routes */}
      <Route
        element={
          <RequireAuth>
            <DashboardLayout />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route
          path="/sports"
          element={
            <RequireAuth roles={['student', 'coordinator', 'admin']}>
              <SportsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/trials"
          element={
            <RequireAuth roles={['student', 'coach', 'coordinator', 'admin']}>
              <TrialsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/teams"
          element={
            <RequireAuth roles={['coach', 'coordinator', 'admin']}>
              <TeamsPage />
            </RequireAuth>
          }
        />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/facilities" element={<FacilitiesPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route
          path="/analytics"
          element={
            <RequireAuth roles={['admin']}>
              <AnalyticsPage />
            </RequireAuth>
          }
        />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
