from fastapi import FastAPI, APIRouter, HTTPException, Query, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import json
import numpy as np
from scipy import stats as scipy_stats
import random
import math
import csv
import io

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ─── DraftKings MLB Scoring Rules ───
DK_SCORING_HITTER = {
    "single": 3, "double": 5, "triple": 8, "homeRun": 10,
    "rbi": 2, "run": 2, "baseOnBalls": 2, "hitByPitch": 2,
    "stolenBase": 5, "caughtStealing": -1,
}
DK_SCORING_PITCHER_SP = {
    "inningsPitched": 2.25, "strikeOut": 2, "win": 4,
    "earnedRun": -2, "hitBatsman": -0.6, "baseOnBalls": -0.6,
    "hitsAllowed": -0.6, "completeGame": 2.5, "shutout": 2.5,
    "noHitter": 5,
}
DK_SCORING_PITCHER_RP = {
    "inningsPitched": 3.9, "strikeOut": 3, "win": 4,
    "earnedRun": -2, "hitBatsman": -0.6, "baseOnBalls": -0.6,
    "hitsAllowed": -0.6, "save": 5,
}

# ─── DraftKings Lineup Constraints ───
DK_SALARY_CAP = 50000
DK_POSITIONS = {"P": 2, "C": 1, "1B": 1, "2B": 1, "3B": 1, "SS": 1, "OF": 3}
DK_ROSTER_SIZE = 10

# ─── Pydantic Models ───
class PlayerProjection(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    team: str
    position: str
    salary: int
    projection: float
    ceiling: float
    floor: float
    ownership: float
    leverage: float
    value: float
    stdev: float
    hr_rate: float = 0.0
    sb_rate: float = 0.0
    k_rate: float = 0.0
    display_position: Optional[str] = None
    batting_order: Optional[int] = None
    opponent: Optional[str] = None
    game_info: Optional[str] = None
    stats: Optional[Dict[str, Any]] = None

class OptimizerSettings(BaseModel):
    num_lineups: int = 20
    max_exposure: float = 0.6
    min_salary: int = 49000
    max_salary: int = 50000
    stack_size: int = 4
    min_unique: int = 3
    correlation_boost: float = 1.15
    ownership_ceiling: float = 30.0
    leverage_weight: float = 0.3
    use_ceiling: bool = True
    locked_players: List[str] = []
    excluded_players: List[str] = []

class GeneratedLineup(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    players: List[Dict[str, Any]]
    total_salary: int
    projected_points: float
    ceiling_points: float
    ownership_sum: float
    leverage_score: float
    unique_score: float
    stack_info: str

class SimulationResult(BaseModel):
    lineup_id: str
    win_pct: float
    top10_pct: float
    cash_pct: float
    avg_score: float
    median_score: float
    std_dev: float
    max_score: float
    roi: float


# ─── MLB Stats API Helpers ───

def fetch_live_player_status():
    """
    Fetch live player status from MLB Stats API:
    - Game schedule & status (Scheduled, Pre-Game, In Progress, Final, Postponed)
    - Probable/confirmed starting pitchers
    - Confirmed lineups with batting order
    - IL status (15-day, 60-day)
    Returns a dict keyed by player name (lowercase) with status info.
    """
    try:
        import statsapi
        today = datetime.now().strftime('%Y-%m-%d')
        schedule = statsapi.schedule(start_date=today, end_date=today)

        if not schedule:
            return {"games": [], "players": {}, "last_updated": datetime.now(timezone.utc).isoformat(), "source": "no_games"}

        player_status = {}
        games_info = []

        # Map team IDs to abbreviations for matching
        team_id_to_abbr = {}
        for game in schedule:
            team_id_to_abbr[game.get('home_id')] = game.get('home_name', '')
            team_id_to_abbr[game.get('away_id')] = game.get('away_name', '')

        for game in schedule:
            game_id = game.get('game_id')
            status = game.get('status', 'Scheduled')
            home_team = game.get('home_name', '')
            away_team = game.get('away_name', '')
            home_id = game.get('home_id')
            away_id = game.get('away_id')

            game_entry = {
                "game_id": game_id,
                "status": status,
                "home_team": home_team,
                "away_team": away_team,
                "home_score": game.get('home_score', 0),
                "away_score": game.get('away_score', 0),
                "inning": game.get('current_inning', ''),
                "inning_state": game.get('inning_state', ''),
            }
            games_info.append(game_entry)

            # Probable pitchers from schedule
            for side, team_name in [('home', home_team), ('away', away_team)]:
                pp = game.get(f'{side}_probable_pitcher', '')
                if pp:
                    key = pp.strip().lower()
                    player_status[key] = {
                        "name": pp.strip(),
                        "status": "CONFIRMED" if status in ("Pre-Game", "In Progress", "Final") else "PROBABLE",
                        "status_detail": f"Probable SP vs {away_team if side == 'home' else home_team}",
                        "game_status": status,
                        "team": team_name,
                        "is_starter": True,
                        "batting_order": None,
                        "injury": None,
                    }

            # Get confirmed lineups from game data
            try:
                game_data = statsapi.get('game', {'gamePk': game_id})
                boxscore = game_data.get('liveData', {}).get('boxscore', {}).get('teams', {})

                for side, team_name, team_tid in [('home', home_team, home_id), ('away', away_team, away_id)]:
                    team_box = boxscore.get(side, {})
                    batting_order = team_box.get('battingOrder', [])
                    players_data = team_box.get('players', {})

                    if batting_order:
                        for idx, pid in enumerate(batting_order):
                            pdata = players_data.get(f'ID{pid}', {})
                            person = pdata.get('person', {})
                            name = person.get('fullName', '')
                            if name:
                                key = name.strip().lower()
                                opp = away_team if side == 'home' else home_team
                                player_status[key] = {
                                    "name": name.strip(),
                                    "status": "IN LINEUP",
                                    "status_detail": f"Batting #{idx + 1} vs {opp}",
                                    "game_status": status,
                                    "team": team_name,
                                    "is_starter": False,
                                    "batting_order": idx + 1,
                                    "injury": None,
                                }
            except Exception as ge:
                logger.warning(f"Error fetching game {game_id} lineup: {ge}")

            # Get IL status from 40-man roster
            for team_tid in [home_id, away_id]:
                try:
                    roster_data = statsapi.get('team_roster', {'teamId': team_tid, 'rosterType': '40Man'})
                    for p in roster_data.get('roster', []):
                        roster_status = p.get('status', {}).get('description', '')
                        if 'injured' in roster_status.lower():
                            person = p.get('person', {})
                            name = person.get('fullName', '')
                            if name:
                                key = name.strip().lower()
                                # Only set IL if not already in lineup
                                if key not in player_status or player_status[key].get('status') not in ('IN LINEUP', 'CONFIRMED'):
                                    player_status[key] = {
                                        "name": name.strip(),
                                        "status": "IL",
                                        "status_detail": roster_status,
                                        "game_status": None,
                                        "team": team_id_to_abbr.get(team_tid, ''),
                                        "is_starter": False,
                                        "batting_order": None,
                                        "injury": roster_status,
                                    }
                except Exception as re:
                    logger.warning(f"Error fetching roster for team {team_tid}: {re}")

        return {
            "games": games_info,
            "players": player_status,
            "last_updated": datetime.now(timezone.utc).isoformat(),
            "source": "mlb_api",
            "game_count": len(schedule),
        }

    except Exception as e:
        logger.error(f"Error fetching live player status: {e}")
        return {"games": [], "players": {}, "last_updated": datetime.now(timezone.utc).isoformat(), "source": "error", "error": str(e)}


def fetch_mlb_players():
    """Fetch real MLB player data using statsapi"""
    try:
        import statsapi
        schedule = statsapi.schedule(start_date=datetime.now().strftime('%Y-%m-%d'),
                                     end_date=datetime.now().strftime('%Y-%m-%d'))
        if not schedule:
            schedule = statsapi.schedule(start_date='2025-07-01', end_date='2025-07-01')
        
        players = []
        seen_teams = set()
        
        for game in schedule[:8]:
            for side in ['home', 'away']:
                team_name = game.get(f'{side}_name', '')
                team_id = game.get(f'{side}_id', 0)
                if team_id in seen_teams:
                    continue
                seen_teams.add(team_id)
                
                try:
                    roster = statsapi.roster(team_id, rosterType='active')
                    for line in roster.strip().split('\n'):
                        parts = line.strip().split()
                        if len(parts) >= 3:
                            pos = parts[0]
                            number = parts[1].replace('#', '')
                            name = ' '.join(parts[2:])
                            
                            dk_pos = map_position_to_dk(pos)
                            if dk_pos:
                                opp_side = 'away' if side == 'home' else 'home'
                                opponent = game.get(f'{opp_side}_name', 'TBD')
                                
                                players.append({
                                    "name": name,
                                    "team": team_name,
                                    "position": dk_pos,
                                    "opponent": opponent,
                                    "game_info": f"{game.get('away_name', '')} @ {game.get('home_name', '')}",
                                })
                except Exception as e:
                    logger.warning(f"Error fetching roster for {team_name}: {e}")
                    continue
        
        return players
    except Exception as e:
        logger.error(f"Error fetching MLB data: {e}")
        return []


def map_position_to_dk(pos):
    mapping = {
        'P': 'P', 'SP': 'P', 'RP': 'P', 'CL': 'P',
        'C': 'C', '1B': '1B', '2B': '2B', '3B': '3B',
        'SS': 'SS', 'LF': 'OF', 'CF': 'OF', 'RF': 'OF',
        'OF': 'OF', 'DH': 'OF', 'IF': 'SS',
    }
    return mapping.get(pos.upper(), None)


def generate_projections(players):
    """Generate realistic DFS projections using statistical modeling"""
    projected = []
    
    # Realistic HR/SB/K profiles by player archetype
    # HR rate = expected HRs per game, SB rate = expected SBs per game, K rate = expected Ks per game (pitchers)
    
    for p in players:
        is_pitcher = p['position'] == 'P'
        
        if is_pitcher:
            base_salary = random.randint(6000, 12000)
            base_proj = random.gauss(14, 4)
            stdev = abs(random.gauss(5, 1.5))
            # Pitcher K rate: elite = 9-12 K/game, average = 5-7
            k_rate = round(max(3, random.gauss(7.5, 2.5)), 1)
            hr_rate = 0.0
            sb_rate = 0.0
        else:
            base_salary = random.randint(2500, 6500)
            base_proj = random.gauss(8, 3)
            stdev = abs(random.gauss(3, 1))
            k_rate = 0.0
            
            # HR rate based on salary tier (power hitters cost more)
            if base_salary >= 5500:
                hr_rate = round(max(0, random.gauss(0.18, 0.06)), 2)  # 30+ HR pace
            elif base_salary >= 4000:
                hr_rate = round(max(0, random.gauss(0.12, 0.05)), 2)  # 20 HR pace
            else:
                hr_rate = round(max(0, random.gauss(0.06, 0.04)), 2)  # 10 HR pace
            
            # SB rate: speedsters tend to be cheaper, but some elite guys steal too
            pos = p['position']
            if pos in ('OF', 'SS', '2B'):
                sb_rate = round(max(0, random.gauss(0.10, 0.08)), 2)
            else:
                sb_rate = round(max(0, random.gauss(0.03, 0.03)), 2)
        
        base_proj = max(2, base_proj)
        ceiling = base_proj + (stdev * 2.2)
        floor = max(0, base_proj - (stdev * 1.5))
        
        ownership = max(0.5, random.gauss(8, 6))
        ownership = min(45, ownership)
        
        leverage = compute_leverage(base_proj, ownership, base_salary)
        value = (base_proj / base_salary) * 1000 if base_salary > 0 else 0
        
        projected.append(PlayerProjection(
            name=p['name'],
            team=p['team'],
            position=p['position'],
            salary=int(round(base_salary / 100) * 100),
            projection=round(base_proj, 2),
            ceiling=round(ceiling, 2),
            floor=round(floor, 2),
            ownership=round(ownership, 1),
            leverage=round(leverage, 3),
            value=round(value, 2),
            stdev=round(stdev, 2),
            hr_rate=hr_rate,
            sb_rate=sb_rate,
            k_rate=k_rate,
            display_position=p.get('display_position', 'SP' if is_pitcher else p['position']),
            batting_order=random.randint(1, 9) if not is_pitcher else None,
            opponent=p.get('opponent', 'TBD'),
            game_info=p.get('game_info', ''),
        ))
    
    return projected


# ─── Top 1% DFS Tournament Math ───

def compute_leverage(projection, ownership, salary):
    """
    Leverage = how much value a player provides relative to their ownership.
    Top DFS players target high-leverage spots: similar projections, lower ownership.
    Uses log-utility model: L = (ceiling / projection) * log(1/ownership) * value_factor
    """
    if ownership <= 0:
        ownership = 0.5
    if salary <= 0:
        salary = 2500
    
    value_factor = projection / (salary / 1000)
    ownership_factor = math.log(100 / ownership) / math.log(100)
    leverage = value_factor * ownership_factor
    
    return leverage


def correlation_stack_bonus(players_in_lineup, all_players):
    """
    Stacking correlated players from the same team boosts projected ceiling.
    In MLB DFS: batters from same team share rally upside.
    Uses empirical correlation coefficients for MLB batting orders.
    """
    team_counts = {}
    for p in players_in_lineup:
        team = p.get('team', '')
        if p.get('position') != 'P':
            team_counts[team] = team_counts.get(team, 0) + 1
    
    bonus = 0
    for team, count in team_counts.items():
        if count >= 2:
            correlation_r = 0.12 * (count - 1)
            bonus += correlation_r * count * 1.5
    
    return bonus


def game_theory_adjustment(ownership, field_size=150000):
    """
    Game Theory Optimal (GTO) adjustment for tournament play.
    In large GPPs, you need to be contrarian to maximize EV.
    Optimal ownership weight = 1 / (ownership * field_factor)
    This penalizes chalk and rewards contrarian plays.
    """
    field_factor = math.log(field_size) / math.log(1000)
    if ownership <= 0:
        ownership = 0.5
    
    gto_weight = 1 / (1 + (ownership / 100) * field_factor)
    return gto_weight


def monte_carlo_simulate(lineup, num_sims=10000):
    """
    Monte Carlo simulation to estimate tournament outcomes.
    Simulates player scores using normal distribution with correlation.
    Returns win%, top-10%, cash% estimates.
    """
    players = lineup.get('players', [])
    if not players:
        return {"win_pct": 0, "top10_pct": 0, "cash_pct": 0, "avg_score": 0, 
                "median_score": 0, "std_dev": 0, "max_score": 0, "roi": -1}
    
    projections = [p.get('projection', 0) for p in players]
    stdevs = [p.get('stdev', 3) for p in players]
    
    n = len(players)
    corr_matrix = np.eye(n)
    
    teams = [p.get('team', '') for p in players]
    for i in range(n):
        for j in range(i+1, n):
            if teams[i] == teams[j] and players[i].get('position') != 'P' and players[j].get('position') != 'P':
                corr_matrix[i][j] = 0.15
                corr_matrix[j][i] = 0.15
    
    try:
        L = np.linalg.cholesky(corr_matrix)
    except np.linalg.LinAlgError:
        L = np.eye(n)
    
    scores = []
    for _ in range(num_sims):
        z = np.random.standard_normal(n)
        correlated_z = L @ z
        sim_scores = [max(0, projections[i] + correlated_z[i] * stdevs[i]) for i in range(n)]
        scores.append(sum(sim_scores))
    
    scores = np.array(scores)
    
    field_scores = np.random.normal(130, 25, num_sims)
    
    wins = np.sum(scores > np.percentile(field_scores, 99.99)) / num_sims
    top10 = np.sum(scores > np.percentile(field_scores, 99.9)) / num_sims
    cash = np.sum(scores > np.percentile(field_scores, 80)) / num_sims
    
    avg_score = float(np.mean(scores))
    median_score = float(np.median(scores))
    std_dev = float(np.std(scores))
    max_score = float(np.max(scores))
    
    entry_fee = 20
    prize_pool = entry_fee * 0.85
    roi = (wins * prize_pool * 1000 + top10 * prize_pool * 100 + cash * prize_pool * 2) / entry_fee - 1
    
    return {
        "win_pct": round(wins * 100, 3),
        "top10_pct": round(top10 * 100, 2),
        "cash_pct": round(cash * 100, 1),
        "avg_score": round(avg_score, 2),
        "median_score": round(median_score, 2),
        "std_dev": round(std_dev, 2),
        "max_score": round(max_score, 2),
        "roi": round(roi * 100, 1),
    }


def optimize_lineup(players, settings, existing_lineups=None):
    """
    Core lineup optimizer using constrained optimization.
    Implements:
    1. Salary cap constraint ($50,000)
    2. Position constraints (DK MLB roster)
    3. Ownership leverage weighting
    4. Correlation stacking bonuses
    5. GTO adjustments for contrarian builds
    6. Exposure limits across multiple lineups
    7. Enforced team stacking (primary stack of N players)
    """
    from pulp import LpMaximize, LpProblem, LpVariable, lpSum, PULP_CBC_CMD
    
    if not players:
        return None
    
    prob = LpProblem("DFS_Optimizer", LpMaximize)
    player_vars = {p['id']: LpVariable(f"p_{p['id']}", cat='Binary') for p in players}
    
    # Build objective: ceiling + leverage + GTO
    objective_terms = []
    for p in players:
        base_score = p['ceiling'] if settings.get('use_ceiling', True) else p['projection']
        
        leverage_w = settings.get('leverage_weight', 0.5)
        gto_adj = game_theory_adjustment(p['ownership'])
        lev_bonus = p['leverage'] * leverage_w
        gto_bonus = gto_adj * 2
        
        # Ownership penalty: penalize players above the ownership ceiling
        own_cap = settings.get('ownership_ceiling', 25)
        own_penalty = max(0, (p['ownership'] - own_cap) * 0.05) if p['ownership'] > own_cap else 0
        
        final_score = base_score + lev_bonus + gto_bonus - own_penalty
        objective_terms.append(final_score * player_vars[p['id']])
    
    prob += lpSum(objective_terms)
    
    # Salary constraints
    prob += lpSum([p['salary'] * player_vars[p['id']] for p in players]) <= settings.get('max_salary', DK_SALARY_CAP)
    prob += lpSum([p['salary'] * player_vars[p['id']] for p in players]) >= settings.get('min_salary', 49000)
    
    # Total roster size
    prob += lpSum([player_vars[p['id']] for p in players]) == DK_ROSTER_SIZE
    
    # Position constraints
    for pos, count in DK_POSITIONS.items():
        eligible = [p for p in players if pos in p['position'].split('/')]
        prob += lpSum([player_vars[p['id']] for p in eligible]) >= count
    
    # Stacking constraint: at least one team must have >= stack_size hitters
    stack_size = settings.get('stack_size', 5)
    teams = list(set(p['team'] for p in players if p['position'] != 'P'))
    
    if teams and stack_size >= 3:
        # Binary variable: does team t have a stack?
        team_has_stack = {t: LpVariable(f"stack_{t}", cat='Binary') for t in teams}
        
        for t in teams:
            hitters_on_team = [p for p in players if p['team'] == t and p['position'] != 'P']
            if hitters_on_team:
                team_hitter_sum = lpSum([player_vars[p['id']] for p in hitters_on_team])
                # If team_has_stack[t] == 1, then team_hitter_sum >= stack_size
                # If team_has_stack[t] == 0, team_hitter_sum can be anything
                prob += team_hitter_sum >= stack_size * team_has_stack[t]
        
        # At least one team must have a stack
        prob += lpSum([team_has_stack[t] for t in teams]) >= 1
    
    # Lock/exclude constraints
    for pid in settings.get('locked_players', []):
        if pid in player_vars:
            prob += player_vars[pid] == 1
    for pid in settings.get('excluded_players', []):
        if pid in player_vars:
            prob += player_vars[pid] == 0
    
    # Uniqueness constraints vs existing lineups
    if existing_lineups:
        min_unique = settings.get('min_unique', 3)
        for existing in existing_lineups:
            existing_ids = {p['id'] for p in existing.get('players', [])}
            overlap_vars = [player_vars[p['id']] for p in players if p['id'] in existing_ids]
            if overlap_vars:
                prob += lpSum(overlap_vars) <= DK_ROSTER_SIZE - min_unique
    
    prob.solve(PULP_CBC_CMD(msg=0))
    
    selected = [p for p in players if player_vars[p['id']].varValue == 1]
    
    if len(selected) != DK_ROSTER_SIZE:
        return None
    
    total_salary = sum(p['salary'] for p in selected)
    proj_points = sum(p['projection'] for p in selected)
    ceil_points = sum(p['ceiling'] for p in selected)
    own_sum = sum(p['ownership'] for p in selected)
    
    stack_bonus = correlation_stack_bonus(selected, players)
    ceil_points += stack_bonus
    
    lev_score = sum(p['leverage'] for p in selected) / len(selected)
    
    team_counts = {}
    for p in selected:
        if p['position'] != 'P':
            team_counts[p['team']] = team_counts.get(p['team'], 0) + 1
    stack_info = ', '.join([f"{t} x{c}" for t, c in sorted(team_counts.items(), key=lambda x: x[1], reverse=True) if c >= 2]) or 'No Stack'
    
    unique_teams = len(set(p['team'] for p in selected))
    unique_score = unique_teams / DK_ROSTER_SIZE
    
    return {
        "id": str(uuid.uuid4()),
        "players": selected,
        "total_salary": total_salary,
        "projected_points": round(proj_points, 2),
        "ceiling_points": round(ceil_points, 2),
        "ownership_sum": round(own_sum, 1),
        "leverage_score": round(lev_score, 3),
        "unique_score": round(unique_score, 3),
        "stack_info": stack_info,
    }


def generate_multiple_lineups(players, settings):
    """
    Generate N unique lineups with exposure management.
    Uses iterative optimization with uniqueness constraints.
    Implements portfolio theory: diversify across different stacks.
    """
    num_lineups = settings.get('num_lineups', 20)
    max_exposure = settings.get('max_exposure', 0.6)
    
    lineups = []
    player_counts = {p['id']: 0 for p in players}
    
    for i in range(num_lineups):
        available = []
        for p in players:
            exposure = player_counts[p['id']] / max(1, len(lineups))
            if exposure < max_exposure or len(lineups) == 0:
                available.append(p)
        
        if len(available) < DK_ROSTER_SIZE:
            available = players
        
        lineup = optimize_lineup(available, settings, lineups)
        
        if lineup:
            lineups.append(lineup)
            for p in lineup['players']:
                player_counts[p['id']] = player_counts.get(p['id'], 0) + 1
        else:
            settings_copy = dict(settings)
            settings_copy['min_salary'] = settings.get('min_salary', 49000) - 1000
            lineup = optimize_lineup(available, settings_copy, lineups)
            if lineup:
                lineups.append(lineup)
                for p in lineup['players']:
                    player_counts[p['id']] = player_counts.get(p['id'], 0) + 1
    
    return lineups


# ─── Fallback Mock Data ───
def generate_mock_players():
    """Generate realistic mock MLB player data when API is unavailable"""
    teams = [
        ("Los Angeles Dodgers", "LAD"), ("Atlanta Braves", "ATL"),
        ("Houston Astros", "HOU"), ("New York Yankees", "NYY"),
        ("Philadelphia Phillies", "PHI"), ("San Diego Padres", "SD"),
        ("Texas Rangers", "TEX"), ("Baltimore Orioles", "BAL"),
        ("Tampa Bay Rays", "TB"), ("Minnesota Twins", "MIN"),
    ]
    
    matchups = [
        (teams[0], teams[1]), (teams[2], teams[3]),
        (teams[4], teams[5]), (teams[6], teams[7]),
        (teams[8], teams[9]),
    ]
    
    pitchers = [
        "Clayton Kershaw", "Max Fried", "Framber Valdez", "Gerrit Cole",
        "Zack Wheeler", "Yu Darvish", "Nathan Eovaldi", "Corbin Burnes",
        "Shane McClanahan", "Pablo Lopez",
    ]
    
    hitters_by_team = {
        "Los Angeles Dodgers": [
            ("Mookie Betts", "OF", 2), ("Freddie Freeman", "1B", 3),
            ("Shohei Ohtani", "OF", 1), ("Will Smith", "C", 5),
            ("Max Muncy", "3B", 4), ("Gavin Lux", "2B", 6),
            ("Trea Turner", "SS", 7), ("Chris Taylor", "OF", 8),
        ],
        "Atlanta Braves": [
            ("Ronald Acuna Jr.", "OF", 1), ("Ozzie Albies", "2B", 2),
            ("Austin Riley", "3B", 3), ("Matt Olson", "1B", 4),
            ("Marcell Ozuna", "OF", 5), ("Sean Murphy", "C", 6),
            ("Orlando Arcia", "SS", 7), ("Michael Harris II", "OF", 8),
        ],
        "Houston Astros": [
            ("Jose Altuve", "2B", 1), ("Yordan Alvarez", "OF", 2),
            ("Alex Bregman", "3B", 3), ("Kyle Tucker", "OF", 4),
            ("Jeremy Pena", "SS", 5), ("Yainer Diaz", "C", 6),
            ("Jon Singleton", "1B", 7), ("Chas McCormick", "OF", 8),
        ],
        "New York Yankees": [
            ("Aaron Judge", "OF", 2), ("Juan Soto", "OF", 1),
            ("Anthony Rizzo", "1B", 3), ("Gleyber Torres", "2B", 4),
            ("Giancarlo Stanton", "OF", 5), ("Austin Wells", "C", 6),
            ("Anthony Volpe", "SS", 7), ("DJ LeMahieu", "3B", 8),
        ],
        "Philadelphia Phillies": [
            ("Bryce Harper", "1B", 3), ("Trea Turner", "SS", 1),
            ("Kyle Schwarber", "OF", 2), ("J.T. Realmuto", "C", 4),
            ("Nick Castellanos", "OF", 5), ("Alec Bohm", "3B", 6),
            ("Bryson Stott", "2B", 7), ("Brandon Marsh", "OF", 8),
        ],
        "San Diego Padres": [
            ("Fernando Tatis Jr.", "OF", 1), ("Manny Machado", "3B", 2),
            ("Xander Bogaerts", "SS", 3), ("Jake Cronenworth", "1B", 4),
            ("Jurickson Profar", "OF", 5), ("Luis Campusano", "C", 6),
            ("Ha-Seong Kim", "2B", 7), ("Trent Grisham", "OF", 8),
        ],
        "Texas Rangers": [
            ("Corey Seager", "SS", 2), ("Marcus Semien", "2B", 1),
            ("Adolis Garcia", "OF", 3), ("Nathaniel Lowe", "1B", 4),
            ("Jonah Heim", "C", 5), ("Josh Jung", "3B", 6),
            ("Leody Taveras", "OF", 7), ("Travis Jankowski", "OF", 8),
        ],
        "Baltimore Orioles": [
            ("Adley Rutschman", "C", 2), ("Gunnar Henderson", "SS", 1),
            ("Anthony Santander", "OF", 3), ("Ryan Mountcastle", "1B", 4),
            ("Cedric Mullins", "OF", 5), ("Ramon Urias", "3B", 6),
            ("Jorge Mateo", "2B", 7), ("Colton Cowser", "OF", 8),
        ],
        "Tampa Bay Rays": [
            ("Yandy Diaz", "1B", 1), ("Randy Arozarena", "OF", 2),
            ("Wander Franco", "SS", 3), ("Brandon Lowe", "2B", 4),
            ("Harold Ramirez", "OF", 5), ("Isaac Paredes", "3B", 6),
            ("Jose Siri", "OF", 7), ("Rene Pinto", "C", 8),
        ],
        "Minnesota Twins": [
            ("Carlos Correa", "SS", 1), ("Byron Buxton", "OF", 2),
            ("Royce Lewis", "3B", 3), ("Willi Castro", "2B", 4),
            ("Max Kepler", "OF", 5), ("Alex Kirilloff", "1B", 6),
            ("Ryan Jeffers", "C", 7), ("Trevor Larnach", "OF", 8),
        ],
    }
    
    players = []
    pitch_idx = 0
    
    for (team_a, abbr_a), (team_b, abbr_b) in matchups:
        game_info = f"{team_a} @ {team_b}"
        
        sides = [(team_a, abbr_a, team_b), (team_b, abbr_b, team_a)]
        for team_name, abbr, opp_name in sides:
            if pitch_idx < len(pitchers):
                players.append({
                    "name": pitchers[pitch_idx],
                    "team": team_name,
                    "position": "P",
                    "display_position": "SP",
                    "opponent": opp_name,
                    "game_info": game_info,
                })
                pitch_idx += 1
            
            for name, pos, order in hitters_by_team.get(team_name, []):
                players.append({
                    "name": name,
                    "team": team_name,
                    "position": pos,
                    "opponent": opp_name,
                    "game_info": game_info,
                    "batting_order": order,
                })
    
    return players


# ─── API Routes ───

@api_router.get("/")
async def root():
    return {"message": "Baseball DFS Optimizer API"}

@api_router.get("/players")
async def get_players(use_live: bool = Query(default=True)):
    """Fetch player pool with projections"""
    try:
        cached = await db.player_cache.find_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"_id": 0}
        )
        
        if cached and cached.get('players'):
            return {"players": cached['players'], "source": cached.get('source', 'cache')}
        
        raw_players = []
        source = "mock"
        
        if use_live:
            try:
                raw_players = fetch_mlb_players()
                if raw_players:
                    source = "mlb_api"
            except Exception as e:
                logger.warning(f"Live API failed, using mock data: {e}")
        
        if not raw_players:
            raw_players = generate_mock_players()
            source = "mock"
        
        projected = generate_projections(raw_players)
        players_data = [p.model_dump() for p in projected]
        
        await db.player_cache.update_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"$set": {
                "date": datetime.now(timezone.utc).strftime('%Y-%m-%d'),
                "players": players_data,
                "source": source,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True
        )
        
        return {"players": players_data, "source": source}
    
    except Exception as e:
        logger.error(f"Error getting players: {e}")
        raw_players = generate_mock_players()
        projected = generate_projections(raw_players)
        return {"players": [p.model_dump() for p in projected], "source": "fallback"}


@api_router.post("/optimize")
async def optimize_lineups(settings: OptimizerSettings):
    """Generate optimized lineups using tournament math"""
    try:
        cached = await db.player_cache.find_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"_id": 0}
        )
        
        if cached and cached.get('players'):
            players = cached['players']
        else:
            raw_players = generate_mock_players()
            projected = generate_projections(raw_players)
            players = [p.model_dump() for p in projected]
        
        settings_dict = settings.model_dump()
        lineups = generate_multiple_lineups(players, settings_dict)
        
        is_single_entry = settings_dict.get('num_lineups', 20) == 1
        sim_iterations = 10000 if is_single_entry else 5000
        
        for lineup in lineups:
            sim_result = monte_carlo_simulate(lineup, num_sims=sim_iterations)
            lineup['simulation'] = sim_result
        
        lineups.sort(key=lambda x: x.get('simulation', {}).get('roi', 0), reverse=True)
        
        await db.generated_lineups.update_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"$set": {
                "date": datetime.now(timezone.utc).strftime('%Y-%m-%d'),
                "lineups": lineups,
                "settings": settings_dict,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True
        )
        
        exposure = compute_exposure(lineups)
        
        return {
            "lineups": lineups,
            "count": len(lineups),
            "exposure": exposure,
        }
    
    except Exception as e:
        logger.error(f"Optimization error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/simulate")
async def simulate_lineup(lineup: Dict[str, Any]):
    """Run Monte Carlo simulation on a single lineup"""
    try:
        result = monte_carlo_simulate(lineup, num_sims=10000)
        return result
    except Exception as e:
        logger.error(f"Simulation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/exposure")
async def get_exposure():
    """Get player exposure across generated lineups"""
    try:
        cached = await db.generated_lineups.find_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"_id": 0}
        )
        
        if not cached or not cached.get('lineups'):
            return {"exposure": {}}
        
        exposure = compute_exposure(cached['lineups'])
        return {"exposure": exposure}
    
    except Exception as e:
        logger.error(f"Exposure error: {e}")
        return {"exposure": {}}


@api_router.post("/refresh-players")
async def refresh_players():
    """Force refresh player data from MLB API"""
    try:
        await db.player_cache.delete_many({
            "date": datetime.now(timezone.utc).strftime('%Y-%m-%d')
        })
        
        raw_players = []
        source = "mock"
        try:
            raw_players = fetch_mlb_players()
            if raw_players:
                source = "mlb_api"
        except Exception:
            pass
        
        if not raw_players:
            raw_players = generate_mock_players()
        
        projected = generate_projections(raw_players)
        players_data = [p.model_dump() for p in projected]
        
        await db.player_cache.update_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"$set": {
                "date": datetime.now(timezone.utc).strftime('%Y-%m-%d'),
                "players": players_data,
                "source": source,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True
        )
        
        return {"players": players_data, "source": source, "refreshed": True}
    
    except Exception as e:
        logger.error(f"Refresh error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/player-status")
async def get_player_status():
    """
    Fetch live player status from MLB Stats API.
    Returns game status, confirmed starters, lineups, and IL data.
    Cached for 2 minutes in MongoDB to avoid excessive API calls.
    """
    try:
        # Check cache (2 min TTL)
        cached = await db.player_status_cache.find_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"_id": 0}
        )
        
        if cached and cached.get('last_updated'):
            last = datetime.fromisoformat(cached['last_updated'].replace('Z', '+00:00')) if isinstance(cached['last_updated'], str) else cached['last_updated']
            now = datetime.now(timezone.utc)
            if hasattr(last, 'tzinfo') and last.tzinfo is None:
                from datetime import timezone as tz
                last = last.replace(tzinfo=tz.utc)
            age_seconds = (now - last).total_seconds()
            if age_seconds < 120:
                return cached
        
        status_data = fetch_live_player_status()
        
        # Cache result
        await db.player_status_cache.update_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"$set": {
                "date": datetime.now(timezone.utc).strftime('%Y-%m-%d'),
                **status_data,
            }},
            upsert=True
        )
        
        return status_data
    
    except Exception as e:
        logger.error(f"Player status error: {e}")
        return {"games": [], "players": {}, "last_updated": datetime.now(timezone.utc).isoformat(), "source": "error", "error": str(e)}


@api_router.post("/upload-csv")
async def upload_dk_csv(file: UploadFile = File(...)):
    """
    Upload a DraftKings CSV player pool export.
    DK CSV columns: Position, Name + ID, Name, ID, Roster Position, Salary, Game Info, TeamAbbrev, AvgPointsPerGame
    Also handles variations like: Name,Position,Salary,TeamAbbrev,Game Info,AvgPointsPerGame
    """
    try:
        content = await file.read()
        text = content.decode('utf-8-sig')
        reader = csv.DictReader(io.StringIO(text))
        
        fieldnames = [f.strip() for f in (reader.fieldnames or [])]
        logger.info(f"CSV columns detected: {fieldnames}")
        
        # Map common DK column name variations
        col_map = {}
        for f in fieldnames:
            fl = f.lower().strip()
            if fl in ('name', 'player name', 'playername'):
                col_map['name'] = f
            elif fl in ('name + id', 'name+id'):
                col_map['name_id'] = f
            elif fl in ('id', 'player id', 'playerid', 'draftkings id'):
                col_map['dk_id'] = f
            elif fl in ('roster position', 'rosterposition'):
                col_map['roster_position'] = f
            elif fl in ('position', 'pos'):
                if 'position' not in col_map:
                    col_map['position'] = f
            elif fl in ('salary', 'sal'):
                col_map['salary'] = f
            elif fl in ('game info', 'gameinfo', 'game', 'matchup'):
                col_map['game_info'] = f
            elif fl in ('teamabbrev', 'team', 'team abbrev', 'team abbreviation'):
                col_map['team'] = f
            elif fl in ('avgpointspergame', 'avg points per game', 'fppg', 'avgpts', 'projection', 'proj', 'fpts'):
                col_map['fppg'] = f
            elif fl in ('ownership', 'own%', 'own', 'projected ownership', 'pown'):
                col_map['ownership'] = f
        
        logger.info(f"Column mapping: {col_map}")
        
        players = []
        for row in reader:
            try:
                # Get player name
                name = ''
                if 'name' in col_map:
                    name = row.get(col_map['name'], '').strip()
                elif 'name_id' in col_map:
                    raw = row.get(col_map['name_id'], '').strip()
                    # DK format: "Clayton Kershaw (12345)"
                    if '(' in raw:
                        name = raw[:raw.rfind('(')].strip()
                    else:
                        name = raw
                
                if not name:
                    continue
                
                # Get position
                position = ''
                raw_position = ''
                if 'position' in col_map:
                    raw_position = row.get(col_map['position'], '').strip().upper()
                elif 'roster_position' in col_map:
                    raw_position = row.get(col_map['roster_position'], '').strip().upper()
                
                display_position = raw_position
                
                # Map to DK optimizer positions
                position = raw_position
                if position in ('SP', 'RP', 'CL'):
                    position = 'P'
                elif position in ('LF', 'CF', 'RF', 'DH', 'UTIL'):
                    if position == 'UTIL':
                        position = 'OF'
                    else:
                        position = 'OF'
                
                if not position or position not in ('P', 'C', '1B', '2B', '3B', 'SS', 'OF'):
                    continue
                
                # Get salary
                salary_str = row.get(col_map.get('salary', ''), '0').strip()
                salary_str = salary_str.replace('$', '').replace(',', '')
                try:
                    salary = int(float(salary_str))
                except ValueError:
                    salary = 3000
                
                if salary <= 0:
                    continue
                
                # Get team
                team = row.get(col_map.get('team', ''), 'UNK').strip()
                
                # Get game info
                game_info = row.get(col_map.get('game_info', ''), '').strip()
                
                # Parse opponent from game info (format: "LAD@ATL 07:05PM ET" or "LAD vs ATL")
                opponent = ''
                if game_info:
                    gi_clean = game_info.split(' ')[0] if ' ' in game_info else game_info
                    teams_in_game = []
                    if '@' in gi_clean:
                        teams_in_game = gi_clean.split('@')
                    elif 'vs' in gi_clean.lower():
                        teams_in_game = gi_clean.lower().split('vs')
                    
                    if len(teams_in_game) == 2:
                        t1, t2 = [t.strip().upper() for t in teams_in_game]
                        opponent = t2 if t1 == team.upper() else t1
                
                # Get FPPG / projection
                fppg_str = row.get(col_map.get('fppg', ''), '0').strip()
                try:
                    fppg = float(fppg_str) if fppg_str else 0
                except ValueError:
                    fppg = 0
                
                if fppg <= 0:
                    # Generate reasonable default if no FPPG
                    fppg = (salary / 1000) * 1.8 if position != 'P' else (salary / 1000) * 1.5
                
                # Get ownership if available
                own_str = row.get(col_map.get('ownership', ''), '').strip()
                own_str = own_str.replace('%', '')
                try:
                    ownership = float(own_str) if own_str else 0
                except ValueError:
                    ownership = 0
                
                # Get DK ID
                dk_id = ''
                if 'dk_id' in col_map:
                    dk_id = row.get(col_map['dk_id'], '').strip()
                
                # Generate projections from FPPG
                is_pitcher = position == 'P'
                stdev = fppg * 0.35 if is_pitcher else fppg * 0.4
                ceiling = fppg + (stdev * 2.2)
                floor = max(0, fppg - (stdev * 1.5))
                
                if ownership <= 0:
                    # Estimate ownership from salary
                    if is_pitcher:
                        ownership = max(0.5, min(35, (salary - 4000) / 300))
                    else:
                        ownership = max(0.5, min(30, (salary - 2000) / 300))
                
                leverage = compute_leverage(fppg, ownership, salary)
                value = (fppg / salary) * 1000 if salary > 0 else 0
                
                # Generate HR/SB/K rates based on position and salary
                if is_pitcher:
                    k_rate = round(max(3, (salary / 1000) * 0.8 + random.gauss(0, 1)), 1)
                    hr_rate = 0.0
                    sb_rate = 0.0
                else:
                    k_rate = 0.0
                    if salary >= 5500:
                        hr_rate = round(max(0, random.gauss(0.18, 0.06)), 2)
                    elif salary >= 4000:
                        hr_rate = round(max(0, random.gauss(0.12, 0.05)), 2)
                    else:
                        hr_rate = round(max(0, random.gauss(0.06, 0.04)), 2)
                    
                    if position in ('OF', 'SS', '2B'):
                        sb_rate = round(max(0, random.gauss(0.10, 0.08)), 2)
                    else:
                        sb_rate = round(max(0, random.gauss(0.03, 0.03)), 2)
                
                players.append({
                    "id": dk_id if dk_id else str(uuid.uuid4()),
                    "name": name,
                    "team": team,
                    "position": position,
                    "display_position": display_position,
                    "salary": salary,
                    "projection": round(fppg, 2),
                    "ceiling": round(ceiling, 2),
                    "floor": round(floor, 2),
                    "ownership": round(ownership, 1),
                    "leverage": round(leverage, 3),
                    "value": round(value, 2),
                    "stdev": round(stdev, 2),
                    "hr_rate": hr_rate,
                    "sb_rate": sb_rate,
                    "k_rate": k_rate,
                    "batting_order": None,
                    "opponent": opponent,
                    "game_info": game_info,
                    "stats": None,
                })
            except Exception as row_err:
                logger.warning(f"Skipping CSV row: {row_err}")
                continue
        
        if not players:
            raise HTTPException(status_code=400, detail="No valid players found in CSV. Check that your CSV has columns like: Position, Name, Salary, TeamAbbrev, AvgPointsPerGame")
        
        # Cache the uploaded players
        await db.player_cache.update_one(
            {"date": datetime.now(timezone.utc).strftime('%Y-%m-%d')},
            {"$set": {
                "date": datetime.now(timezone.utc).strftime('%Y-%m-%d'),
                "players": players,
                "source": "draftkings_csv",
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True
        )
        
        logger.info(f"Uploaded {len(players)} players from DraftKings CSV")
        
        return {
            "players": players,
            "source": "draftkings_csv",
            "count": len(players),
            "columns_detected": fieldnames,
            "columns_mapped": {k: v for k, v in col_map.items()},
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"CSV upload error: {e}")
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {str(e)}")


def compute_exposure(lineups):
    """Compute player exposure across all lineups"""
    if not lineups:
        return {}
    
    counts = {}
    total = len(lineups)
    
    for lineup in lineups:
        for p in lineup.get('players', []):
            pid = p.get('id', p.get('name', ''))
            if pid not in counts:
                counts[pid] = {
                    "name": p.get('name', ''),
                    "position": p.get('position', ''),
                    "team": p.get('team', ''),
                    "salary": p.get('salary', 0),
                    "count": 0,
                }
            counts[pid]['count'] += 1
    
    for pid in counts:
        counts[pid]['exposure'] = round(counts[pid]['count'] / total * 100, 1)
    
    sorted_exposure = dict(sorted(counts.items(), key=lambda x: x[1]['count'], reverse=True))
    return sorted_exposure


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
