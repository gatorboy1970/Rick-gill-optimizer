import { useState, useMemo } from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Lock, Ban, Search, ArrowUpDown, ChevronUp, ChevronDown } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function PlayerPool({
  players, lockedPlayers, excludedPlayers, onToggleLock, onToggleExclude,
}) {
  const [search, setSearch] = useState("");
  const [posFilter, setPosFilter] = useState("ALL");
  const [sortField, setSortField] = useState("projection");
  const [sortDir, setSortDir] = useState("desc");

  const positions = useMemo(() => {
    const posSet = new Set(players.map((p) => p.position));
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
      filtered = filtered.filter((p) => p.position === posFilter);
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
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 ml-1 opacity-30" />;
    return sortDir === "desc"
      ? <ChevronDown className="w-3 h-3 ml-1 text-[#53d337]" />
      : <ChevronUp className="w-3 h-3 ml-1 text-[#53d337]" />;
  };

  return (
    <div className="dfs-card" data-testid="player-pool">
      {/* Filters */}
      <div className="p-3 border-b border-zinc-800 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <Input
            data-testid="player-search"
            placeholder="Search players or teams..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-8 bg-zinc-950 border-zinc-800 text-white rounded-sm text-sm focus:ring-1 focus:ring-[#53d337] font-body"
          />
        </div>
        <Select value={posFilter} onValueChange={setPosFilter}>
          <SelectTrigger
            data-testid="position-filter"
            className="w-[100px] h-8 bg-zinc-950 border-zinc-800 text-white rounded-sm text-sm"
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
          className="text-xs font-mono border-zinc-700 text-zinc-400 rounded-sm"
        >
          {filteredPlayers.length} players
        </Badge>
      </div>

      {/* Table */}
      <ScrollArea className="h-[calc(100vh-320px)] min-h-[400px]">
        <Table>
          <TableHeader>
            <TableRow className="bg-zinc-950 border-b border-zinc-800 hover:bg-zinc-950">
              <TableHead className="w-8 text-center text-xs uppercase tracking-wider text-zinc-500 font-mono"></TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono">Player</TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono text-center">Pos</TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("salary")}>
                <span className="flex items-center justify-end">Salary<SortIcon field="salary" /></span>
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("projection")}>
                <span className="flex items-center justify-end">Proj<SortIcon field="projection" /></span>
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("ceiling")}>
                <span className="flex items-center justify-end">Ceil<SortIcon field="ceiling" /></span>
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("ownership")}>
                <span className="flex items-center justify-end">Own%<SortIcon field="ownership" /></span>
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("leverage")}>
                <span className="flex items-center justify-end">Lev<SortIcon field="leverage" /></span>
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono cursor-pointer text-right" onClick={() => handleSort("value")}>
                <span className="flex items-center justify-end">Val<SortIcon field="value" /></span>
              </TableHead>
              <TableHead className="text-xs uppercase tracking-wider text-zinc-500 font-mono text-center">Opp</TableHead>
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
                  <TableCell className="w-8 p-1">
                    <div className="flex gap-0.5">
                      <button
                        data-testid={`lock-${player.id}`}
                        onClick={() => onToggleLock(player.id)}
                        className={`p-1 rounded-sm transition-colors ${
                          isLocked ? "text-[#53d337] bg-[#53d337]/10" : "text-zinc-600 hover:text-zinc-300"
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </button>
                      <button
                        data-testid={`exclude-${player.id}`}
                        onClick={() => onToggleExclude(player.id)}
                        className={`p-1 rounded-sm transition-colors ${
                          isExcluded ? "text-red-400 bg-red-400/10" : "text-zinc-600 hover:text-zinc-300"
                        }`}
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="py-2">
                    <div>
                      <span className="text-sm font-body font-semibold text-white">{player.name}</span>
                      <span className="text-xs text-zinc-500 ml-2 font-mono">{player.team}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant="outline"
                      className={`text-xs font-mono rounded-sm px-1.5 py-0 ${
                        player.position === "P"
                          ? "text-amber-400 border-amber-400/30 bg-amber-400/5"
                          : "text-sky-400 border-sky-400/30 bg-sky-400/5"
                      }`}
                    >
                      {player.position}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm text-zinc-300">${player.salary.toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono text-sm text-white font-semibold">{player.projection}</TableCell>
                  <TableCell className="text-right font-mono text-sm text-[#53d337]">{player.ceiling}</TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    <span className={player.ownership > 25 ? "text-amber-400" : player.ownership > 15 ? "text-zinc-300" : "text-zinc-500"}>
                      {player.ownership}%
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    <span className={player.leverage > 1.5 ? "text-[#53d337]" : player.leverage > 1 ? "text-zinc-300" : "text-zinc-500"}>
                      {player.leverage.toFixed(2)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm text-zinc-300">{player.value.toFixed(1)}</TableCell>
                  <TableCell className="text-center text-xs font-mono text-zinc-500">{player.opponent || "-"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ScrollArea>
    </div>
  );
}
