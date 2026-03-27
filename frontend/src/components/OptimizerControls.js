import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip";
import { Zap, Loader2, TrendingUp, Shield, Target, Layers, Info, Crown, Flame, CircleDot } from "lucide-react";

// ─── Pro Presets Based on Top 1% GPP Research ───
const PRESETS = {
  se_gpp: {
    label: "SE GPP",
    icon: CircleDot,
    desc: "Single-entry GPP. Balanced chalk + 1-2 contrarian pivots. 4-man stack. The sharpest single lineup.",
    settings: {
      num_lineups: 1,
      max_exposure: 1.0,
      min_salary: 49500,
      max_salary: 50000,
      stack_size: 4,
      min_unique: 1,
      correlation_boost: 1.10,
      ownership_ceiling: 30.0,
      leverage_weight: 0.3,
      use_ceiling: true,
    },
  },
  gpp_aggressive: {
    label: "GPP 20-Max",
    icon: Flame,
    desc: "Max leverage, 5-man stacks, high ceiling. For large-field GPPs (150K+).",
    settings: {
      num_lineups: 20,
      max_exposure: 0.40,
      min_salary: 49200,
      max_salary: 50000,
      stack_size: 5,
      min_unique: 4,
      correlation_boost: 1.25,
      ownership_ceiling: 20.0,
      leverage_weight: 0.7,
      use_ceiling: true,
    },
  },
  gpp_balanced: {
    label: "GPP Balanced",
    icon: Crown,
    desc: "4-5 man stacks, moderate leverage. Best for 3-max and mid-size GPPs.",
    settings: {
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
    },
  },
  cash_safe: {
    label: "Cash",
    icon: Shield,
    desc: "High floor, best projections. For 50/50, double-ups, and cash games.",
    settings: {
      num_lineups: 3,
      max_exposure: 0.80,
      min_salary: 49500,
      max_salary: 50000,
      stack_size: 3,
      min_unique: 2,
      correlation_boost: 1.0,
      ownership_ceiling: 50.0,
      leverage_weight: 0.0,
      use_ceiling: false,
    },
  },
};

const TIPS = {
  max_exposure: "Top 1% cap at 40% for GPPs. Prevents over-concentration on single players across your portfolio.",
  leverage_weight: "Controls how much the optimizer favors low-ownership, high-upside players. 0.5-0.7 is the sweet spot for large GPPs.",
  min_unique: "Forces N different players between each lineup. 3-4 ensures real portfolio diversity. Top pros use 4 for large fields.",
  ownership_ceiling: "Max combined ownership per lineup. Under 25% = contrarian. Under 20% = ultra-contrarian. Winning GPP lineups average 80-100% total.",
  stack_size: "5-man primary stacks are the DraftKings GPP standard. Data shows 5-3 and 5-2 builds dominate winning entries.",
  use_ceiling: "ON = optimize for ceiling (upside). Required for GPPs. OFF = optimize for mean projection (floor). Better for cash games.",
};

export default function OptimizerControls({
  settings, setSettings, onOptimize, optimizing, lockedCount,
}) {
  const [activePreset, setActivePreset] = useState("gpp_balanced");

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setActivePreset(null);
  };

  const applyPreset = (key) => {
    setActivePreset(key);
    setSettings((prev) => ({ ...prev, ...PRESETS[key].settings }));
  };

  return (
    <TooltipProvider delayDuration={200}>
      <div className="dfs-card" data-testid="optimizer-controls">
        <div className="p-3 border-b border-zinc-800">
          <h3 className="font-heading text-sm font-bold tracking-tight uppercase text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-[#53d337]" />
            Tournament Optimizer
          </h3>
          <p className="text-xs text-zinc-500 font-body mt-1">Top 1% GPP settings</p>
        </div>

        <div className="p-3 space-y-4">
          {/* Presets */}
          <div className="space-y-1.5">
            <Label className="text-[10px] font-mono uppercase tracking-[0.1em] text-zinc-500">
              Strategy Preset
            </Label>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.entries(PRESETS).map(([key, preset]) => {
                const Icon = preset.icon;
                const isActive = activePreset === key;
                return (
                  <Tooltip key={key}>
                    <TooltipTrigger asChild>
                      <button
                        data-testid={`preset-${key}`}
                        onClick={() => applyPreset(key)}
                        className={`p-2 rounded-sm border text-center transition-all duration-150 active:scale-[0.97] ${
                          isActive
                            ? "bg-[#53d337]/10 border-[#53d337]/40 text-[#53d337]"
                            : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 mx-auto mb-1" />
                        <span className="text-[10px] font-mono font-bold uppercase block leading-tight">
                          {preset.label}
                        </span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="bg-zinc-900 border-zinc-700 text-zinc-300 max-w-[200px] rounded-sm">
                      <p className="text-xs">{preset.desc}</p>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </div>

          <Separator className="bg-zinc-800" />

          {/* Number of Lineups */}
          <SettingRow label="Lineups" icon={Layers} value={settings.num_lineups} color>
            <Slider
              data-testid="lineups-slider"
              value={[settings.num_lineups]}
              onValueChange={([v]) => updateSetting("num_lineups", v)}
              min={1}
              max={150}
              step={1}
              className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
            />
          </SettingRow>

          {/* Stack Size */}
          <SettingRow label="Stack Size" value={settings.stack_size} tip={TIPS.stack_size}>
            <Slider
              data-testid="stack-slider"
              value={[settings.stack_size]}
              onValueChange={([v]) => updateSetting("stack_size", v)}
              min={3}
              max={6}
              step={1}
              className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
            />
            <div className="flex justify-between text-[9px] font-mono text-zinc-600 mt-0.5">
              <span>3-man</span>
              <span className="text-[#53d337]/60">5 = GPP optimal</span>
              <span>6-man</span>
            </div>
          </SettingRow>

          {/* Max Exposure */}
          <SettingRow label="Max Exposure" icon={Shield} value={`${Math.round(settings.max_exposure * 100)}%`} tip={TIPS.max_exposure}>
            <Slider
              data-testid="exposure-slider"
              value={[settings.max_exposure * 100]}
              onValueChange={([v]) => updateSetting("max_exposure", v / 100)}
              min={10}
              max={100}
              step={5}
              className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
            />
            <div className="flex justify-between text-[9px] font-mono text-zinc-600 mt-0.5">
              <span>10% tight</span>
              <span className="text-amber-500/60">40% = pro standard</span>
              <span>100%</span>
            </div>
          </SettingRow>

          {/* Leverage Weight */}
          <SettingRow label="Leverage Weight" icon={TrendingUp} value={settings.leverage_weight.toFixed(1)} tip={TIPS.leverage_weight}>
            <Slider
              data-testid="leverage-slider"
              value={[settings.leverage_weight * 10]}
              onValueChange={([v]) => updateSetting("leverage_weight", v / 10)}
              min={0}
              max={10}
              step={1}
              className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
            />
            <div className="flex justify-between text-[9px] font-mono text-zinc-600 mt-0.5">
              <span>0 = chalky</span>
              <span className="text-[#53d337]/60">0.5-0.7 = sweet spot</span>
              <span>1.0 = max fade</span>
            </div>
          </SettingRow>

          {/* Min Unique Players */}
          <SettingRow label="Min Unique" value={settings.min_unique} tip={TIPS.min_unique}>
            <Slider
              data-testid="unique-slider"
              value={[settings.min_unique]}
              onValueChange={([v]) => updateSetting("min_unique", v)}
              min={1}
              max={8}
              step={1}
              className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
            />
            <div className="flex justify-between text-[9px] font-mono text-zinc-600 mt-0.5">
              <span>1 = similar</span>
              <span className="text-amber-500/60">3-4 = pro diversity</span>
              <span>8 = max diff</span>
            </div>
          </SettingRow>

          {/* Ownership Ceiling */}
          <SettingRow label="Ownership Cap" value={`${settings.ownership_ceiling}%`} tip={TIPS.ownership_ceiling}>
            <Slider
              data-testid="ownership-slider"
              value={[settings.ownership_ceiling]}
              onValueChange={([v]) => updateSetting("ownership_ceiling", v)}
              min={10}
              max={50}
              step={5}
              className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
            />
            <div className="flex justify-between text-[9px] font-mono text-zinc-600 mt-0.5">
              <span>10% ultra contrarian</span>
              <span className="text-amber-500/60">20-25% = GPP edge</span>
              <span>50%</span>
            </div>
          </SettingRow>

          {/* Toggle: Use Ceiling */}
          <div className="flex items-center justify-between py-1">
            <div className="flex items-center gap-1.5">
              <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                Ceiling Mode (GPP)
              </Label>
              <Tooltip>
                <TooltipTrigger>
                  <Info className="w-3 h-3 text-zinc-600" />
                </TooltipTrigger>
                <TooltipContent side="left" className="bg-zinc-900 border-zinc-700 text-zinc-300 max-w-[200px] rounded-sm">
                  <p className="text-xs">{TIPS.use_ceiling}</p>
                </TooltipContent>
              </Tooltip>
            </div>
            <Switch
              data-testid="ceiling-toggle"
              checked={settings.use_ceiling}
              onCheckedChange={(v) => updateSetting("use_ceiling", v)}
              className="data-[state=checked]:bg-[#53d337]"
            />
          </div>

          {/* Optimize Button */}
          <Button
            data-testid="optimize-btn"
            onClick={onOptimize}
            disabled={optimizing}
            className={`w-full h-11 font-heading font-bold text-sm uppercase tracking-wider rounded-sm transition-colors duration-150 active:scale-[0.98] ${
              activePreset === "se_gpp"
                ? "bg-amber-500 hover:bg-amber-400 text-black"
                : "bg-[#53d337] hover:bg-[#45bf2c] text-black"
            }`}
          >
            {optimizing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {activePreset === "se_gpp" ? "Building Best Lineup..." : "Optimizing..."}
              </>
            ) : activePreset === "se_gpp" ? (
              <>
                <CircleDot className="w-4 h-4 mr-2" />
                Build My Best Lineup
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                Generate {settings.num_lineups} Lineups
              </>
            )}
          </Button>

          {/* Engine Info */}
          <div className="p-2 bg-zinc-950 border border-zinc-800 rounded-sm">
            <p className="text-[10px] font-mono text-zinc-500 leading-relaxed">
              ENGINE: Ceiling projections + Log-leverage ownership model + {settings.stack_size}-man correlated stacking + GTO field adjustment + Monte Carlo simulation (5K sims/lineup)
            </p>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}

function SettingRow({ label, icon: Icon, value, tip, color, children }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-1.5">
          {Icon && <Icon className="w-3 h-3 text-zinc-500" />}
          <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            {label}
          </Label>
          {tip && (
            <Tooltip>
              <TooltipTrigger>
                <Info className="w-3 h-3 text-zinc-600" />
              </TooltipTrigger>
              <TooltipContent side="left" className="bg-zinc-900 border-zinc-700 text-zinc-300 max-w-[220px] rounded-sm">
                <p className="text-xs">{tip}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        <Badge variant="outline" className={`text-xs font-mono rounded-sm border-zinc-700 ${color ? "text-[#53d337]" : "text-white"}`}>
          {value}
        </Badge>
      </div>
      {children}
    </div>
  );
}
