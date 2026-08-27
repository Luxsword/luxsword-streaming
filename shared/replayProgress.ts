export type ReplayProgress = {
  seconds: number;
  updatedAt: number;
};

const MINIMUM_REPLAY_POSITION = 5;
const ENDING_MARGIN = 8;

export function formatReplayTimestamp(value: number): string {
  const seconds = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return [hours, minutes, remainingSeconds].map(part => String(part).padStart(2, "0")).join(":");
}

export function canResumeReplayAt(seconds: number, duration?: number): boolean {
  if (!Number.isFinite(seconds) || seconds < MINIMUM_REPLAY_POSITION) return false;
  return !Number.isFinite(duration) || !duration || seconds < duration - ENDING_MARGIN;
}

export function parseReplayProgress(value: string | null): ReplayProgress | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<ReplayProgress>;
    const seconds = parsed.seconds;
    const updatedAt = parsed.updatedAt;
    if (!parsed || !Number.isFinite(seconds) || !canResumeReplayAt(seconds as number)) return null;
    return { seconds: Math.floor(seconds as number), updatedAt: Number.isFinite(updatedAt) ? Math.floor(updatedAt as number) : Date.now() };
  } catch {
    return null;
  }
}

export function replayProgressStorageKey(slug: string): string {
  return `luxsword:replay-progress:${slug}`;
}
