import { canResumeReplayAt, type ReplayProgress } from "./replayProgress";

export type LibraryFlags = { favorite: boolean; watchLater: boolean };
export type ReplayLibrary = Record<string, LibraryFlags>;
export const anonymousLibraryKey = "luxsword:replay-library:guest:v1";
export const libraryChangedEvent = "luxsword:library-changed";
export const progressChangedEvent = "luxsword:progress-changed";

export function parseReplayLibrary(raw: string | null): ReplayLibrary {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([key, value]) => /^\d+$/.test(key) && value && typeof value === "object").map(([key, value]) => {
      const flags = value as Record<string, unknown>;
      return [key, { favorite: flags.favorite === true, watchLater: flags.watchLater === true }];
    }));
  } catch { return {}; }
}

export function getContinueWatching<T extends { slug: string; durationSeconds?: number | null }>(replays: T[], progress: Record<string, ReplayProgress>, limit = 6) {
  return replays.filter(replay => progress[replay.slug] && canResumeReplayAt(progress[replay.slug].seconds, replay.durationSeconds ?? undefined))
    .map(replay => ({ replay, progress: progress[replay.slug] }))
    .sort((a, b) => b.progress.updatedAt - a.progress.updatedAt).slice(0, limit);
}
