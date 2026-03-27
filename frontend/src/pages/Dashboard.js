import { useState, useEffect, useCallback, useMemo } from "react";
import { fetchPlayers, optimizeLineups, refreshPlayers } from "@/lib/api";
import Header from "@/components/Header";
import PlayerPool from "@/components/PlayerPool";
import LineupBuilder from "@/components/LineupBuilder";
import OptimizerControls from "@/components/OptimizerControls";
import GeneratedLineups from "@/components/GeneratedLineups";
import SingleEntryLineup from "@/components/SingleEntryLineup";
import ExposurePanel from "@/components/ExposurePanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";

export default function Dashboard() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const [source, setSource] = useState("");
  const [lockedPlayers, setLockedPlayers] = useState([]);
  const [excludedPlayers, setExcludedPlayers] = useState([]);
  const [generatedLineups, setGeneratedLineups] = useState([]);
  const [exposure, setExposure] = useState({});
  const [activeTab, setActiveTab] = useState("pool");
  const [settings, setSettings] = useState({
    num_lineups: 20,
    max_exposure: 0.45,
    min_salary: 49000,
    max_salary: 50000,
    stack_size: 5,
    min_unique: 3,
    correlation_boost: 1.15,
    ownership_ceiling: 25.0,
    leverage_weight: 0.5,
    use_ceiling: true,
  });

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPlayers(true);
      setPlayers(data.players || []);
      setSource(data.source || "unknown");
    } catch (err) {
      console.error("Failed to load players:", err);
      try {
        const fallback = await fetchPlayers(false);
        setPlayers(fallback.players || []);
        setSource("mock");
      } catch (e2) {
        console.error("Fallback also failed:", e2);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlayers();
  }, [loadPlayers]);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await refreshPlayers();
      setPlayers(data.players || []);
      setSource(data.source || "refreshed");
    } catch (err) {
      console.error("Refresh failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleOptimize = useCallback(async () => {
    setOptimizing(true);
    try {
      const result = await optimizeLineups({
        ...settings,
        locked_players: lockedPlayers,
        excluded_players: excludedPlayers,
      });
      setGeneratedLineups(result.lineups || []);
      setExposure(result.exposure || {});
      setActiveTab("lineups");
    } catch (err) {
      console.error("Optimization failed:", err);
    } finally {
      setOptimizing(false);
    }
  }, [settings, lockedPlayers, excludedPlayers]);

  const toggleLock = useCallback((playerId) => {
    setLockedPlayers((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
    setExcludedPlayers((prev) => prev.filter((id) => id !== playerId));
  }, []);

  const toggleExclude = useCallback((playerId) => {
    setExcludedPlayers((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
    setLockedPlayers((prev) => prev.filter((id) => id !== playerId));
  }, []);

  const lockedSalary = useMemo(() => {
    return players
      .filter((p) => lockedPlayers.includes(p.id))
      .reduce((sum, p) => sum + p.salary, 0);
  }, [players, lockedPlayers]);

  const lockedCount = lockedPlayers.length;

  const handleCSVUpload = useCallback((uploadedPlayers, uploadSource) => {
    setPlayers(uploadedPlayers);
    setSource(uploadSource);
    setLockedPlayers([]);
    setExcludedPlayers([]);
    setGeneratedLineups([]);
    setExposure({});
    setActiveTab("pool");
  }, []);

  return (
    <div className="min-h-screen bg-[#09090b]" data-testid="dashboard">
      <Header
        source={source}
        playerCount={players.length}
        onRefresh={handleRefresh}
        loading={loading}
        onCSVUpload={handleCSVUpload}
      />

      <main className="p-4 sm:p-6 max-w-[1920px] mx-auto">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-4">
          {/* Left: Main Content */}
          <div className="space-y-4">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="bg-zinc-900 border border-zinc-800 rounded-sm h-10">
                <TabsTrigger
                  value="pool"
                  data-testid="tab-pool"
                  className="rounded-sm data-[state=active]:bg-[#53d337]/10 data-[state=active]:text-[#53d337] text-zinc-400 font-body text-sm"
                >
                  Player Pool
                </TabsTrigger>
                <TabsTrigger
                  value="lineups"
                  data-testid="tab-lineups"
                  className="rounded-sm data-[state=active]:bg-[#53d337]/10 data-[state=active]:text-[#53d337] text-zinc-400 font-body text-sm"
                >
                  {generatedLineups.length === 1 ? "Best Lineup" : `Lineups (${generatedLineups.length})`}
                </TabsTrigger>
                <TabsTrigger
                  value="exposure"
                  data-testid="tab-exposure"
                  className="rounded-sm data-[state=active]:bg-[#53d337]/10 data-[state=active]:text-[#53d337] text-zinc-400 font-body text-sm"
                >
                  Exposure
                </TabsTrigger>
              </TabsList>

              <TabsContent value="pool" className="mt-4">
                {loading ? (
                  <div className="flex items-center justify-center h-64">
                    <Loader2 className="h-8 w-8 animate-spin text-[#53d337]" />
                    <span className="ml-3 text-zinc-400 font-body">Loading player pool...</span>
                  </div>
                ) : (
                  <PlayerPool
                    players={players}
                    lockedPlayers={lockedPlayers}
                    excludedPlayers={excludedPlayers}
                    onToggleLock={toggleLock}
                    onToggleExclude={toggleExclude}
                  />
                )}
              </TabsContent>

              <TabsContent value="lineups" className="mt-4">
                {generatedLineups.length === 1 ? (
                  <SingleEntryLineup lineup={generatedLineups[0]} />
                ) : (
                  <GeneratedLineups lineups={generatedLineups} />
                )}
              </TabsContent>

              <TabsContent value="exposure" className="mt-4">
                <ExposurePanel exposure={exposure} totalLineups={generatedLineups.length} />
              </TabsContent>
            </Tabs>
          </div>

          {/* Right: Controls */}
          <div className="space-y-4">
            <LineupBuilder
              lockedPlayers={players.filter((p) => lockedPlayers.includes(p.id))}
              lockedSalary={lockedSalary}
              lockedCount={lockedCount}
              onRemove={toggleLock}
            />
            <OptimizerControls
              settings={settings}
              setSettings={setSettings}
              onOptimize={handleOptimize}
              optimizing={optimizing}
              lockedCount={lockedCount}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
