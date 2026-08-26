import type { ChangeEvent } from "react";
import { Loader2, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { VideoQuality } from "@shared/replays";

type QualityControlProps = {
  quality: VideoQuality;
  value: string;
  uploading: boolean;
  onFile: (event: ChangeEvent<HTMLInputElement>) => void;
  onUrl: (value: string) => void;
};

export function QualityControl({ quality, value, uploading, onFile, onUrl }: QualityControlProps) {
  return (
    <div className="border border-white/10 bg-black/20 p-3">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-xs tracking-[.12em]">{quality}</span>
        <span className={`h-1.5 w-1.5 rounded-full ${value ? "bg-white" : "bg-white/20"}`} />
      </div>
      <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-white/20 px-2 py-2 font-mono text-[9px] uppercase tracking-[.1em] transition hover:border-white/50">
        <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" onChange={onFile} />
        {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
        {uploading ? "Envoi" : "Fichier"}
      </label>
      <Input type="url" value={value} onChange={event => onUrl(event.target.value)} placeholder="URL HTTPS" className="mt-2 h-8 text-xs" />
    </div>
  );
}
