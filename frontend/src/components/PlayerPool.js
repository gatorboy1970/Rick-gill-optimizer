import { useState, useMemo } from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Lock, Ban, Search, ArrowUpDown, ChevronUp, ChevronDown } from "lucide-react";

export default function PlayerPool({
  players, lockedPlayers, excludedPlayers, onToggleLock, onToggleExclude,
}) {
  const [search, setSearch] = useState("");
  const [posFilter, setPosFilter] = useState("ALL");
  const [sortField, setSortField] = useState("salary");
  const [sortDir, setSortDir] = useState("desc");

  const positions = useMemo(() => {
    const posSet = new Set(players.map((p) => p.display_position || p.position));
    return ["ALL", ...Array.from(posSet).sort()];
  }, [players]);

  const filteredPlayers = useMemo(() => {
    let filtered = [...players];
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (p) => p.name.toLowerCase().includes(q) || p.team.toLowerCase().includes(q)
      );
    }
    if (posFilter !== "ALL") {
      filtered = filtered.filter((p) => {
        const dp = p.display_position || p.position;
        return dp === posFilter;
      });
    }
    filtered.sort((a, b) => {
      const aVal = a[sortField] ?? 0;
      const bVal = b[sortField] ?? 0;
      return sortDir === "desc" ? bVal - aVal : aVal - bVal;
    });
    return filtered;
  }, [players, search, posFilter, sortField, sortDir]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const SortIcon = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 ml-0.5 opacity-30" />;
    return sortDir === "desc"
      ? <ChevronDown className="w-3 h-3 ml-0.5 text-[#53d337]" />
      : <ChevronUp className="w-3 h-3 ml-0.5 text-[#53d337]" />;
  };

  return (
    <div className="dfs-card" data-testid="player-pool">
      {/* Filters */}
      <div className="p-2 sm:p-3 border-b border-zinc-800 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[140px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <Input
            data-testid="player-search"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-8 bg-zinc-950 border-zinc-800 text-white rounded-sm text-sm focus:ring-1 focus:ring-[#53d337] font-body"
          />
        </div>
        <Select value={posFilter} onValueChange={setPosFilter}>
          <SelectTrigger
            data-testid="position-filter"
            className="w-[80px] sm:w-[100px] h-8 bg-zinc-950 border-zinc-800 text-white rounded-sm text-sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-zinc-900 border-zinc-800 text-white rounded-sm">
            {positions.map((pos) => (
              <SelectItem key={pos} value={pos} className="text-sm">
                {pos}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge
          variant="outline"
          className="text-[10px] sm:text-xs font-mono border-zinc-700 text-zinc-400 rounded-sm"
        >
          {filteredPlayers.length}
        </Badge>
      </div>

      {/* Table with horizontal scroll on mobile */}
      <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-260px)] sm:max-h-[calc(100vh-320px)] min-h-[300px] sm:min-h-[400px]">
        <Table className="min-w-[720px]">
          <TableHeader>
            <TableRow className="bg-zinc-950 border-b border-zinc-800 hover:bg-zinc-950">
              <TableHead className="w-8 text-center text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono sticky left-0 bg-zinc-950 z-10"></TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono sticky left-8 bg-zinc-950 z-10 min-w-[120px]">Player</TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono text-center w-10">Pos</TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("salary")}>
                <span className="flex items-center justify-end">Sal<SortIcon field="salary" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("projection")}>
                <span className="flex items-center justify-end">Proj<SortIcon field="projection" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("ceiling")}>
                <span className="flex items-center justify-end">Ceil<SortIcon field="ceiling" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("ownership")}>
                <span className="flex items-center justify-end">Own%<SortIcon field="ownership" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("hr_rate")}>
                <span className="flex items-center justify-end">HR<SortIcon field="hr_rate" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("sb_rate")}>
                <span className="flex items-center justify-end">SB<SortIcon field="sb_rate" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("k_rate")}>
                <span className="flex items-center justify-end">K<SortIcon field="k_rate" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right hidden sm:table-cell" onClick={() => handleSort("leverage")}>
                <span className="flex items-center justify-end">Lev<SortIcon field="leverage" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right hidden sm:table-cell" onClick={() => handleSort("value")}>
                <span className="flex items-center justify-end">Val<SortIcon field="value" /></span>
              </TableHead>
              <TableHead className="text-[10px] sm:text-xs uppercase tracking-wider text-zinc-500 font-mono text-center hidden md:table-cell">Opp</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPlayers.map((player) => {
              const isLocked = lockedPlayers.includes(player.id);
              const isExcluded = excludedPlayers.includes(player.id);

              return (
                <TableRow
                  key={player.id}
                  data-testid={`player-row-${player.id}`}
                  className={`border-b border-zinc-800/50 transition-colors duration-150 ${
                    isLocked
                      ? "bg-[#53d337]/5 hover:bg-[#53d337]/10"
                      : isExcluded
                      ? "bg-red-500/5 opacity-50 hover:bg-red-500/10"
                      : "hover:bg-zinc-800/50"
                  }`}
                >
                  <TableCell className="w-8 p-0.5 sm:p-1 sticky left-0 bg-inherit z-10">
                    <div className="flex gap-0.5">
                      <button
                        data-testid={`lock-${player.id}`}
                        onClick={() => onToggleLock(player.id)}
                        className={`p-1 rounded-sm transition-colors ${
                          isLocked ? "text-[#53d337] bg-[#53d337]/10" : "text-zinc-600 hover:text-zinc-300"
                        }`}
                      >
                        <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                      <button
                        data-testid={`exclude-${player.id}`}
                        onClick={() => onToggleExclude(player.id)}
                        className={`p-1 rounded-sm transition-colors ${
                          isExcluded ? "text-red-400 bg-red-400/10" : "text-zinc-600 hover:text-zinc-300"
                        }`}
                      >
                        <Ban className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="py-1.5 sm:py-2 sticky left-8 bg-inherit z-10">
                    <div className="min-w-0">
                      <span className="text-xs sm:text-sm font-body font-semibold text-white block truncate max-w-[120px] sm:max-w-none">{player.name}</span>
                      <span className="text-[10px] sm:text-xs text-zinc-500 font-mono">{player.team}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center py-1.5">
                    {(() => {
                      const dp = player.display_position || player.position;
                      const isPitcher = player.position === "P";
                      const isSP = dp === "SP";
                      const isRP = dp === "RP" || dp === "CL";
                      let colorClass = "text-sky-400 border-sky-400/30 bg-sky-400/5";
                      if (isSP) colorClass = "text-amber-400 border-amber-400/30 bg-amber-400/5";
                      else if (isRP) colorClass = "text-orange-400 border-orange-400/30 bg-orange-400/5";
                      else if (isPitcher) colorClass = "text-amber-400 border-amber-400/30 bg-amber-400/5";
                      return (
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono rounded-sm px-1 py-0 ${colorClass}`}
                        >
                          {dp}
                        </Badge>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm text-zinc-300">${(player.salary / 1000).toFixed(1)}k</TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm text-white font-semibold">{player.projection}</TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm text-[#53d337]">{player.ceiling}</TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm">
                    <span className={player.ownership > 25 ? "text-amber-400" : player.ownership > 15 ? "text-zinc-300" : "text-zinc-500"}>
                      {player.ownership}%
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm">
                    {player.position !== "P" ? (
                      <span className={player.hr_rate >= 0.15 ? "text-rose-400 font-semibold" : player.hr_rate >= 0.10 ? "text-zinc-300" : "text-zinc-600"}>
                        {player.hr_rate > 0 ? player.hr_rate.toFixed(2) : "-"}
                      </span>
                    ) : (
                      <span className="text-zinc-700">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm">
                    {player.position !== "P" ? (
                      <span className={player.sb_rate >= 0.15 ? "text-cyan-400 font-semibold" : player.sb_rate >= 0.08 ? "text-zinc-300" : "text-zinc-600"}>
                        {player.sb_rate > 0 ? player.sb_rate.toFixed(2) : "-"}
                      </span>
                    ) : (
                      <span className="text-zinc-700">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm">
                    {player.position === "P" ? (
                      <span className={player.k_rate >= 9 ? "text-violet-400 font-semibold" : player.k_rate >= 7 ? "text-zinc-300" : "text-zinc-600"}>
                        {player.k_rate > 0 ? player.k_rate.toFixed(1) : "-"}
                      </span>
                    ) : (
                      <span className="text-zinc-700">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm hidden sm:table-cell">
                    <span className={player.leverage > 1.5 ? "text-[#53d337]" : player.leverage > 1 ? "text-zinc-300" : "text-zinc-500"}>
                      {player.leverage.toFixed(2)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs sm:text-sm text-zinc-300 hidden sm:table-cell">{player.value.toFixed(1)}</TableCell>
                  <TableCell className="text-center text-[10px] sm:text-xs font-mono text-zinc-500 hidden md:table-cell">{player.opponent || "-"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
