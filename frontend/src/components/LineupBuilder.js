import { Lock, X, DollarSign } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

const DK_SALARY_CAP = 50000;
const DK_ROSTER_SIZE = 10;

const POSITION_SLOTS = ["P", "P", "C", "1B", "2B", "3B", "SS", "OF", "OF", "OF"];

export default function LineupBuilder({ lockedPlayers, lockedSalary, lockedCount, onRemove }) {
  const salaryPct = (lockedSalary / DK_SALARY_CAP) * 100;
  const remaining = DK_SALARY_CAP - lockedSalary;
  const slotsLeft = DK_ROSTER_SIZE - lockedCount;
  const avgRemaining = slotsLeft > 0 ? Math.floor(remaining / slotsLeft) : 0;

  return (
    <div className="dfs-card" data-testid="lineup-builder">
      <div className="p-3 border-b border-zinc-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-heading text-sm font-bold tracking-tight uppercase text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#53d337]" />
            Lineup Builder
          </h3>
          <Badge
            variant="outline"
            className="text-xs font-mono rounded-sm border-zinc-700 text-zinc-400"
          >
            {lockedCount}/{DK_ROSTER_SIZE}
          </Badge>
        </div>

        {/* Salary Cap Tracker */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center">
            <span className="text-xs text-zinc-400 font-mono flex items-center gap-1">
              <DollarSign className="w-3 h-3" />
              SALARY
            </span>
            <span className="text-xs font-mono text-white">
              <span className={salaryPct > 100 ? "text-red-400" : "text-[#53d337]"}>
                ${lockedSalary.toLocaleString()}
              </span>
              <span className="text-zinc-500"> / ${DK_SALARY_CAP.toLocaleString()}</span>
            </span>
          </div>
          <Progress
            value={Math.min(salaryPct, 100)}
            className="h-1.5 bg-zinc-800 rounded-sm"
            data-testid="salary-progress"
          />
          <div className="flex justify-between text-xs font-mono text-zinc-500">
            <span>Remaining: ${remaining.toLocaleString()}</span>
            <span>Avg/slot: ${avgRemaining.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Position Slots */}
      <div className="p-3 space-y-1">
        {POSITION_SLOTS.map((pos, idx) => {
          const matchedPlayer = lockedPlayers.find(
            (p, pIdx) => p.position === pos && !lockedPlayers.slice(0, pIdx).some(
              (prev, prevIdx) => prev.position === pos && POSITION_SLOTS.indexOf(pos) + lockedPlayers.filter(
                (lp, li) => li < pIdx && lp.position === pos
              ).length === idx
            )
          );

          const slotPlayer = lockedPlayers.filter((p) => p.position === pos)[
            POSITION_SLOTS.slice(0, idx + 1).filter((s) => s === pos).length - 1
          ];

          return (
            <div
              key={`${pos}-${idx}`}
              data-testid={`slot-${pos}-${idx}`}
              className={`flex items-center justify-between px-2 py-1.5 rounded-sm border transition-colors duration-150 ${
                slotPlayer
                  ? "bg-[#53d337]/5 border-[#53d337]/20"
                  : "bg-zinc-950 border-zinc-800"
              }`}
            >
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className={`text-[10px] font-mono rounded-sm w-7 justify-center ${
                    pos === "P"
                      ? "text-amber-400 border-amber-400/30"
                      : "text-sky-400 border-sky-400/30"
                  }`}
                >
                  {pos}
                </Badge>
                {slotPlayer ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-body text-white">{slotPlayer.name}</span>
                    <span className="text-xs font-mono text-zinc-500">${slotPlayer.salary.toLocaleString()}</span>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-600 font-body">Empty</span>
                )}
              </div>
              {slotPlayer && (
                <button
                  data-testid={`remove-${slotPlayer.id}`}
                  onClick={() => onRemove(slotPlayer.id)}
                  className="text-zinc-500 hover:text-red-400 transition-colors p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
