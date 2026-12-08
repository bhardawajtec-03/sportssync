import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { LeaderboardPage } from '../pages/LeaderboardPage';
import { TeamsPage } from '../pages/TeamsPage';
import { AuthProvider } from '../store/auth';
import { ToastProvider } from '../store/toast';
import { getPasswordStrength } from '../utils/formatters';

vi.mock('../api/client', () => ({
  setAuthTokens: vi.fn(),
  getAccessToken: vi.fn(() => null),
  clearAuthTokens: vi.fn(),
  registerUnauthorizedHandler: vi.fn(),
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  logoutUser: vi.fn(async () => ({ success: true })),
  getCurrentUser: vi.fn(async () => ({ success: false })),
  getLeaderboard: vi.fn(async () => ({
    success: true,
    data: {
      rows: [
        { id: '1', name: 'Aarav Sharma', role: 'All-Rounder', sport: 'Cricket', matches: 10, batting: 85, bowling: 80, fielding: 88, overall: 86 },
        { id: '2', name: 'Dev Patel', role: 'Batsman', sport: 'Cricket', matches: 8, batting: 82, bowling: 20, fielding: 75, overall: 78 },
      ],
      playerOfTournament: { id: '1', name: 'Aarav Sharma', potScore: 91.2 },
      formula: 'Balanced POT formula',
    },
  })),
  getTeams: vi.fn(async () => ({
    success: true,
    data: [
      { id: 'team-1', name: 'CS Strikers', xiIds: ['p1', 'p2'], subIds: [], captainId: 'p1', viceCaptainId: '', selectionVersion: 1, selectionHistory: [] },
    ],
  })),
  getAvailablePlayers: vi.fn(async () => ({
    success: true,
    data: [
      { id: 'p1', name: 'Aarav Sharma', role: 'Batsman', department: 'CS' },
      { id: 'p2', name: 'Kabir Mehta', role: 'Bowler', department: 'ME' },
    ],
  })),
  autoSelectTeamXI: vi.fn(),
  saveTeamSquad: vi.fn(),
}));

function renderWithProviders(ui, { route = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Auth Forms', () => {
  it('validates empty login fields with inline error messages', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { route: '/login' });

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
  });

  it('toggles password visibility on login form', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { route: '/login' });

    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');
  });

  it('computes password strength and validates registration form', async () => {
    expect(getPasswordStrength('abc').label).toBe('Very Weak');
    expect(getPasswordStrength('Abcd1234!').label).toBe('Very Strong');

    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />, { route: '/register' });

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText(/full name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/college id is required/i)).toBeInTheDocument();
  });
});

describe('Leaderboard', () => {
  it('renders leaderboard rows, filters by search, and exports CSV', async () => {
    const user = userEvent.setup();
    const createObjUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    renderWithProviders(<LeaderboardPage />);

    await waitFor(() => {
      expect(screen.getByRole('cell', { name: 'Aarav Sharma' })).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText(/search player/i), 'Dev');
    expect(screen.getByRole('cell', { name: 'Dev Patel' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Aarav Sharma' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /export csv/i }));
    expect(createObjUrlSpy).toHaveBeenCalledTimes(1);

    createObjUrlSpy.mockRestore();
    revokeSpy.mockRestore();
  });
});

describe('Teams Squad Builder', () => {
  it('shows unmet squad validation rules and disables Save Squad until fixed', async () => {
    renderWithProviders(<TeamsPage />);

    await waitFor(() => {
      expect(screen.getByText(/CS Strikers/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Playing XI must have exactly 11 players/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save squad/i })).toBeDisabled();
  });
});
