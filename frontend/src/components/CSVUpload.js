import { useState, useRef } from "react";
import { Upload, FileText, CheckCircle, AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { uploadCSV } from "@/lib/api";

export default function CSVUpload({ onUploadSuccess }) {
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.name.endsWith(".csv")) {
      setError("Please upload a .csv file");
      return;
    }

    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const data = await uploadCSV(file);
      setResult({
        count: data.count,
        columns: data.columns_detected,
        mapped: data.columns_mapped,
      });
      if (onUploadSuccess) {
        onUploadSuccess(data.players, "draftkings_csv");
      }
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to parse CSV";
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = () => setDragging(false);

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    handleFile(file);
  };

  const reset = () => {
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button
          data-testid="csv-upload-btn"
          variant="outline"
          size="sm"
          className="rounded-sm border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors duration-150"
        >
          <Upload className="w-4 h-4 mr-1.5" />
          Import DK CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-zinc-900 border-zinc-800 text-white rounded-sm max-w-lg mx-2 sm:mx-auto max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold tracking-tight uppercase text-white">
            Import DraftKings Player Pool
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Instructions */}
          <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-sm">
            <p className="text-xs font-body text-zinc-400 leading-relaxed">
              Upload the CSV from DraftKings to load real contest players, salaries, and projections.
            </p>
            <div className="mt-2 space-y-1">
              <p className="text-[11px] font-mono text-zinc-500">How to get it:</p>
              <p className="text-[11px] font-mono text-zinc-500">
                1. Go to draftkings.com/lineup
              </p>
              <p className="text-[11px] font-mono text-zinc-500">
                2. Select your MLB contest
              </p>
              <p className="text-[11px] font-mono text-zinc-500">
                3. Click "Download CSV" under the player pool
              </p>
            </div>
          </div>

          {/* Drop Zone */}
          <div
            data-testid="csv-drop-zone"
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-sm p-8 text-center cursor-pointer transition-colors duration-150 ${
              dragging
                ? "border-[#53d337] bg-[#53d337]/5"
                : "border-zinc-700 hover:border-zinc-500"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleInputChange}
              className="hidden"
              data-testid="csv-file-input"
            />
            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-2 border-[#53d337] border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-body text-zinc-400">Parsing CSV...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <FileText className="w-10 h-10 text-zinc-600" />
                <p className="text-sm font-body text-zinc-300">
                  Drop your DraftKings CSV here
                </p>
                <p className="text-xs font-mono text-zinc-500">
                  or click to browse
                </p>
              </div>
            )}
          </div>

          {/* Success */}
          {result && (
            <div
              data-testid="csv-upload-success"
              className="p-3 bg-[#53d337]/5 border border-[#53d337]/20 rounded-sm"
            >
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-4 h-4 text-[#53d337]" />
                <span className="text-sm font-body font-semibold text-[#53d337]">
                  {result.count} players loaded
                </span>
              </div>
              <div className="text-xs font-mono text-zinc-400 space-y-0.5">
                <p>Columns found: {result.columns?.join(", ")}</p>
                <p>
                  Mapped: {Object.entries(result.mapped || {}).map(([k, v]) => `${k}=${v}`).join(", ")}
                </p>
              </div>
              <Button
                data-testid="csv-close-btn"
                variant="outline"
                size="sm"
                onClick={() => { setOpen(false); reset(); }}
                className="mt-3 rounded-sm border-[#53d337]/30 text-[#53d337] hover:bg-[#53d337]/10 text-xs"
              >
                Close & Start Optimizing
              </Button>
            </div>
          )}

          {/* Error */}
          {error && (
            <div
              data-testid="csv-upload-error"
              className="p-3 bg-red-500/5 border border-red-500/20 rounded-sm"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <span className="text-sm font-body text-red-400">{error}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={reset}
                className="mt-2 rounded-sm border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs"
              >
                Try Again
              </Button>
            </div>
          )}

          {/* Supported Formats */}
          <div className="text-[10px] font-mono text-zinc-600 leading-relaxed">
            Supported columns: Position, Name, ID, Salary, TeamAbbrev, Game Info, AvgPointsPerGame, Ownership.
            Also supports "Name + ID" combined column format.
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
