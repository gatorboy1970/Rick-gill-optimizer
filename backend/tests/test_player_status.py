"""
Test suite for Live Player Status feature - MLB Stats API integration
Tests: GET /api/player-status endpoint, caching, status breakdown
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestPlayerStatusEndpoint:
    """Tests for GET /api/player-status endpoint"""
    
    def test_player_status_returns_200(self):
        """Verify endpoint returns 200 OK"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        print("PASS: /api/player-status returns 200")
    
    def test_player_status_response_structure(self):
        """Verify response has required fields: games, players, last_updated, source"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        data = response.json()
        
        assert "games" in data, "Missing 'games' field"
        assert "players" in data, "Missing 'players' field"
        assert "last_updated" in data, "Missing 'last_updated' field"
        assert "source" in data, "Missing 'source' field"
        print(f"PASS: Response has all required fields. Source: {data['source']}")
    
    def test_player_status_games_structure(self):
        """Verify games array has correct structure"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        data = response.json()
        games = data.get("games", [])
        
        if len(games) > 0:
            game = games[0]
            assert "game_id" in game, "Game missing 'game_id'"
            assert "status" in game, "Game missing 'status'"
            assert "home_team" in game, "Game missing 'home_team'"
            assert "away_team" in game, "Game missing 'away_team'"
            print(f"PASS: Games structure correct. Found {len(games)} games")
        else:
            print("INFO: No games found today - structure test skipped")
    
    def test_player_status_players_structure(self):
        """Verify players dict has correct structure with status info"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        data = response.json()
        players = data.get("players", {})
        
        if len(players) > 0:
            # Get first player
            key = list(players.keys())[0]
            player = players[key]
            
            assert "name" in player, "Player missing 'name'"
            assert "status" in player, "Player missing 'status'"
            assert "status_detail" in player, "Player missing 'status_detail'"
            assert "team" in player, "Player missing 'team'"
            
            # Verify status is one of expected values
            valid_statuses = ["CONFIRMED", "IN LINEUP", "PROBABLE", "IL"]
            assert player["status"] in valid_statuses, f"Invalid status: {player['status']}"
            print(f"PASS: Player structure correct. Found {len(players)} players with status")
        else:
            print("INFO: No players with status found - structure test skipped")
    
    def test_player_status_breakdown(self):
        """Verify status breakdown counts"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        data = response.json()
        players = data.get("players", {})
        
        # Count statuses
        status_counts = {}
        for player in players.values():
            status = player.get("status", "UNKNOWN")
            status_counts[status] = status_counts.get(status, 0) + 1
        
        print(f"PASS: Status breakdown: {status_counts}")
        
        # Verify we have some players with status
        total = sum(status_counts.values())
        assert total > 0 or data.get("source") == "no_games", "Expected some players with status"
    
    def test_player_status_batting_order(self):
        """Verify IN LINEUP players have batting_order"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        data = response.json()
        players = data.get("players", {})
        
        in_lineup_players = [p for p in players.values() if p.get("status") == "IN LINEUP"]
        
        if len(in_lineup_players) > 0:
            for player in in_lineup_players[:5]:  # Check first 5
                assert player.get("batting_order") is not None, f"IN LINEUP player {player['name']} missing batting_order"
                assert isinstance(player["batting_order"], int), f"batting_order should be int"
                assert 1 <= player["batting_order"] <= 9, f"batting_order should be 1-9"
            print(f"PASS: {len(in_lineup_players)} IN LINEUP players have valid batting_order")
        else:
            print("INFO: No IN LINEUP players found - batting order test skipped")
    
    def test_player_status_confirmed_starters(self):
        """Verify CONFIRMED players are starting pitchers"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        data = response.json()
        players = data.get("players", {})
        
        confirmed_players = [p for p in players.values() if p.get("status") == "CONFIRMED"]
        
        if len(confirmed_players) > 0:
            for player in confirmed_players[:5]:
                assert player.get("is_starter") == True, f"CONFIRMED player {player['name']} should be starter"
            print(f"PASS: {len(confirmed_players)} CONFIRMED players are starters")
        else:
            print("INFO: No CONFIRMED players found - starter test skipped")
    
    def test_player_status_il_players(self):
        """Verify IL players have injury info"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        data = response.json()
        players = data.get("players", {})
        
        il_players = [p for p in players.values() if p.get("status") == "IL"]
        
        if len(il_players) > 0:
            for player in il_players[:5]:
                assert player.get("injury") is not None, f"IL player {player['name']} missing injury info"
            print(f"PASS: {len(il_players)} IL players have injury info")
        else:
            print("INFO: No IL players found - injury test skipped")


class TestPlayerStatusCaching:
    """Tests for 2-minute cache TTL"""
    
    def test_cache_returns_same_data_within_ttl(self):
        """Verify cache returns same data within 2 minutes"""
        response1 = requests.get(f"{BASE_URL}/api/player-status")
        data1 = response1.json()
        
        time.sleep(1)  # Wait 1 second
        
        response2 = requests.get(f"{BASE_URL}/api/player-status")
        data2 = response2.json()
        
        # last_updated should be the same if cached
        assert data1.get("last_updated") == data2.get("last_updated"), "Cache should return same last_updated within TTL"
        print("PASS: Cache returns same data within TTL")
    
    def test_game_count_field(self):
        """Verify game_count field is present"""
        response = requests.get(f"{BASE_URL}/api/player-status")
        data = response.json()
        
        # game_count should match games array length
        games = data.get("games", [])
        game_count = data.get("game_count", 0)
        
        assert game_count == len(games), f"game_count ({game_count}) should match games length ({len(games)})"
        print(f"PASS: game_count ({game_count}) matches games array length")


class TestPlayerStatusIntegration:
    """Integration tests with player pool"""
    
    def test_player_status_matches_player_pool(self):
        """Verify player status can be matched to player pool by name"""
        # Get player status
        status_response = requests.get(f"{BASE_URL}/api/player-status")
        status_data = status_response.json()
        player_status = status_data.get("players", {})
        
        # Get player pool
        players_response = requests.get(f"{BASE_URL}/api/players")
        players_data = players_response.json()
        players = players_data.get("players", [])
        
        # Try to match some players
        matched = 0
        for player in players[:20]:  # Check first 20 players
            name_key = player["name"].strip().lower()
            if name_key in player_status:
                matched += 1
                status = player_status[name_key]
                print(f"  Matched: {player['name']} -> {status['status']}")
        
        print(f"PASS: Matched {matched} players from pool to status data")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
