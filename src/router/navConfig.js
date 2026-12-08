import {
  LayoutDashboard,
  Medal,
  ClipboardCheck,
  Trophy,
  Users,
  BarChart3,
  CalendarClock,
  Bell,
  LineChart,
  UserCircle,
  Settings,
} from 'lucide-react';

export const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['student', 'coach', 'coordinator', 'admin'] },
  { path: '/sports', label: 'Sport Registration', icon: Medal, roles: ['student', 'coordinator', 'admin'] },
  { path: '/trials', label: 'Trials', icon: ClipboardCheck, roles: ['student', 'coach', 'coordinator', 'admin'] },
  { path: '/tournaments', label: 'Tournaments', icon: Trophy, roles: ['student', 'coach', 'coordinator', 'admin'] },
  { path: '/teams', label: 'Teams & Squads', icon: Users, roles: ['coach', 'coordinator', 'admin'] },
  { path: '/leaderboard', label: 'Leaderboard', icon: BarChart3, roles: ['student', 'coach', 'coordinator', 'admin'] },
  { path: '/facilities', label: 'Facility Booking', icon: CalendarClock, roles: ['student', 'coach', 'coordinator', 'admin'] },
  { path: '/notifications', label: 'Notifications', icon: Bell, roles: ['student', 'coach', 'coordinator', 'admin'] },
  { path: '/analytics', label: 'Admin Analytics', icon: LineChart, roles: ['admin'] },
  { path: '/profile', label: 'Profile', icon: UserCircle, roles: ['student', 'coach', 'coordinator', 'admin'] },
  { path: '/settings', label: 'Settings', icon: Settings, roles: ['student', 'coach', 'coordinator', 'admin'] },
];

export function getNavForRole(role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
