# Baseball DFS Optimizer - PRD

## Original Problem Statement
Build a baseball DFS optimizer using DraftKings scoring. Make it simple to use and add in all mathematical math to win tournaments. Single user tool, free sports data API for live stats, include the top math used by top 1% DFS players in the world to take down tournaments.

## Architecture
- **Frontend**: React + Tailwind + Shadcn UI (dark theme, control room design)
- **Backend**: FastAPI + MongoDB (caching) + PuLP (optimization) + scipy/numpy (simulation)
- **Data Source**: MLB-StatsAPI (free, no key) with mock data fallback

## User Personas
- DFS grinders who play MLB on DraftKings tournaments (GPPs)
- Single-user tool, no auth required

## Core Requirements (Static)
1. Player pool with real MLB data or quality mock data
2. DraftKings-accurate MLB scoring rules
3. $50,000 salary cap with 10-player roster (2P, 1C, 1-1B, 1-2B, 1-3B, 1-SS, 3-OF)
4. Advanced tournament math: ownership leverage, correlation stacking, GTO adjustments, Monte Carlo simulation
5. Multi-lineup generation with exposure management
6. CSV export for DraftKings upload

## What's Been Implemented (Feb 2026)
- Full player pool dashboard with 90 mock MLB players
- **DraftKings CSV Upload** - Import real contest player pools with drag & drop
  - Auto-detects DK columns: Position, Name + ID, Name, ID, Salary, Game Info, TeamAbbrev, AvgPointsPerGame, Ownership
  - Maps SP/RP to P, generates ceiling/floor/stdev from FPPG
  - Estimates ownership from salary when not provided
- DraftKings salary cap tracker with visual progress bar
- Player lock/exclude functionality
- Position filtering and search
- Sortable columns (salary, projection, ceiling, ownership, leverage, value)
- Linear programming optimizer (PuLP) with DK position constraints
- Ownership leverage calculator (log-utility model)
- Correlation stacking engine (same-team bonus)
- Game Theory Optimal (GTO) field adjustments
- Monte Carlo simulation (5K iterations per lineup)
- Multi-lineup generator (up to 150 lineups)
- Exposure tracking and management
- CSV export for DraftKings upload
- MLB-StatsAPI integration (falls back to mock when no live games)

## Prioritized Backlog
### P0 (Critical)
- ~~Core optimizer engine~~ DONE
- ~~Player pool with projections~~ DONE
- ~~Multi-lineup generation~~ DONE

### P1 (High)
- Bring-back stack support (opposing team correlation)
- Pitcher vs. batter matchup analysis
- Historical backtest mode
- Real ownership projections integration

### P2 (Medium)
- Save/load lineup sets
- Showdown mode (Captain Mode) support
- Weather/park factor adjustments
- Late swap optimization

## Recently Completed (Feb 2026)
- Generated Top 3 GPP tournament lineups from real DraftKings contest #189244043
  - Uploaded 607-player contest pool via /api/upload-csv
  - Optimizer produced 3 correlated 5-man stacks (BAL x2, MIA x1) with Monte Carlo sims
  - Lineups projected 111-114 pts with 208-212 ceiling
- Implemented specific position display (SP, RP, CF, LF, 1B, 2B, etc.) in UI alongside DK roster slot mapping
  - `display_position` field preserves original DK positions, internal optimizer uses standard slots
  - Color-coded position badges in Player Pool and Generated Lineups
- Re-imported live DraftKings contest data (80 players) - verified SP/RP/position badges display correctly
- **Live Player Status from MLB Stats API** (auto-refresh every 5 min)
  - Backend `GET /api/player-status` fetches schedule, probable pitchers, confirmed lineups w/ batting order, IL status
  - 2-min cache in MongoDB to avoid excessive API calls
  - Status bar at top of Player Pool: game count, live games, confirmed/in-lineup/IL breakdown
  - Per-player badges: STARTER (green), #N batting order (blue), PROB (yellow), IL (red)
  - Countdown timer with manual refresh button
  - Tested: 15 games, 214 players with status, 4 confirmed, 27 in lineup, 166 IL

## Next Tasks
1. BvP (batter vs pitcher) matchup data (P1)
2. Vegas implied run totals for smarter stack selection (P1)
3. Add bring-back (game stack) correlation
4. Integrate real-time ownership projections
5. Implement lineup history/save to MongoDB
6. Add park factors for home/away adjustments
7. "Sort by Value" quick toggle (P2)
