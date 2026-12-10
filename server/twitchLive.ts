import * as db from "./db";
import type { PublicTwitchLive } from "../shared/twitchLive";

const LIVE_IMAGE_URL = "/manus-storage/public/RejoinslelivesurTwitch_230d43e7.png";
let appToken: { value: string; expiresAt: number } | null = null;
type LiveResult = {
  live: boolean;
  created: boolean;
  status: "live" | "offline" | "unavailable";
  streamId?: string;
  announcementId?: number;
  stream: PublicTwitchLive | null;
};
let snapshot: { result: LiveResult; expiresAt: number } | null = null;
let inFlight: Promise<LiveResult> | null = null;

export function resetTwitchLiveTokenCache() {
  appToken = null;
  snapshot = null;
  inFlight = null;
}

async function getAppToken() {
  const clientId = process.env.TWITCH_CLIENT_ID ?? "";
  const clientSecret = process.env.TWITCH_CLIENT_SECRET ?? "";
  if (!clientId || !clientSecret) return null;
  if (appToken && appToken.expiresAt > Date.now() + 30_000) return appToken.value;
  const response = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    signal: AbortSignal.timeout(8_000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: "client_credentials" }),
  });
  if (!response.ok) throw new Error(`Twitch app token failed (${response.status})`);
  const payload = await response.json() as { access_token?: string; expires_in?: number };
  if (!payload.access_token || !payload.expires_in) return null;
  appToken = { value: payload.access_token, expiresAt: Date.now() + payload.expires_in * 1000 };
  return payload.access_token;
}

async function checkCurrentLive(): Promise<LiveResult> {
  const unavailable: LiveResult = { live: false, created: false, status: "unavailable", stream: null };
  try {
    const channel = await db.getTwitchChannelAuth();
    if (!channel) return unavailable;
    const token = await getAppToken();
    if (!token) return unavailable;
    const response = await fetch(`https://api.twitch.tv/helix/streams?user_id=${encodeURIComponent(channel.broadcasterUserId)}`, {
      signal: AbortSignal.timeout(8_000),
      headers: { Authorization: `Bearer ${token}`, "Client-Id": process.env.TWITCH_CLIENT_ID ?? "" },
    });
    if (!response.ok) {
      if (response.status === 401) appToken = null;
      throw new Error(`Twitch stream lookup failed (${response.status})`);
    }
    const payload = await response.json() as { data?: Array<{ id: string; title: string; game_name?: string; started_at: string }> };
    // A failed/malformed response must never be mistaken for the end of a live.
    if (!Array.isArray(payload.data)) throw new Error("Invalid Twitch streams response");
    const stream = payload.data[0];
    if (!stream) {
      await db.clearEndedTwitchHighlights();
      return { live: false, created: false, status: "offline", stream: null };
    }
    const startedAt = Date.parse(stream.started_at);
    if (!stream.id || !Number.isFinite(startedAt)) throw new Error("Invalid Twitch live metadata");
    const game = stream.game_name ? ` · ${stream.game_name}` : "";
    const saved = await db.publishTwitchLiveAnnouncement({ streamId: stream.id, startedAt: new Date(startedAt) }, {
      title: `🔴 En direct sur Twitch · ${channel.broadcasterLogin}`,
      content: `${channel.broadcasterLogin} est actuellement en live sur Twitch !${game} Rejoins le live maintenant : https://twitch.tv/${channel.broadcasterLogin}`,
      imageUrl: LIVE_IMAGE_URL,
      imageKey: "public/RejoinslelivesurTwitch_230d43e7.png",
      imageUrls: JSON.stringify([{ url: LIVE_IMAGE_URL, key: "public/RejoinslelivesurTwitch_230d43e7.png" }]),
      videoUrls: null,
      status: "published",
      isPinned: 0,
      isFeatured: 1,
      isActive: 1,
      scheduledAt: null,
    });
    if (!saved.announcementId) throw new Error("Twitch live announcement link is missing");
    await db.clearEndedTwitchHighlights(saved.announcementId);
    return {
      live: true, created: saved.created, status: "live", streamId: stream.id, announcementId: saved.announcementId,
      stream: {
        streamId: stream.id, announcementId: saved.announcementId, startedAt,
        title: stream.title, game: stream.game_name || null, login: channel.broadcasterLogin,
        url: `https://twitch.tv/${channel.broadcasterLogin}`, imageUrl: LIVE_IMAGE_URL,
      },
    };
  } catch (error) {
    console.warn("[Twitch live announcement]", error instanceof Error ? error.message : "unknown error");
    return unavailable;
  }
}

/** Request-driven refresh, single-flight per instance; uniqueness is enforced in MySQL. */
export async function announceCurrentTwitchLive(): Promise<LiveResult> {
  if (snapshot && snapshot.expiresAt > Date.now()) return { ...snapshot.result, created: false };
  if (inFlight) return inFlight;
  inFlight = checkCurrentLive().then(result => {
    snapshot = { result, expiresAt: Date.now() + (result.status === "unavailable" ? 5_000 : 30_000) };
    return result;
  }).finally(() => { inFlight = null; });
  return inFlight;
}
