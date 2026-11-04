export type ReplayStatus = "draft" | "published";

export const videoQualityValues = ["1080p60", "1080p", "720p60", "720p", "480p"] as const;

export type VideoQuality = (typeof videoQualityValues)[number];

export type VideoSource = {
  quality: VideoQuality | "Source";
  url: string;
  key?: string | null;
};

export type AnnouncementImage = {
  url: string;
  key?: string | null;
};

export type AnnouncementVideo = {
  url: string;
  key?: string | null;
  thumbnailUrl?: string | null;
};

export type ExternalReplay =
  | { provider: "youtube"; label: "YouTube"; id: string }
  | { provider: "twitch"; label: "Twitch"; target: "video" | "channel"; id: string };

export function isSafeMediaUrl(value: string): boolean {
  return value.startsWith("/manus-storage/") || /^https:\/\//i.test(value);
}

export function getExternalReplay(url: string): ExternalReplay | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    const cleanId = (value: string | null) => value && /^[a-zA-Z0-9_-]{6,}$/i.test(value) ? value : null;

    if (host === "youtu.be") {
      const id = cleanId(parsed.pathname.split("/").filter(Boolean)[0] ?? null);
      return id ? { provider: "youtube", label: "YouTube", id } : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = cleanId(parsed.searchParams.get("v") ?? parsed.pathname.split("/").filter(Boolean).slice(-1)[0] ?? null);
      return id ? { provider: "youtube", label: "YouTube", id } : null;
    }
    if (host === "twitch.tv" || host === "m.twitch.tv") {
      const segments = parsed.pathname.split("/").filter(Boolean);
      if (segments[0] === "videos") {
        const id = cleanId(segments[1] ?? null);
        return id ? { provider: "twitch", label: "Twitch", target: "video", id } : null;
      }
      const id = cleanId(segments[0] ?? null);
      return id ? { provider: "twitch", label: "Twitch", target: "channel", id } : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function getExternalEmbedUrl(replay: ExternalReplay, parentHost: string): string {
  if (replay.provider === "youtube") return `https://www.youtube-nocookie.com/embed/${replay.id}?rel=0`;
  const parameter = replay.target === "video" ? "video" : "channel";
  return `https://player.twitch.tv/?${parameter}=${encodeURIComponent(replay.id)}&parent=${encodeURIComponent(parentHost)}&autoplay=false`;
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
      return videoQualityValues.includes(String(candidate.quality) as VideoQuality) && typeof candidate.url === "string" && isSafeMediaUrl(candidate.url);
    });
    return [fallback, ...validSources];
  } catch {
    return [fallback];
  }
}

export function getAnnouncementImages(legacyImageUrl?: string | null, storedImages?: string | null): AnnouncementImage[] {
  const fallback = legacyImageUrl && isSafeMediaUrl(legacyImageUrl) ? [{ url: legacyImageUrl }] : [];
  if (!storedImages) return fallback;
  try {
    const parsed = JSON.parse(storedImages) as unknown;
    if (!Array.isArray(parsed)) return fallback;
    const images = parsed.filter((item): item is AnnouncementImage => {
      if (!item || typeof item !== "object") return false;
      const candidate = item as Partial<AnnouncementImage>;
      return typeof candidate.url === "string" && isSafeMediaUrl(candidate.url);
    });
    return images.length ? images : fallback;
  } catch {
    return fallback;
  }
}

export function getAnnouncementVideos(storedVideos?: string | null): AnnouncementVideo[] {
  if (!storedVideos) return [];
  try {
    const parsed = JSON.parse(storedVideos) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is AnnouncementVideo => Boolean(item && typeof item === "object" && typeof (item as Partial<AnnouncementVideo>).url === "string" && isSafeMediaUrl((item as Partial<AnnouncementVideo>).url!) && (!(item as Partial<AnnouncementVideo>).thumbnailUrl || isSafeMediaUrl((item as Partial<AnnouncementVideo>).thumbnailUrl!))));
  } catch {
    return [];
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
