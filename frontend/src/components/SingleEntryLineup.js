import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip";
import { CircleDot, Trophy, TrendingUp, Target, Shield, Copy, Download, Users, Crosshair, BarChart3 } from "lucide-react";

export default function SingleEntryLineup({ lineup }) {
  if (!lineup) return null;

  const sim = lineup.simulation || {};
  const players = lineup.players || [];
  const pitchers = players.filter((p) => p.position === "P");
  const hitters = players.filter((p) => p.position !== "P");

  // Group hitters by team for stack display
  const teamGroups = {};
  hitters.forEach((p) => {
    if (!teamGroups[p.team]) teamGroups[p.team] = [];
    teamGroups[p.team].push(p);
  });
  const sortedTeams = Object.entries(teamGroups).sort((a, b) => b[1].length - a[1].length);
  const primaryStack = sortedTeams[0] || ["", []];
  const secondaryStack = sortedTeams.length > 1 && sortedTeams[1][1].length >= 2 ? sortedTeams[1] : null;

  // Ownership bucketing
  const chalkPlayers = players.filter((p) => p.ownership > 20);
  const midPlayers = players.filter((p) => p.ownership >= 10 && p.ownership <= 20);
  const contrarianPlayers = players.filter((p) => p.ownership < 10);

  const copyToClipboard = () => {
    const text = players.map((p) => `${p.position}: ${p.name} ($${p.salary.toLocaleString()})`).join("\n");
    navigator.clipboard.writeText(text);
  };

  const exportCSV = () => {
    const headers = "P,P,C,1B,2B,3B,SS,OF,OF,OF\n";
    const row = players.map((p) => p.name).join(",");
    const blob = new Blob([headers + row], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "single_entry_lineup.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-2 sm:space-y-3 animate-fade-in" data-testid="single-entry-lineup">
        {/* Header */}
        <div className="dfs-card p-3 sm:p-4 dfs-glow">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-sm bg-amber-500/10 border border-amber-500/30 flex items-center justify-center flex-shrink-0">
                <CircleDot className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500" />
              </div>
              <div className="min-w-0">
                <h3 className="font-heading text-sm sm:text-base font-black uppercase text-white tracking-tight">
                  Your Best Lineup
                </h3>
                <p className="text-[9px] sm:text-[10px] font-mono text-zinc-500 truncate">
                  SE GPP &middot; Ceiling + leverage optimized
                </p>
              </div>
            </div>
            <div className="flex gap-1 sm:gap-1.5 flex-shrink-0">
              <Button
                data-testid="se-copy-btn"
                variant="outline"
                size="sm"
                onClick={copyToClipboard}
                className="rounded-sm border-zinc-700 text-zinc-300 hover:bg-zinc-800 text-xs h-7 px-2"
              >
                <Copy className="w-3 h-3" />
                <span className="hidden sm:inline ml-1">Copy</span>
              </Button>
              <Button
                data-testid="se-export-btn"
                variant="outline"
                size="sm"
                onClick={exportCSV}
                className="rounded-sm border-zinc-700 text-zinc-300 hover:bg-zinc-800 text-xs h-7 px-2"
              >
                <Download className="w-3 h-3" />
                <span className="hidden sm:inline ml-1">CSV</span>
              </Button>
            </div>
          </div>

          {/* Key Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
            <StatBox label="Projection" value={lineup.projected_points} suffix="pts" />
            <StatBox label="Ceiling" value={lineup.ceiling_points} suffix="pts" color="green" />
            <StatBox label="Salary" value={`$${lineup.total_salary.toLocaleString()}`} />
            <StatBox label="Total Own" value={`${lineup.ownership_sum}%`} color={lineup.ownership_sum < 100 ? "green" : "amber"} />
          </div>
        </div>

        {/* Simulation Results */}
        <div className="dfs-card p-2 sm:p-3">
          <h4 className="text-[10px] font-mono uppercase tracking-[0.1em] text-zinc-500 mb-2 flex items-center gap-1">
            <BarChart3 className="w-3 h-3" />
            Monte Carlo (10K runs)
          </h4>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2">
            <SimBox label="Win%" value={`${sim.win_pct || 0}%`} highlight={sim.win_pct > 0} />
            <SimBox label="Top 10%" value={`${sim.top10_pct || 0}%`} highlight={sim.top10_pct > 5} />
            <SimBox label="Cash%" value={`${sim.cash_pct || 0}%`} highlight={sim.cash_pct > 50} />
            <SimBox label="Avg Score" value={sim.avg_score || 0} />
            <SimBox label="Max Score" value={sim.max_score || 0} highlight />
          </div>
        </div>

        {/* Stack Analysis */}
        <div className="dfs-card p-3">
          <h4 className="text-[10px] font-mono uppercase tracking-[0.1em] text-zinc-500 mb-2 flex items-center gap-1">
            <Crosshair className="w-3 h-3" />
            Stack Breakdown
          </h4>
          <div className="space-y-2">
            {/* Primary Stack */}
            <div className="p-2 bg-[#53d337]/5 border border-[#53d337]/15 rounded-sm">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-body font-semibold text-[#53d337]">
                  Primary: {primaryStack[0]} x{primaryStack[1].length}
                </span>
                <Badge variant="outline" className="text-[9px] font-mono border-[#53d337]/30 text-[#53d337] rounded-sm">
                  {primaryStack[1].length >= 5 ? "5-MAN" : primaryStack[1].length >= 4 ? "4-MAN" : `${primaryStack[1].length}-MAN`}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1">
                {primaryStack[1].map((p) => (
                  <span key={p.id} className="text-[10px] font-mono text-zinc-300 bg-zinc-800 px-1.5 py-0.5 rounded-sm">
                    {p.name.split(' ').pop()} ({p.position})
                  </span>
                ))}
              </div>
            </div>

            {/* Secondary Stack */}
            {secondaryStack && (
              <div className="p-2 bg-sky-500/5 border border-sky-500/15 rounded-sm">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-body font-semibold text-sky-400">
                    Secondary: {secondaryStack[0]} x{secondaryStack[1].length}
                  </span>
                  <Badge variant="outline" className="text-[9px] font-mono border-sky-500/30 text-sky-400 rounded-sm">
                    {secondaryStack[1].length}-MAN
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1">
                  {secondaryStack[1].map((p) => (
                    <span key={p.id} className="text-[10px] font-mono text-zinc-300 bg-zinc-800 px-1.5 py-0.5 rounded-sm">
                      {p.name.split(' ').pop()} ({p.position})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* One-offs */}
            {sortedTeams.filter(([, players]) => players.length === 1).length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                <span className="text-[10px] font-mono text-zinc-600 mr-1">One-offs:</span>
                {sortedTeams
                  .filter(([, players]) => players.length === 1)
                  .map(([team, players]) => (
                    <span key={team} className="text-[10px] font-mono text-zinc-400 bg-zinc-900 px-1.5 py-0.5 rounded-sm">
                      {players[0].name.split(' ').pop()} ({team})
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Ownership Profile */}
        <div className="dfs-card p-2 sm:p-3">
          <h4 className="text-[10px] font-mono uppercase tracking-[0.1em] text-zinc-500 mb-2 flex items-center gap-1">
            <Users className="w-3 h-3" />
            Ownership Profile
          </h4>
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            <OwnBucket label="Chalk (>20%)" count={chalkPlayers.length} players={chalkPlayers} color="amber" />
            <OwnBucket label="Mid (10-20%)" count={midPlayers.length} players={midPlayers} color="zinc" />
            <OwnBucket label="Contrarian (<10%)" count={contrarianPlayers.length} players={contrarianPlayers} color="green" />
          </div>
        </div>

        {/* Full Lineup Table */}
        <div className="dfs-card overflow-hidden">
          <div className="p-2 border-b border-zinc-800">
            <h4 className="text-[10px] font-mono uppercase tracking-[0.1em] text-zinc-500">Full Lineup</h4>
          </div>

          {/* Pitchers */}
          {pitchers.length > 0 && (
            <div className="border-b border-zinc-800/50">
              <div className="px-2 sm:px-3 py-1 bg-amber-500/5">
                <span className="text-[10px] font-mono text-amber-400 uppercase">Pitchers</span>
              </div>
              <div className="overflow-x-auto">
                <Table className="min-w-[480px]">
                  <TableBody>
                    {pitchers.map((p) => (
                      <PlayerRow key={p.id} player={p} />
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Hitters by stack */}
          {sortedTeams.map(([team, teamPlayers]) => (
            <div key={team} className="border-b border-zinc-800/50 last:border-b-0">
              <div className={`px-2 sm:px-3 py-1 ${teamPlayers.length >= 3 ? "bg-[#53d337]/5" : "bg-zinc-900/50"}`}>
                <span className={`text-[10px] font-mono uppercase ${teamPlayers.length >= 3 ? "text-[#53d337]" : "text-zinc-500"}`}>
                  {team} {teamPlayers.length >= 2 ? `(${teamPlayers.length}-man stack)` : "(one-off)"}
                </span>
              </div>
              <div className="overflow-x-auto">
                <Table className="min-w-[480px]">
                  <TableBody>
                    {teamPlayers.map((p) => (
                      <PlayerRow key={p.id} player={p} />
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ))}
        </div>

        {/* Pro Tip */}
        <div className="p-2.5 bg-zinc-950 border border-zinc-800 rounded-sm">
          <p className="text-[10px] font-mono text-zinc-500 leading-relaxed">
            <span className="text-amber-400">SE GPP TIP:</span> This lineup balances chalk with 1-2 contrarian pivots for max leverage.
            In single-entry, you need the floor of chalk + the differentiation of contrarian.
            Stack correlation drives ceiling. One-offs should be high-HR, boom/bust profiles.
          </p>
        </div>
      </div>
    </TooltipProvider>
  );
}

function StatBox({ label, value, suffix, color }) {
  const colorClass = color === "green" ? "text-[#53d337]" : color === "amber" ? "text-amber-400" : "text-white";
  return (
    <div className="p-2 bg-zinc-950 border border-zinc-800 rounded-sm text-center">
      <div className="text-[9px] font-mono uppercase text-zinc-600">{label}</div>
      <div className={`text-sm font-mono font-bold ${colorClass}`}>
        {value}{suffix && <span className="text-[10px] font-normal text-zinc-500 ml-0.5">{suffix}</span>}
      </div>
    </div>
  );
}

function SimBox({ label, value, highlight }) {
  return (
    <div className="text-center">
      <div className="text-[9px] font-mono uppercase text-zinc-600">{label}</div>
      <div className={`text-xs font-mono font-semibold ${highlight ? "text-[#53d337]" : "text-zinc-300"}`}>
        {value}
      </div>
    </div>
  );
}

function OwnBucket({ label, count, players, color }) {
  const borderColor = color === "amber" ? "border-amber-500/20" : color === "green" ? "border-[#53d337]/20" : "border-zinc-700";
  const textColor = color === "amber" ? "text-amber-400" : color === "green" ? "text-[#53d337]" : "text-zinc-400";

  return (
    <div className={`p-2 bg-zinc-950 border ${borderColor} rounded-sm`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[9px] font-mono uppercase text-zinc-500">{label}</span>
        <span className={`text-xs font-mono font-bold ${textColor}`}>{count}</span>
      </div>
      <div className="space-y-0.5">
        {players.map((p) => (
          <div key={p.id} className="text-[9px] font-mono text-zinc-400 truncate">
            {p.name.split(' ').pop()} {p.ownership}%
          </div>
        ))}
      </div>
    </div>
  );
}

function PlayerRow({ player }) {
  const p = player;
  return (
    <TableRow className="border-b border-zinc-800/30 hover:bg-zinc-800/30">
      <TableCell className="py-1.5 w-10">
        <Badge
          variant="outline"
          className={`text-[10px] font-mono rounded-sm ${
            p.position === "P"
              ? "text-amber-400 border-amber-400/30"
              : "text-sky-400 border-sky-400/30"
          }`}
        >
          {p.position}
        </Badge>
      </TableCell>
      <TableCell className="py-1.5">
        <span className="text-sm font-body font-semibold text-white">{p.name}</span>
        <span className="text-[10px] font-mono text-zinc-500 ml-2">{p.team}</span>
      </TableCell>
      <TableCell className="text-right py-1.5 text-xs font-mono text-zinc-400">
        ${p.salary.toLocaleString()}
      </TableCell>
      <TableCell className="text-right py-1.5 text-xs font-mono text-white font-semibold">
        {p.projection}
      </TableCell>
      <TableCell className="text-right py-1.5 text-xs font-mono text-[#53d337]">
        {p.ceiling}
      </TableCell>
      <TableCell className="text-right py-1.5">
        <span className={`text-xs font-mono ${p.ownership > 20 ? "text-amber-400" : p.ownership < 10 ? "text-[#53d337]" : "text-zinc-400"}`}>
          {p.ownership}%
        </span>
      </TableCell>
      <TableCell className="text-right py-1.5">
        <span className={`text-xs font-mono ${p.leverage > 1.5 ? "text-[#53d337]" : "text-zinc-400"}`}>
          {p.leverage.toFixed(2)}
        </span>
      </TableCell>
    </TableRow>
  );
}
