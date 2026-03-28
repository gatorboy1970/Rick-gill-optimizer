import { RefreshCw, Zap, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import CSVUpload from "@/components/CSVUpload";

export default function Header({ source, playerCount, onRefresh, loading, onCSVUpload }) {
  return (
    <header
      className="relative border-b border-zinc-800 overflow-hidden"
      data-testid="header"
    >
      <div
        className="absolute inset-0 bg-cover bg-center opacity-[0.07]"
        style={{
          backgroundImage:
            "url('https://images.pexels.com/photos/269948/pexels-photo-269948.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940')",
        }}
      />
      <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm" />

      <div className="relative z-10 px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-between max-w-[1920px] mx-auto">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-sm bg-[#53d337]/10 border border-[#53d337]/30 flex items-center justify-center flex-shrink-0">
            <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-[#53d337]" />
          </div>
          <div className="min-w-0">
            <h1 className="font-heading text-base sm:text-2xl font-black tracking-tight uppercase text-white truncate">
              DFS Optimizer
            </h1>
            <p className="text-[10px] sm:text-xs text-zinc-400 font-body">
              DraftKings MLB
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <Badge
            data-testid="data-source-badge"
            variant="outline"
            className={`text-[10px] sm:text-xs font-mono rounded-sm ${
              source === "draftkings_csv"
                ? "border-[#53d337]/30 text-[#53d337]"
                : "border-zinc-700 text-zinc-400"
            }`}
          >
            <Database className="w-3 h-3 mr-1 hidden sm:inline" />
            {source === "mlb_api" ? "LIVE" : source === "draftkings_csv" ? "DK" : "MOCK"}
            <span className="hidden sm:inline"> &middot; {playerCount}</span>
          </Badge>
          <CSVUpload onUploadSuccess={onCSVUpload} />
          <Button
            data-testid="refresh-btn"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-sm border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors duration-150 h-8 px-2 sm:px-3"
          >
            <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline ml-1">Refresh</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
