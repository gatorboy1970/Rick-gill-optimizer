#!/usr/bin/env python3
"""
Baseball DFS Optimizer Backend API Testing
Tests all endpoints with comprehensive validation
"""

import requests
import json
import sys
from datetime import datetime

class DFSAPITester:
    def __init__(self, base_url="https://winning-dfs-tool.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def test_welcome_endpoint(self):
        """Test GET /api/ returns welcome message"""
        try:
            response = requests.get(f"{self.api_url}/", timeout=10)
            success = response.status_code == 200
            if success:
                data = response.json()
                success = "message" in data and "Baseball DFS Optimizer" in data["message"]
                details = f"Status: {response.status_code}, Message: {data.get('message', 'N/A')}"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("GET /api/ welcome message", success, details)
            return success
        except Exception as e:
            self.log_test("GET /api/ welcome message", False, str(e))
            return False

    def test_get_players(self):
        """Test GET /api/players returns player pool with 90 mock players"""
        try:
            response = requests.get(f"{self.api_url}/players", timeout=15)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                players = data.get("players", [])
                source = data.get("source", "unknown")
                
                # Validate player count (should be around 90)
                player_count_ok = 80 <= len(players) <= 100  # Allow some variance
                
                # Validate player structure
                if players:
                    sample_player = players[0]
                    required_fields = ["id", "name", "team", "position", "salary", "projection", 
                                     "ceiling", "floor", "ownership", "leverage", "value"]
                    fields_ok = all(field in sample_player for field in required_fields)
                    
                    # Check salary range (DraftKings style)
                    salary_ok = 2000 <= sample_player.get("salary", 0) <= 15000
                    
                    # Check position validity
                    valid_positions = ["P", "C", "1B", "2B", "3B", "SS", "OF"]
                    position_ok = sample_player.get("position") in valid_positions
                    
                    success = player_count_ok and fields_ok and salary_ok and position_ok
                    details = f"Players: {len(players)}, Source: {source}, Fields: {fields_ok}, Salary: {salary_ok}, Position: {position_ok}"
                else:
                    success = False
                    details = "No players returned"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("GET /api/players returns 90 mock players with projections", success, details)
            return success, data if success else None
        except Exception as e:
            self.log_test("GET /api/players returns 90 mock players with projections", False, str(e))
            return False, None

    def test_optimize_lineups(self):
        """Test POST /api/optimize generates multiple lineups"""
        try:
            # Test with 5 lineups as specified
            settings = {
                "num_lineups": 5,
                "max_exposure": 0.6,
                "min_salary": 49000,
                "max_salary": 50000,
                "stack_size": 4,
                "min_unique": 3,
                "correlation_boost": 1.15,
                "ownership_ceiling": 30.0,
                "leverage_weight": 0.3,
                "use_ceiling": True,
                "locked_players": [],
                "excluded_players": []
            }
            
            response = requests.post(f"{self.api_url}/optimize", json=settings, timeout=30)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                lineups = data.get("lineups", [])
                exposure = data.get("exposure", {})
                
                # Validate lineup count
                lineup_count_ok = len(lineups) == 5
                
                # Validate lineup structure
                if lineups:
                    sample_lineup = lineups[0]
                    required_fields = ["id", "players", "total_salary", "projected_points", 
                                     "ceiling_points", "ownership_sum", "leverage_score", "stack_info"]
                    fields_ok = all(field in sample_lineup for field in required_fields)
                    
                    # Check salary cap constraint ($50K)
                    salary_ok = 49000 <= sample_lineup.get("total_salary", 0) <= 50000
                    
                    # Check roster size (10 players)
                    roster_size_ok = len(sample_lineup.get("players", [])) == 10
                    
                    # Check position constraints (2P, 1C, 1-1B, 1-2B, 1-3B, 1-SS, 3-OF)
                    players = sample_lineup.get("players", [])
                    positions = [p.get("position") for p in players]
                    position_counts = {pos: positions.count(pos) for pos in set(positions)}
                    
                    position_constraints_ok = (
                        position_counts.get("P", 0) == 2 and
                        position_counts.get("C", 0) == 1 and
                        position_counts.get("1B", 0) == 1 and
                        position_counts.get("2B", 0) == 1 and
                        position_counts.get("3B", 0) == 1 and
                        position_counts.get("SS", 0) == 1 and
                        position_counts.get("OF", 0) == 3
                    )
                    
                    # Check Monte Carlo simulation results
                    simulation_ok = "simulation" in sample_lineup
                    if simulation_ok:
                        sim = sample_lineup["simulation"]
                        sim_fields_ok = all(field in sim for field in ["win_pct", "roi", "avg_score"])
                    else:
                        sim_fields_ok = False
                    
                    success = (lineup_count_ok and fields_ok and salary_ok and 
                             roster_size_ok and position_constraints_ok and simulation_ok and sim_fields_ok)
                    
                    details = f"Lineups: {len(lineups)}, Fields: {fields_ok}, Salary: {salary_ok}, Roster: {roster_size_ok}, Positions: {position_constraints_ok}, Simulation: {simulation_ok}"
                else:
                    success = False
                    details = "No lineups returned"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("POST /api/optimize generates 5 lineups with constraints", success, details)
            return success
        except Exception as e:
            self.log_test("POST /api/optimize generates 5 lineups with constraints", False, str(e))
            return False

    def test_refresh_players(self):
        """Test POST /api/refresh-players refreshes the player cache"""
        try:
            response = requests.post(f"{self.api_url}/refresh-players", timeout=15)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                players = data.get("players", [])
                source = data.get("source", "unknown")
                refreshed = data.get("refreshed", False)
                
                # Validate response structure
                success = len(players) > 0 and refreshed
                details = f"Players: {len(players)}, Source: {source}, Refreshed: {refreshed}"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("POST /api/refresh-players refreshes cache", success, details)
            return success
        except Exception as e:
            self.log_test("POST /api/refresh-players refreshes cache", False, str(e))
            return False

    def test_exposure_endpoint(self):
        """Test GET /api/exposure returns exposure data"""
        try:
            response = requests.get(f"{self.api_url}/exposure", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                exposure = data.get("exposure", {})
                # Exposure might be empty if no lineups generated yet
                success = isinstance(exposure, dict)
                details = f"Exposure entries: {len(exposure)}"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("GET /api/exposure returns exposure data", success, details)
            return success
        except Exception as e:
            self.log_test("GET /api/exposure returns exposure data", False, str(e))
            return False

    def test_csv_upload_valid(self):
        """Test POST /api/upload-csv with valid DraftKings CSV"""
        try:
            # Use the test CSV file
            csv_content = """Position,Name + ID,Name,ID,Roster Position,Salary,Game Info,TeamAbbrev,AvgPointsPerGame
SP,Gerrit Cole (10001),Gerrit Cole,10001,SP,10800,NYY@BOS 07:10PM ET,NYY,18.5
C,Will Smith (10003),Will Smith,10003,C,4500,LAD@SF 10:15PM ET,LAD,7.8
1B,Freddie Freeman (10004),Freddie Freeman,10004,1B,5800,LAD@SF 10:15PM ET,LAD,10.3
2B,Jose Altuve (10005),Jose Altuve,10005,2B,5200,HOU@TEX 08:05PM ET,HOU,9.1
3B,Manny Machado (10006),Manny Machado,10006,3B,4800,SD@ARI 09:40PM ET,SD,8.4
SS,Trea Turner (10007),Trea Turner,10007,SS,5400,PHI@ATL 07:20PM ET,PHI,9.6
OF,Aaron Judge (10008),Aaron Judge,10008,OF,6200,NYY@BOS 07:10PM ET,NYY,11.5
OF,Mookie Betts (10009),Mookie Betts,10009,OF,5900,LAD@SF 10:15PM ET,LAD,10.8
OF,Kyle Tucker (10010),Kyle Tucker,10010,OF,5100,HOU@TEX 08:05PM ET,HOU,9.3"""

            files = {'file': ('test_dk.csv', csv_content, 'text/csv')}
            response = requests.post(f"{self.api_url}/upload-csv", files=files, timeout=15)
            
            success = response.status_code == 200
            details = f"Status: {response.status_code}"
            
            if success:
                data = response.json()
                players = data.get('players', [])
                source = data.get('source', 'unknown')
                count = data.get('count', 0)
                columns_detected = data.get('columns_detected', [])
                columns_mapped = data.get('columns_mapped', {})
                
                details += f", Players: {count}, Source: {source}"
                details += f", Columns: {len(columns_detected)}"
                
                # Validate CSV parsing
                if count != 9:
                    success = False
                    details += f", Expected 9 players, got {count}"
                
                if source != "draftkings_csv":
                    success = False
                    details += f", Expected source 'draftkings_csv', got '{source}'"
                
                # Check position mapping (SP should become P)
                sp_players = [p for p in players if p.get('name') == 'Gerrit Cole']
                if sp_players and sp_players[0].get('position') != 'P':
                    success = False
                    details += f", SP not mapped to P for Gerrit Cole"
                
                # Check projection generation
                if players:
                    player = players[0]
                    required_fields = ['ceiling', 'floor', 'stdev', 'leverage', 'value']
                    missing = [f for f in required_fields if f not in player]
                    if missing:
                        success = False
                        details += f", Missing generated fields: {missing}"
            else:
                try:
                    error_data = response.json()
                    details += f", Error: {error_data.get('detail', 'Unknown error')}"
                except:
                    details += f", Response: {response.text[:100]}"
            
            self.log_test("POST /api/upload-csv (valid)", success, details)
            return success, response.json() if success else {}
        except Exception as e:
            self.log_test("POST /api/upload-csv (valid)", False, str(e))
            return False, {}

    def test_csv_upload_invalid(self):
        """Test POST /api/upload-csv with invalid CSV"""
        try:
            # Invalid CSV content
            csv_content = "invalid,csv,content\nno,valid,data"
            
            files = {'file': ('invalid.csv', csv_content, 'text/csv')}
            response = requests.post(f"{self.api_url}/upload-csv", files=files, timeout=15)
            
            # Should return 400 error for invalid CSV
            success = response.status_code == 400
            details = f"Status: {response.status_code}"
            
            if response.status_code == 400:
                try:
                    error_data = response.json()
                    details += f", Error: {error_data.get('detail', 'Unknown error')}"
                except:
                    details += ", Got expected 400 error"
            else:
                details += ", Expected 400 error for invalid CSV"
            
            self.log_test("POST /api/upload-csv (invalid)", success, details)
            return success
        except Exception as e:
            self.log_test("POST /api/upload-csv (invalid)", False, str(e))
            return False

    def test_csv_upload_empty(self):
        """Test POST /api/upload-csv with empty CSV"""
        try:
            csv_content = ""
            
            files = {'file': ('empty.csv', csv_content, 'text/csv')}
            response = requests.post(f"{self.api_url}/upload-csv", files=files, timeout=15)
            
            # Should return 400 error for empty CSV
            success = response.status_code == 400
            details = f"Status: {response.status_code}"
            
            self.log_test("POST /api/upload-csv (empty)", success, details)
            return success
        except Exception as e:
            self.log_test("POST /api/upload-csv (empty)", False, str(e))
            return False

    def test_players_after_csv_upload(self):
        """Test that GET /api/players returns CSV players after upload"""
        try:
            # First upload CSV
            csv_success, csv_data = self.test_csv_upload_valid()
            if not csv_success:
                self.log_test("GET /api/players after CSV", False, "CSV upload failed")
                return False
            
            # Then get players
            response = requests.get(f"{self.api_url}/players", timeout=15)
            success = response.status_code == 200
            details = f"Status: {response.status_code}"
            
            if success:
                data = response.json()
                players = data.get('players', [])
                source = data.get('source', 'unknown')
                
                details += f", Players: {len(players)}, Source: {source}"
                
                # Should return CSV players with source 'draftkings_csv'
                if source != "draftkings_csv":
                    success = False
                    details += f", Expected source 'draftkings_csv', got '{source}'"
                
                # Should have the uploaded players
                csv_player_names = {p['name'] for p in csv_data.get('players', [])}
                api_player_names = {p['name'] for p in players}
                
                if not csv_player_names.issubset(api_player_names):
                    success = False
                    missing = csv_player_names - api_player_names
                    details += f", Missing CSV players: {missing}"
            
            self.log_test("GET /api/players after CSV", success, details)
            return success
        except Exception as e:
            self.log_test("GET /api/players after CSV", False, str(e))
            return False

    def test_optimize_with_csv_players(self):
        """Test POST /api/optimize works with CSV-uploaded players"""
        try:
            # First ensure CSV is uploaded
            csv_success, _ = self.test_csv_upload_valid()
            if not csv_success:
                self.log_test("POST /api/optimize with CSV", False, "CSV upload failed")
                return False
            
            # Test optimization
            settings = {
                "num_lineups": 5,
                "max_exposure": 0.6,
                "min_salary": 45000,
                "max_salary": 50000,
                "stack_size": 3,
                "min_unique": 2,
                "correlation_boost": 1.15,
                "ownership_ceiling": 30.0,
                "leverage_weight": 0.3,
                "use_ceiling": True,
                "locked_players": [],
                "excluded_players": []
            }
            
            response = requests.post(f"{self.api_url}/optimize", json=settings, timeout=30)
            success = response.status_code == 200
            details = f"Status: {response.status_code}"
            
            if success:
                data = response.json()
                lineups = data.get('lineups', [])
                count = data.get('count', 0)
                
                details += f", Lineups: {count}"
                
                # Validate lineup structure
                if lineups:
                    lineup = lineups[0]
                    required_fields = ['id', 'players', 'total_salary', 'projected_points']
                    missing = [f for f in required_fields if f not in lineup]
                    if missing:
                        success = False
                        details += f", Missing lineup fields: {missing}"
                    
                    # Check lineup has 10 players
                    players_in_lineup = lineup.get('players', [])
                    if len(players_in_lineup) != 10:
                        success = False
                        details += f", Expected 10 players, got {len(players_in_lineup)}"
            else:
                try:
                    error_data = response.json()
                    details += f", Error: {error_data.get('detail', 'Unknown error')}"
                except:
                    details += f", Response: {response.text[:100]}"
            
            self.log_test("POST /api/optimize with CSV", success, details)
            return success
        except Exception as e:
            self.log_test("POST /api/optimize with CSV", False, str(e))
            return False

    def run_all_tests(self):
        """Run all backend API tests"""
        print("🏁 Starting Baseball DFS Optimizer Backend API Tests")
        print(f"🎯 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Test basic connectivity
        self.test_welcome_endpoint()
        
        # Test player data
        players_success, players_data = self.test_get_players()
        
        # Test CSV Upload Feature (NEW)
        print("\n🔄 Testing CSV Upload Feature...")
        self.test_csv_upload_valid()
        self.test_csv_upload_invalid()
        self.test_csv_upload_empty()
        self.test_players_after_csv_upload()
        self.test_optimize_with_csv_players()
        
        # Test optimization (core functionality)
        self.test_optimize_lineups()
        
        # Test refresh functionality
        self.test_refresh_players()
        
        # Test exposure endpoint
        self.test_exposure_endpoint()
        
        print("=" * 60)
        print(f"📊 Tests completed: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All backend tests PASSED!")
            return True
        else:
            print("⚠️  Some backend tests FAILED!")
            print("\nFailed tests:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['details']}")
            return False

def main():
    """Main test execution"""
    tester = DFSAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())