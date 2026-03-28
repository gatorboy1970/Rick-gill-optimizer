import { useState } from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, Trophy, TrendingUp, Download, Copy } from "lucide-react";

export default function GeneratedLineups({ lineups }) {
  const [expandedSet, setExpandedSet] = useState(() => new Set(lineups.map((_, i) => i)));

  if (!lineups.length) {
    return (
      <div className="dfs-card p-8 text-center" data-testid="no-lineups">
        <Trophy className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
        <p className="text-zinc-400 font-body text-sm">No lineups generated yet.</p>
        <p className="text-zinc-600 font-body text-xs mt-1">
          Configure settings and hit Optimize to build tournament-winning lineups.
        </p>
      </div>
    );
  }

  const exportCSV = () => {
    const headers = "P,P,C,1B,2B,3B,SS,OF,OF,OF\n";
    const rows = lineups.map((l) =>
      l.players.map((p) => p.name).join(",")
    ).join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dfs_lineups.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-2" data-testid="generated-lineups">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-mono border-[#53d337]/30 text-[#53d337] rounded-sm">
            {lineups.length} lineups
          </Badge>
        </div>
        <Button
          data-testid="export-csv-btn"
          variant="outline"
          size="sm"
          onClick={exportCSV}
          className="rounded-sm border-zinc-700 text-zinc-300 hover:bg-zinc-800 text-xs"
        >
          <Download className="w-3 h-3 mr-1" />
          Export CSV
        </Button>
      </div>

      <ScrollArea className="h-[calc(100vh-260px)] sm:h-[calc(100vh-320px)] min-h-[300px] sm:min-h-[400px]">
        <div className="space-y-1.5">
          {lineups.map((lineup, idx) => {
            const sim = lineup.simulation || {};
            return (
              <Collapsible
                key={lineup.id || idx}
                open={expandedSet.has(idx)}
                onOpenChange={(open) => setExpandedSet(prev => {
                  const next = new Set(prev);
                  open ? next.add(idx) : next.delete(idx);
                  return next;
                })}
              >
                <CollapsibleTrigger asChild>
                  <div
                    data-testid={`lineup-card-${idx}`}
                    className="dfs-card p-2 sm:p-3 cursor-pointer hover:bg-zinc-800/50 transition-colors duration-150"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <span className="text-xs font-mono text-zinc-500 w-5 sm:w-6 flex-shrink-0">#{idx + 1}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                            <span className="font-mono text-xs sm:text-sm text-white font-semibold">
                              {lineup.projected_points} pts
                            </span>
                            <span className="text-[10px] sm:text-xs font-mono text-[#53d337]">
                              ceil: {lineup.ceiling_points}
                            </span>
                          </div>
                          <span className="text-[10px] sm:text-xs font-mono text-zinc-500 block truncate">
                            ${lineup.total_salary.toLocaleString()} &middot; {lineup.stack_info}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                        <div className="text-right hidden sm:block">
                          <div className="text-xs font-mono text-zinc-400">
                            Own: {lineup.ownership_sum}%
                          </div>
                          <div className="text-xs font-mono">
                            <span className={sim.roi > 0 ? "text-[#53d337]" : "text-red-400"}>
                              ROI: {sim.roi || 0}%
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {sim.win_pct > 0 && (
                            <Badge className="text-[10px] font-mono rounded-sm bg-[#53d337]/10 text-[#53d337] border border-[#53d337]/30">
                              Win: {sim.win_pct}%
                            </Badge>
                          )}
                          <ChevronDown className={`w-4 h-4 text-zinc-500 transition-transform duration-200 ${expandedSet.has(idx) ? "rotate-180" : ""}`} />
                        </div>
                      </div>
                    </div>
                  </div>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <div className="dfs-card mt-0.5 border-t-0">
                    {/* Simulation Stats */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 p-2 sm:p-3 border-b border-zinc-800">
                      <SimStat label="Win%" value={`${sim.win_pct || 0}%`} positive={sim.win_pct > 0} />
                      <SimStat label="Top 10%" value={`${sim.top10_pct || 0}%`} positive={sim.top10_pct > 5} />
                      <SimStat label="Cash%" value={`${sim.cash_pct || 0}%`} positive={sim.cash_pct > 50} />
                      <SimStat label="Max Score" value={sim.max_score || 0} positive />
                    </div>

                    {/* Player Table */}
                    <div className="overflow-x-auto">
                    <Table className="min-w-[480px]">
                      <TableHeader>
                        <TableRow className="bg-zinc-950 border-b border-zinc-800 hover:bg-zinc-950">
                          <TableHead className="text-[10px] uppercase text-zinc-500 font-mono">Pos</TableHead>
                          <TableHead className="text-[10px] uppercase text-zinc-500 font-mono">Player</TableHead>
                          <TableHead className="text-[10px] uppercase text-zinc-500 font-mono text-right">Salary</TableHead>
                          <TableHead className="text-[10px] uppercase text-zinc-500 font-mono text-right">Proj</TableHead>
                          <TableHead className="text-[10px] uppercase text-zinc-500 font-mono text-right">Ceil</TableHead>
                          <TableHead className="text-[10px] uppercase text-zinc-500 font-mono text-right">Own%</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {lineup.players.map((p) => (
                          <TableRow key={p.id} className="border-b border-zinc-800/50 hover:bg-zinc-800/30">
                            <TableCell>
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
                            <TableCell className="text-xs font-body text-white">{p.name}</TableCell>
                            <TableCell className="text-right text-xs font-mono text-zinc-400">${p.salary.toLocaleString()}</TableCell>
                            <TableCell className="text-right text-xs font-mono text-white">{p.projection}</TableCell>
                            <TableCell className="text-right text-xs font-mono text-[#53d337]">{p.ceiling}</TableCell>
                            <TableCell className="text-right text-xs font-mono text-zinc-400">{p.ownership}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}

function SimStat({ label, value, positive }) {
  return (
    <div className="text-center">
      <div className="text-[10px] font-mono uppercase text-zinc-500">{label}</div>
      <div className={`text-sm font-mono font-semibold ${positive ? "text-[#53d337]" : "text-zinc-300"}`}>
        {value}
      </div>
    </div>
  );
}
