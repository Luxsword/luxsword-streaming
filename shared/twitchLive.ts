export type PublicTwitchLive = {
  streamId: string;
  announcementId: number;
  title: string;
  game: string | null;
  login: string;
  url: string;
  imageUrl: string;
  startedAt: number;
};

export function formatLiveDuration(startedAt: number, now = Date.now()) {
  const minutes = Math.floor(Math.max(0, now - startedAt) / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${String(minutes % 60).padStart(2, "0")}` : `${minutes} min`;
}

/** Keep a bounded history, including when Twitch temporarily reports offline. */
export function addSeenLive(raw: string | null, streamId: string) {
  let seen: string[] = [];
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (Array.isArray(parsed)) seen = parsed.filter((id): id is string => typeof id === "string");
  } catch { /* Optional browser storage may contain obsolete values. */ }
  return { isNew: !seen.includes(streamId), value: JSON.stringify([...seen.filter(id => id !== streamId), streamId].slice(-50)) };
}
