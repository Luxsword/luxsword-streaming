export const maxReplayDurationSeconds = 7 * 24 * 60 * 60;

export type ReplayDurationParts = { hours: number; minutes: number; seconds: number };

function positiveInteger(value: string | number | null | undefined) {
  const parsed = typeof value === "number" ? value : Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

export function replayDurationFromParts(hours: string | number, minutes: string | number, seconds: string | number) {
  const total = positiveInteger(hours) * 3600 + positiveInteger(minutes) * 60 + positiveInteger(seconds);
  return total > 0 && total <= maxReplayDurationSeconds ? total : null;
}

export function replayDurationParts(durationSeconds: number | null | undefined): ReplayDurationParts {
  const total = Number.isFinite(durationSeconds) && durationSeconds && durationSeconds > 0 ? Math.floor(durationSeconds) : 0;
  return { hours: Math.floor(total / 3600), minutes: Math.floor((total % 3600) / 60), seconds: total % 60 };
}

export function formatReplayDuration(durationSeconds: number | null | undefined) {
  const { hours, minutes, seconds } = replayDurationParts(durationSeconds);
  if (!hours && !minutes && !seconds) return null;
  const parts = hours ? [`${hours} h`, `${String(minutes).padStart(2, "0")} min`] : [`${minutes} min`];
  if (seconds || !hours) parts.push(`${String(seconds).padStart(2, "0")} s`);
  return parts.join(" ");
}

export function replayWatchedStorageKey(slug: string) {
  return `luxsword.replay.watched:${slug}`;
}

export function hasWatchedReplay(slug: string) {
  return typeof window !== "undefined" && window.localStorage.getItem(replayWatchedStorageKey(slug)) === "true";
}

export function markReplayWatched(slug: string) {
  if (typeof window !== "undefined") window.localStorage.setItem(replayWatchedStorageKey(slug), "true");
}
