import { useCallback, useEffect, useState } from "react";
import { parseReplayProgress, replayProgressStorageKey, type ReplayProgress } from "@shared/replayProgress";
import { progressChangedEvent } from "@shared/replayLibrary";

export function useReplayProgress(slugs: string[]) {
  const [progress, setProgress] = useState<Record<string, ReplayProgress>>({});
  const slugKey = JSON.stringify(slugs);
  const refresh = useCallback(() => {
    const next: Record<string, ReplayProgress> = {};
    try { for (const slug of JSON.parse(slugKey) as string[]) { const saved = parseReplayProgress(localStorage.getItem(replayProgressStorageKey(slug))); if (saved) next[slug] = saved; } } catch { /* Storage may be blocked. */ }
    setProgress(next);
  }, [slugKey]);
  useEffect(() => {
    refresh(); for (const event of ["focus", "pageshow", "storage", progressChangedEvent]) window.addEventListener(event, refresh);
    return () => { for (const event of ["focus", "pageshow", "storage", progressChangedEvent]) window.removeEventListener(event, refresh); };
  }, [refresh]);
  return progress;
}
