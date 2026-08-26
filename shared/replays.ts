export type ReplayStatus = "draft" | "published";

export type VideoQuality = "1080p" | "720p" | "480p";

export type VideoSource = {
  quality: VideoQuality | "Source";
  url: string;
  key?: string | null;
};

export function isSafeMediaUrl(value: string): boolean {
  return value.startsWith("/manus-storage/") || /^https:\/\//i.test(value);
}

export function getVideoSources(videoUrl: string, storedSources?: string | null): VideoSource[] {
  const fallback: VideoSource = { quality: "Source", url: videoUrl };
  if (!storedSources) return [fallback];

  try {
    const parsed = JSON.parse(storedSources) as unknown;
    if (!Array.isArray(parsed)) return [fallback];
    const validSources = parsed.filter((source): source is VideoSource => {
      if (!source || typeof source !== "object") return false;
      const candidate = source as Partial<VideoSource>;
      return ["1080p", "720p", "480p"].includes(String(candidate.quality)) && typeof candidate.url === "string" && isSafeMediaUrl(candidate.url);
    });
    return [fallback, ...validSources];
  } catch {
    return [fallback];
  }
}

export function formatReplayDate(value: Date | null | undefined): string {
  if (!value) return "Bientôt disponible";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(value);
}
