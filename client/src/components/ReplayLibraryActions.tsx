import { Bookmark, Heart } from "lucide-react";
import type { LibraryFlags } from "@shared/replayLibrary";

type Props = { replayId: number; flags?: LibraryFlags; disabled?: boolean; onSetFlag: (id: number, field: keyof LibraryFlags, value: boolean) => void; };
export default function ReplayLibraryActions({ replayId, flags, disabled, onSetFlag }: Props) {
  return <div className="mt-3 flex flex-wrap gap-2" aria-label="Listes personnelles">
    <button type="button" aria-pressed={Boolean(flags?.favorite)} disabled={disabled} onClick={() => onSetFlag(replayId, "favorite", !flags?.favorite)} className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-xs transition disabled:opacity-40 ${flags?.favorite ? "border-rose-300/50 bg-rose-950/30 text-rose-200" : "border-white/20 text-zinc-300 hover:border-white"}`}><Heart className={`h-3.5 w-3.5 ${flags?.favorite ? "fill-current" : ""}`} />{flags?.favorite ? "En favoris" : "Favori"}</button>
    <button type="button" aria-pressed={Boolean(flags?.watchLater)} disabled={disabled} onClick={() => onSetFlag(replayId, "watchLater", !flags?.watchLater)} className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-xs transition disabled:opacity-40 ${flags?.watchLater ? "border-amber-200/50 bg-amber-950/30 text-amber-200" : "border-white/20 text-zinc-300 hover:border-white"}`}><Bookmark className={`h-3.5 w-3.5 ${flags?.watchLater ? "fill-current" : ""}`} />{flags?.watchLater ? "Dans ma liste" : "À regarder plus tard"}</button>
  </div>;
}
