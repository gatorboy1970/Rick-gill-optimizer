import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { fetchPlayers, fetchPlayerStatus, optimizeLineups, refreshPlayers } from "@/lib/api";
import Header from "@/components/Header";
import PlayerPool from "@/components/PlayerPool";
import LineupBuilder from "@/components/LineupBuilder";
import OptimizerControls from "@/components/OptimizerControls";
import GeneratedLineups from "@/components/GeneratedLineups";
import SingleEntryLineup from "@/components/SingleEntryLineup";
import ExposurePanel from "@/components/ExposurePanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, SlidersHorizontal, DollarSign } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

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
  const [sheetOpen, setSheetOpen] = useState(false);
  const [playerStatus, setPlayerStatus] = useState({});
  const [statusGames, setStatusGames] = useState([]);
  const [lastStatusUpdate, setLastStatusUpdate] = useState(null);
  const [nextRefreshIn, setNextRefreshIn] = useState(300);
  const refreshIntervalRef = useRef(null);
  const countdownRef = useRef(null);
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

  // Fetch live player status
  const loadPlayerStatus = useCallback(async () => {
    try {
      const data = await fetchPlayerStatus();
      setPlayerStatus(data.players || {});
      setStatusGames(data.games || []);
      setLastStatusUpdate(data.last_updated ? new Date(data.last_updated) : new Date());
      setNextRefreshIn(300);
    } catch (err) {
      console.error("Failed to load player status:", err);
    }
  }, []);

  // Load status on mount
  useEffect(() => {
    loadPlayerStatus();
  }, [loadPlayerStatus]);

  // Auto-refresh every 5 minutes
  useEffect(() => {
    refreshIntervalRef.current = setInterval(() => {
      loadPlayerStatus();
    }, 300000);
    return () => clearInterval(refreshIntervalRef.current);
  }, [loadPlayerStatus]);

  // Countdown timer
  useEffect(() => {
    countdownRef.current = setInterval(() => {
      setNextRefreshIn((prev) => (prev <= 1 ? 300 : prev - 1));
    }, 1000);
    return () => clearInterval(countdownRef.current);
  }, []);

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
    setSheetOpen(false);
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

      {/* Mobile Salary Bar */}
      <div className="xl:hidden border-b border-zinc-800 px-3 py-2 flex items-center justify-between bg-zinc-950/80">
        <div className="flex items-center gap-2">
          <DollarSign className="w-3.5 h-3.5 text-[#53d337]" />
          <span className="text-xs font-mono text-zinc-300">
            <span className={lockedSalary > 50000 ? "text-red-400" : "text-[#53d337]"}>
              ${lockedSalary.toLocaleString()}
            </span>
            <span className="text-zinc-600"> / $50,000</span>
          </span>
          {lockedCount > 0 && (
            <Badge variant="outline" className="text-[10px] font-mono rounded-sm border-zinc-700 text-zinc-400 h-5">
              {lockedCount}/10 locked
            </Badge>
          )}
        </div>
      </div>

      <main className="p-2 sm:p-4 lg:p-6 max-w-[1920px] mx-auto pb-28 xl:pb-6">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-4">
          {/* Left: Main Content */}
          <div className="space-y-3 sm:space-y-4">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="bg-zinc-900 border border-zinc-800 rounded-sm h-9 sm:h-10 w-full sm:w-auto">
                <TabsTrigger
                  value="pool"
                  data-testid="tab-pool"
                  className="rounded-sm data-[state=active]:bg-[#53d337]/10 data-[state=active]:text-[#53d337] text-zinc-400 font-body text-xs sm:text-sm flex-1 sm:flex-none"
                >
                  Players
                </TabsTrigger>
                <TabsTrigger
                  value="lineups"
                  data-testid="tab-lineups"
                  className="rounded-sm data-[state=active]:bg-[#53d337]/10 data-[state=active]:text-[#53d337] text-zinc-400 font-body text-xs sm:text-sm flex-1 sm:flex-none"
                >
                  {generatedLineups.length === 1 ? "Best Lineup" : `Lineups (${generatedLineups.length})`}
                </TabsTrigger>
                <TabsTrigger
                  value="exposure"
                  data-testid="tab-exposure"
                  className="rounded-sm data-[state=active]:bg-[#53d337]/10 data-[state=active]:text-[#53d337] text-zinc-400 font-body text-xs sm:text-sm flex-1 sm:flex-none"
                >
                  Exposure
                </TabsTrigger>
              </TabsList>

              <TabsContent value="pool" className="mt-3 sm:mt-4">
                {loading ? (
                  <div className="flex items-center justify-center h-48 sm:h-64">
                    <Loader2 className="h-6 w-6 sm:h-8 sm:w-8 animate-spin text-[#53d337]" />
                    <span className="ml-3 text-zinc-400 font-body text-sm">Loading player pool...</span>
                  </div>
                ) : (
                  <PlayerPool
                    players={players}
                    lockedPlayers={lockedPlayers}
                    excludedPlayers={excludedPlayers}
                    onToggleLock={toggleLock}
                    onToggleExclude={toggleExclude}
                    playerStatus={playerStatus}
                    statusGames={statusGames}
                    lastStatusUpdate={lastStatusUpdate}
                    nextRefreshIn={nextRefreshIn}
                    onRefreshStatus={loadPlayerStatus}
                  />
                )}
              </TabsContent>

              <TabsContent value="lineups" className="mt-3 sm:mt-4">
                {generatedLineups.length === 1 ? (
                  <SingleEntryLineup lineup={generatedLineups[0]} />
                ) : (
                  <GeneratedLineups lineups={generatedLineups} />
                )}
              </TabsContent>

              <TabsContent value="exposure" className="mt-3 sm:mt-4">
                <ExposurePanel exposure={exposure} totalLineups={generatedLineups.length} />
              </TabsContent>
            </Tabs>
          </div>

          {/* Right: Controls (desktop only) */}
          <div className="hidden xl:block space-y-4">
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

      {/* Mobile FAB: Open Controls Sheet */}
      <div className="xl:hidden fixed bottom-14 left-0 right-0 px-3 z-40" data-testid="mobile-fab-container">
        <div className="flex gap-2">
          <Button
            data-testid="mobile-optimize-fab"
            onClick={handleOptimize}
            disabled={optimizing}
            className="flex-1 h-12 bg-[#53d337] hover:bg-[#45bf2c] text-black font-heading font-bold text-sm uppercase tracking-wider rounded-lg shadow-lg shadow-[#53d337]/20 active:scale-[0.98] transition-all"
          >
            {optimizing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Optimizing...
              </>
            ) : (
              `Optimize ${settings.num_lineups} Lineups`
            )}
          </Button>
          <Button
            data-testid="mobile-settings-fab"
            variant="outline"
            onClick={() => setSheetOpen(true)}
            className="h-12 w-12 rounded-lg border-zinc-700 bg-zinc-900 text-zinc-300 shadow-lg flex-shrink-0"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Mobile Bottom Sheet: Controls */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          className="bg-zinc-900 border-zinc-800 text-white rounded-t-xl max-h-[85vh] p-0"
        >
          <SheetHeader className="px-4 pt-4 pb-2">
            <SheetTitle className="font-heading text-base font-bold uppercase text-white">
              Optimizer Settings
            </SheetTitle>
            <SheetDescription className="text-xs text-zinc-500">
              Configure strategy, stacking, and exposure
            </SheetDescription>
          </SheetHeader>
          <ScrollArea className="h-[calc(85vh-80px)] px-4 pb-4">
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
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  );
}
