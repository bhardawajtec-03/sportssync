# SportSync — Smart College Sports Management Platform

SportSync is a full-stack college sports management platform built with **React + Vite + Three.js + GSAP + Chart.js** on the frontend and **Node.js + Express + MongoDB (Mongoose) + Socket.IO + Zod + JWT/bcrypt** on the backend.

## 1. Quick Start (`npm install`, `.env`, `npm run dev`)

```bash
cd sportsync
npm install
cp .env.example .env
npm run seed      # Optional: explicit reset + seed (server also auto-seeds if DB is empty)
npm run dev       # Starts API + Socket.IO (:5050) and Vite frontend (:5173) concurrently
```

### Database Persistence
- If `MONGO_URI` is set in `.env`, the server connects directly to your MongoDB / Atlas cluster.
- If `MONGO_URI` is empty (default local dev), `server/config/db.js` automatically starts a persistent single-node `MongoMemoryReplSet` stored on disk in `.mongodb-data/`, supporting real MongoDB indexes and ACID transactions out of the box.

### Other Commands
- `npm run server` — Start Express + Socket.IO API server (`http://localhost:5050`)
- `npm run dev:web` — Start Vite frontend only (`http://localhost:5173`)
- `npm run build` — Production build (`dist/`)
- `npm test` — Run all Vitest unit, component, and Supertest+MongoDB integration tests
- `npm run test:e2e` — Run Playwright end-to-end tests against the live Express + MongoDB backend

## 2. Demo Credentials (Seeded in MongoDB)

Password for all seeded demo accounts: **`Password123!`**

| Role | Email | Capabilities |
|---|---|---|
| **Student** | `student@college.edu` | Register for open sports, apply to trials, inspect personal evaluation breakdown, book facilities, track personal stats & notifications |
| **Coach** | `coach@college.edu` | Score trial candidates, record fitness & discipline, auto-select & save Playing XI/squads for assigned sport (`Cricket`) |
| **Coordinator** | `coordinator@college.edu` | Approve/reject registrations, create trials, create/edit/publish/cancel tournaments, generate conflict-free schedules, enter match results |
| **Admin** | `admin@college.edu` | Full permissions + approve facility bookings, manage users/roles, configure 7-factor scoring weights, inspect analytics & audit logs, export CSV |

## 3. Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  React 19 + Vite UI (/src)                                              │
│  • Three.js 3D Stadium Cricket Ball (lazy-loaded, prefers-reduced-motion│
│  • GSAP ScrollTrigger & staggered cards                                 │
│  • Socket.IO Client (authenticated room push notifications)             │
│  • Strict RBAC routes + REST client (/src/api/client.js)                │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ REST (/api/v1) + WebSockets (:5050)
┌───────────────────────────────▼─────────────────────────────────────────┐
│  Node.js + Express + Socket.IO (/server)                                │
│  • Middleware: JWT auth, RBAC + sport/owner scope, Zod validation       │
│  • Services (pure functions):                                           │
│      - cricketScoringService.js (Bayesian batting, economy bowling,     │
│        all-rounder balance, 7 configurable weights, tie-breakers)       │
│      - selectionService.js (Exact branch-and-bound Playing XI solver)   │
│      - schedulerService.js (Backtracking 2D slot×ground scheduler)      │
│      - nrrService.js (Ball-integer overs, all-out full-overs NRR)       │
│      - notificationService.js (EventId dedup + 5s schedule debounce)    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Mongoose ODM + Transactions
┌───────────────────────────────▼─────────────────────────────────────────┐
│  MongoDB (/server/models)                                               │
│  users, sports, registrations, trials, trialApplications, trialScores,  │
│  selections (versioned), tournaments, teams, teamPlayers, fixtures,     │
│  grounds, facilityBookings, matchStats, fitnessTests, disciplineRecords,│
│  pointsTable, notifications, auditLogs                                  │
└─────────────────────────────────────────────────────────────────────────┘
```

## 4. Cricket Logic & Algorithms

1. **Player Evaluation Score (Total 100):** Configurable 7-factor weights (`batting 25, bowling 25, fielding 15, fitness 10, consistency 10, discipline 5, experience 10`) stored per sport in MongoDB and validated to sum to 100. Batting uses Bayesian shrinkage (`C = 5` prior matches toward squad mean) so small-sample outliers don't outrank consistent performers; all-rounders include a discipline balance multiplier; missing fields mark scores `provisional: true` with explicit reasons.
2. **Playing XI Constraint Solver (`selectOptimalPlayingXI`):** Uses exact branch-and-bound backtracking over score-ordered candidates to guarantee the highest-scoring valid XI (`11` players, `>= 5` Batsmen, `>= 4` Bowlers/All-Rounders, `= 1` Wicketkeeper, `>= 1` All-Rounder if available, `<= 4` Substitutes, unique Captain & Vice-Captain) with zero double-counting. Missing wicketkeepers trigger an explicit coach confirmation suggestion.
3. **Tournament Scheduler (`generateTournamentSchedule`):** Backtracking solver over a 2D `(timeSlot × ground)` grid respecting daily windows, blackout dates, no ground/team overlap, no duplicate fixtures, and configurable `minRestMinutes`, verified by a separate `validateSchedule` checker.
4. **Points Table & NRR (`calculatePointsAndNRR`):** Recalculated transactionally inside MongoDB. Overs are stored internally as integer balls (`3.4 overs = 22 balls`), all-out innings count full allotted overs per ICC rules, and `no result` / abandoned matches award 1 point each with zero NRR impact.

## 5. Known Limitations

- **Password Reset Email Delivery:** In local development without an SMTP provider, `POST /api/v1/auth/forgot-password` returns a `devResetToken` so the reset flow can be completed directly in the UI without an external mail server.
- **Forecasting (Phase 2 Optional):** Predictive form-trend/AI summaries (`GEMINI_API_KEY`) are not enabled in this release; all analytics and leaderboards reflect verified historical database records.
- **Playwright Multi-Viewport Audit:** Automated E2E tests verify the full end-to-end flow at desktop viewport; mobile/tablet layouts (375px / 768px) rely on responsive CSS grid & sidebar drawer breakpoints.
