import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Zap, Loader2, TrendingUp, Shield, Target, Layers } from "lucide-react";

export default function OptimizerControls({
  settings, setSettings, onOptimize, optimizing, lockedCount,
}) {
  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="dfs-card" data-testid="optimizer-controls">
      <div className="p-3 border-b border-zinc-800">
        <h3 className="font-heading text-sm font-bold tracking-tight uppercase text-white flex items-center gap-2">
          <Target className="w-4 h-4 text-[#53d337]" />
          Tournament Optimizer
        </h3>
        <p className="text-xs text-zinc-500 font-body mt-1">Advanced GPP math engine</p>
      </div>

      <div className="p-3 space-y-4">
        {/* Number of Lineups */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <Layers className="w-3 h-3" />
              Lineups
            </Label>
            <Badge variant="outline" className="text-xs font-mono rounded-sm border-zinc-700 text-[#53d337]">
              {settings.num_lineups}
            </Badge>
          </div>
          <Slider
            data-testid="lineups-slider"
            value={[settings.num_lineups]}
            onValueChange={([v]) => updateSetting("num_lineups", v)}
            min={1}
            max={150}
            step={1}
            className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
          />
        </div>

        {/* Max Exposure */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <Shield className="w-3 h-3" />
              Max Exposure
            </Label>
            <Badge variant="outline" className="text-xs font-mono rounded-sm border-zinc-700 text-white">
              {Math.round(settings.max_exposure * 100)}%
            </Badge>
          </div>
          <Slider
            data-testid="exposure-slider"
            value={[settings.max_exposure * 100]}
            onValueChange={([v]) => updateSetting("max_exposure", v / 100)}
            min={10}
            max={100}
            step={5}
            className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
          />
        </div>

        {/* Leverage Weight */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              Leverage Weight
            </Label>
            <Badge variant="outline" className="text-xs font-mono rounded-sm border-zinc-700 text-white">
              {settings.leverage_weight.toFixed(1)}
            </Badge>
          </div>
          <Slider
            data-testid="leverage-slider"
            value={[settings.leverage_weight * 10]}
            onValueChange={([v]) => updateSetting("leverage_weight", v / 10)}
            min={0}
            max={10}
            step={1}
            className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
          />
        </div>

        {/* Min Unique Players */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
              Min Unique
            </Label>
            <Badge variant="outline" className="text-xs font-mono rounded-sm border-zinc-700 text-white">
              {settings.min_unique}
            </Badge>
          </div>
          <Slider
            data-testid="unique-slider"
            value={[settings.min_unique]}
            onValueChange={([v]) => updateSetting("min_unique", v)}
            min={1}
            max={8}
            step={1}
            className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
          />
        </div>

        {/* Ownership Ceiling */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
              Ownership Cap
            </Label>
            <Badge variant="outline" className="text-xs font-mono rounded-sm border-zinc-700 text-white">
              {settings.ownership_ceiling}%
            </Badge>
          </div>
          <Slider
            data-testid="ownership-slider"
            value={[settings.ownership_ceiling]}
            onValueChange={([v]) => updateSetting("ownership_ceiling", v)}
            min={10}
            max={50}
            step={5}
            className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
          />
        </div>

        {/* Toggle: Use Ceiling */}
        <div className="flex items-center justify-between py-1">
          <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Ceiling Mode (GPP)
          </Label>
          <Switch
            data-testid="ceiling-toggle"
            checked={settings.use_ceiling}
            onCheckedChange={(v) => updateSetting("use_ceiling", v)}
            className="data-[state=checked]:bg-[#53d337]"
          />
        </div>

        {/* Stack Size */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
              Stack Size
            </Label>
            <Badge variant="outline" className="text-xs font-mono rounded-sm border-zinc-700 text-white">
              {settings.stack_size}
            </Badge>
          </div>
          <Slider
            data-testid="stack-slider"
            value={[settings.stack_size]}
            onValueChange={([v]) => updateSetting("stack_size", v)}
            min={2}
            max={6}
            step={1}
            className="[&_[role=slider]]:bg-[#53d337] [&_[role=slider]]:border-0 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
          />
        </div>

        {/* Optimize Button */}
        <Button
          data-testid="optimize-btn"
          onClick={onOptimize}
          disabled={optimizing}
          className="w-full h-11 bg-[#53d337] hover:bg-[#45bf2c] text-black font-heading font-bold text-sm uppercase tracking-wider rounded-sm transition-colors duration-150 active:scale-[0.98]"
        >
          {optimizing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Optimizing...
            </>
          ) : (
            <>
              <Zap className="w-4 h-4 mr-2" />
              Generate {settings.num_lineups} Lineups
            </>
          )}
        </Button>

        {/* Math Info */}
        <div className="p-2 bg-zinc-950 border border-zinc-800 rounded-sm">
          <p className="text-[10px] font-mono text-zinc-500 leading-relaxed">
            ENGINE: Ceiling projections + Log-leverage ownership model + Correlated team stacking + GTO field adjustment + Monte Carlo simulation (5K iterations per lineup)
          </p>
        </div>
      </div>
    </div>
  );
}
