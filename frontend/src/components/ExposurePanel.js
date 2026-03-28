import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BarChart3 } from "lucide-react";

export default function ExposurePanel({ exposure, totalLineups }) {
  const entries = Object.values(exposure || {}).sort((a, b) => b.exposure - a.exposure);

  if (!entries.length) {
    return (
      <div className="dfs-card p-8 text-center" data-testid="no-exposure">
        <BarChart3 className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
        <p className="text-zinc-400 font-body text-sm">No exposure data yet.</p>
        <p className="text-zinc-600 font-body text-xs mt-1">
          Generate lineups to see player exposure across your portfolio.
        </p>
      </div>
    );
  }

  return (
    <div className="dfs-card" data-testid="exposure-panel">
      <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
        <h3 className="font-heading text-sm font-bold tracking-tight uppercase text-white flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#53d337]" />
          Player Exposure
        </h3>
        <Badge variant="outline" className="text-xs font-mono rounded-sm border-zinc-700 text-zinc-400">
          {totalLineups} lineups
        </Badge>
      </div>

      <ScrollArea className="h-[calc(100vh-260px)] sm:h-[calc(100vh-320px)] min-h-[300px] sm:min-h-[400px]">
        <div className="overflow-x-auto">
        <Table className="min-w-[480px]">
          <TableHeader>
            <TableRow className="bg-zinc-950 border-b border-zinc-800 hover:bg-zinc-950">
              <TableHead className="text-[10px] uppercase text-zinc-500 font-mono">Player</TableHead>
              <TableHead className="text-[10px] uppercase text-zinc-500 font-mono text-center">Pos</TableHead>
              <TableHead className="text-[10px] uppercase text-zinc-500 font-mono text-right">Salary</TableHead>
              <TableHead className="text-[10px] uppercase text-zinc-500 font-mono text-right">Count</TableHead>
              <TableHead className="text-[10px] uppercase text-zinc-500 font-mono w-[120px]">Exposure</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry, idx) => (
              <TableRow
                key={idx}
                data-testid={`exposure-row-${idx}`}
                className="border-b border-zinc-800/50 hover:bg-zinc-800/50 transition-colors duration-150"
              >
                <TableCell>
                  <div>
                    <span className="text-sm font-body text-white">{entry.name}</span>
                    <span className="text-xs text-zinc-500 font-mono ml-2">{entry.team}</span>
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-mono rounded-sm ${
                      entry.position === "P"
                        ? "text-amber-400 border-amber-400/30"
                        : "text-sky-400 border-sky-400/30"
                    }`}
                  >
                    {entry.position}
                  </Badge>
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-zinc-400">
                  ${entry.salary?.toLocaleString()}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-white">
                  {entry.count}/{totalLineups}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress
                      value={entry.exposure}
                      className="h-1.5 bg-zinc-800 rounded-sm flex-1"
                    />
                    <span className={`text-xs font-mono w-10 text-right ${
                      entry.exposure > 60 ? "text-amber-400" : entry.exposure > 30 ? "text-[#53d337]" : "text-zinc-400"
                    }`}>
                      {entry.exposure}%
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      </ScrollArea>
    </div>
  );
}
