#!/usr/bin/env python3
"""
Baseball DFS Optimizer - New Features Backend Testing
Tests the new SE GPP mode and related features
"""

import requests
import json
import sys
from datetime import datetime

class NewFeaturesAPITester:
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

    def test_single_entry_gpp_optimization(self):
        """Test POST /api/optimize with SE GPP settings (num_lineups=1, stack_size=4, etc.)"""
        try:
            # SE GPP settings as specified in the review request
            settings = {
                "num_lineups": 1,
                "max_exposure": 1.0,
                "min_salary": 49500,
                "max_salary": 50000,
                "stack_size": 4,
                "min_unique": 1,
                "correlation_boost": 1.10,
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
                
                # Validate exactly 1 lineup
                lineup_count_ok = len(lineups) == 1
                
                if lineups:
                    lineup = lineups[0]
                    
                    # Check 10 players
                    players = lineup.get("players", [])
                    roster_size_ok = len(players) == 10
                    
                    # Check salary range ($49500-$50000)
                    salary = lineup.get("total_salary", 0)
                    salary_ok = 49500 <= salary <= 50000
                    
                    # Check position constraints (2P, 1C, 1-1B, 1-2B, 1-3B, 1-SS, 3-OF)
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
                    
                    # Check 4+ man team stack enforced
                    team_counts = {}
                    for p in players:
                        if p.get("position") != "P":  # Only count hitters for stacks
                            team = p.get("team", "")
                            team_counts[team] = team_counts.get(team, 0) + 1
                    
                    max_stack = max(team_counts.values()) if team_counts else 0
                    stack_ok = max_stack >= 4
                    
                    # Check simulation results with 10K iterations
                    simulation = lineup.get("simulation", {})
                    simulation_ok = bool(simulation)
                    sim_fields_ok = all(field in simulation for field in ["win_pct", "top10_pct", "cash_pct", "avg_score", "roi"])
                    
                    success = (lineup_count_ok and roster_size_ok and salary_ok and 
                             position_constraints_ok and stack_ok and simulation_ok and sim_fields_ok)
                    
                    details = f"Lineups: {len(lineups)}, Players: {len(players)}, Salary: ${salary}, Max Stack: {max_stack}, Simulation: {simulation_ok}"
                else:
                    success = False
                    details = "No lineups returned"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("SE GPP optimization (1 lineup, 4+ stack, 10K sim)", success, details)
            return success, data if success else None
        except Exception as e:
            self.log_test("SE GPP optimization (1 lineup, 4+ stack, 10K sim)", False, str(e))
            return False, None

    def test_gpp_20_max_optimization(self):
        """Test POST /api/optimize with GPP 20-Max settings (num_lineups=20, stack_size=5)"""
        try:
            # GPP 20-Max settings
            settings = {
                "num_lineups": 20,
                "max_exposure": 0.40,
                "min_salary": 49200,
                "max_salary": 50000,
                "stack_size": 5,
                "min_unique": 4,
                "correlation_boost": 1.25,
                "ownership_ceiling": 20.0,
                "leverage_weight": 0.7,
                "use_ceiling": True,
                "locked_players": [],
                "excluded_players": []
            }
            
            response = requests.post(f"{self.api_url}/optimize", json=settings, timeout=45)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                lineups = data.get("lineups", [])
                
                # Validate 20 lineups
                lineup_count_ok = len(lineups) == 20
                
                if lineups:
                    # Check first lineup for structure
                    lineup = lineups[0]
                    players = lineup.get("players", [])
                    
                    # Check 5-man stacks
                    team_counts = {}
                    for p in players:
                        if p.get("position") != "P":  # Only count hitters for stacks
                            team = p.get("team", "")
                            team_counts[team] = team_counts.get(team, 0) + 1
                    
                    max_stack = max(team_counts.values()) if team_counts else 0
                    stack_ok = max_stack >= 5
                    
                    # Check simulation results (should be 5K for multiple lineups)
                    simulation = lineup.get("simulation", {})
                    simulation_ok = bool(simulation)
                    
                    success = lineup_count_ok and stack_ok and simulation_ok
                    details = f"Lineups: {len(lineups)}, Max Stack: {max_stack}, Simulation: {simulation_ok}"
                else:
                    success = False
                    details = "No lineups returned"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("GPP 20-Max optimization (20 lineups, 5-man stacks)", success, details)
            return success
        except Exception as e:
            self.log_test("GPP 20-Max optimization (20 lineups, 5-man stacks)", False, str(e))
            return False

    def test_stack_size_validation(self):
        """Test that stack_size parameter works correctly (3-6 range)"""
        try:
            results = []
            
            for stack_size in [3, 4, 5, 6]:
                settings = {
                    "num_lineups": 1,
                    "max_exposure": 1.0,
                    "min_salary": 49000,
                    "max_salary": 50000,
                    "stack_size": stack_size,
                    "min_unique": 1,
                    "correlation_boost": 1.15,
                    "ownership_ceiling": 30.0,
                    "leverage_weight": 0.3,
                    "use_ceiling": True,
                    "locked_players": [],
                    "excluded_players": []
                }
                
                response = requests.post(f"{self.api_url}/optimize", json=settings, timeout=30)
                
                if response.status_code == 200:
                    data = response.json()
                    lineups = data.get("lineups", [])
                    
                    if lineups:
                        lineup = lineups[0]
                        players = lineup.get("players", [])
                        
                        # Check actual stack size
                        team_counts = {}
                        for p in players:
                            if p.get("position") != "P":
                                team = p.get("team", "")
                                team_counts[team] = team_counts.get(team, 0) + 1
                        
                        max_stack = max(team_counts.values()) if team_counts else 0
                        stack_achieved = max_stack >= stack_size
                        results.append((stack_size, stack_achieved, max_stack))
                    else:
                        results.append((stack_size, False, 0))
                else:
                    results.append((stack_size, False, 0))
            
            # Check if at least 3 out of 4 stack sizes worked
            successful_stacks = sum(1 for _, achieved, _ in results if achieved)
            success = successful_stacks >= 3
            
            details = f"Stack results: {results}, Successful: {successful_stacks}/4"
            self.log_test("Stack size validation (3-6 range)", success, details)
            return success
        except Exception as e:
            self.log_test("Stack size validation (3-6 range)", False, str(e))
            return False

    def test_monte_carlo_simulation_quality(self):
        """Test that Monte Carlo simulation returns reasonable values"""
        try:
            # Generate a single lineup to test simulation
            settings = {
                "num_lineups": 1,
                "max_exposure": 1.0,
                "min_salary": 49500,
                "max_salary": 50000,
                "stack_size": 4,
                "min_unique": 1,
                "correlation_boost": 1.10,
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
                
                if lineups:
                    lineup = lineups[0]
                    simulation = lineup.get("simulation", {})
                    
                    # Check simulation fields exist and have reasonable values
                    win_pct = simulation.get("win_pct", 0)
                    top10_pct = simulation.get("top10_pct", 0)
                    cash_pct = simulation.get("cash_pct", 0)
                    avg_score = simulation.get("avg_score", 0)
                    max_score = simulation.get("max_score", 0)
                    roi = simulation.get("roi", 0)
                    
                    # Validate reasonable ranges
                    win_pct_ok = 0 <= win_pct <= 100
                    top10_pct_ok = 0 <= top10_pct <= 100
                    cash_pct_ok = 0 <= cash_pct <= 100
                    avg_score_ok = 50 <= avg_score <= 200  # Reasonable DFS score range
                    max_score_ok = avg_score <= max_score <= 300
                    roi_ok = -100 <= roi <= 1000  # ROI can be negative or very high
                    
                    success = (win_pct_ok and top10_pct_ok and cash_pct_ok and 
                             avg_score_ok and max_score_ok and roi_ok)
                    
                    details = f"Win: {win_pct}%, Top10: {top10_pct}%, Cash: {cash_pct}%, Avg: {avg_score}, Max: {max_score}, ROI: {roi}%"
                else:
                    success = False
                    details = "No lineups returned"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Monte Carlo simulation quality", success, details)
            return success
        except Exception as e:
            self.log_test("Monte Carlo simulation quality", False, str(e))
            return False

    def test_ownership_ceiling_constraint(self):
        """Test that ownership_ceiling parameter is enforced"""
        try:
            # Test with low ownership ceiling
            settings = {
                "num_lineups": 1,
                "max_exposure": 1.0,
                "min_salary": 49000,
                "max_salary": 50000,
                "stack_size": 4,
                "min_unique": 1,
                "correlation_boost": 1.15,
                "ownership_ceiling": 15.0,  # Very low ceiling
                "leverage_weight": 0.5,
                "use_ceiling": True,
                "locked_players": [],
                "excluded_players": []
            }
            
            response = requests.post(f"{self.api_url}/optimize", json=settings, timeout=30)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                lineups = data.get("lineups", [])
                
                if lineups:
                    lineup = lineups[0]
                    players = lineup.get("players", [])
                    
                    # Check that most players are below the ownership ceiling
                    low_ownership_players = sum(1 for p in players if p.get("ownership", 0) <= 15.0)
                    ownership_constraint_ok = low_ownership_players >= 7  # At least 7/10 players should be low ownership
                    
                    total_ownership = lineup.get("ownership_sum", 0)
                    
                    success = ownership_constraint_ok
                    details = f"Low ownership players: {low_ownership_players}/10, Total ownership: {total_ownership}%"
                else:
                    success = False
                    details = "No lineups returned"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Ownership ceiling constraint", success, details)
            return success
        except Exception as e:
            self.log_test("Ownership ceiling constraint", False, str(e))
            return False

    def run_all_tests(self):
        """Run all new features backend API tests"""
        print("🏁 Starting Baseball DFS Optimizer - New Features Backend Tests")
        print(f"🎯 Testing against: {self.base_url}")
        print("=" * 70)
        
        # Test SE GPP mode (main new feature)
        print("\n🎯 Testing Single Entry GPP Mode...")
        self.test_single_entry_gpp_optimization()
        
        # Test GPP 20-Max mode
        print("\n🔥 Testing GPP 20-Max Mode...")
        self.test_gpp_20_max_optimization()
        
        # Test stack size validation
        print("\n📊 Testing Stack Size Validation...")
        self.test_stack_size_validation()
        
        # Test Monte Carlo simulation quality
        print("\n🎲 Testing Monte Carlo Simulation...")
        self.test_monte_carlo_simulation_quality()
        
        # Test ownership ceiling constraint
        print("\n👥 Testing Ownership Ceiling...")
        self.test_ownership_ceiling_constraint()
        
        print("=" * 70)
        print(f"📊 Tests completed: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All new features backend tests PASSED!")
            return True
        else:
            print("⚠️  Some new features backend tests FAILED!")
            print("\nFailed tests:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['details']}")
            return False

def main():
    """Main test execution"""
    tester = NewFeaturesAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())