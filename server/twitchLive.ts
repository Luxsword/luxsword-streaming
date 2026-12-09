import * as db from "./db";

const LIVE_IMAGE_URL = "/manus-storage/public/RejoinslelivesurTwitch_230d43e7.png";
const TWITCH_API = "https://api.twitch.tv/helix";
let appToken: { value: string; expiresAt: number } | null = null;

export function resetTwitchLiveTokenCache() {
  appToken = null;
}

async function getAppToken() {
  const clientId = process.env.TWITCH_CLIENT_ID ?? "";
  const clientSecret = process.env.TWITCH_CLIENT_SECRET ?? "";
  if (!clientId || !clientSecret) return null;
  if (appToken && appToken.expiresAt > Date.now() + 30_000) return appToken.value;
  const response = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: "client_credentials" }),
  });
  if (!response.ok) throw new Error(`Twitch app token failed (${response.status})`);
  const payload = await response.json() as { access_token?: string; expires_in?: number };
  if (!payload.access_token || !payload.expires_in) return null;
  appToken = { value: payload.access_token, expiresAt: Date.now() + payload.expires_in * 1000 };
  return appToken.value;
}

export async function announceCurrentTwitchLive() {
  try {
    const channel = await db.getTwitchChannelAuth();
    if (!channel) return { live: false as const, created: false as const };
    const token = await getAppToken();
    if (!token) return { live: false as const, created: false as const };
    const response = await fetch(`${TWITCH_API}/streams?user_id=${encodeURIComponent(channel.broadcasterUserId)}`, {
      headers: { Authorization: `Bearer ${token}`, "Client-Id": process.env.TWITCH_CLIENT_ID ?? "" },
    });
    if (!response.ok) throw new Error(`Twitch stream lookup failed (${response.status})`);
    const payload = await response.json() as { data?: Array<{ id: string; title: string; game_name?: string; started_at: string }> };
    const stream = payload.data?.[0];
    if (!stream) return { live: false as const, created: false as const };
    const reserved = await db.reserveTwitchLiveAnnouncement({ streamId: stream.id, startedAt: new Date(stream.started_at) });
    if (!reserved) return { live: true as const, created: false as const, streamId: stream.id };
    const game = stream.game_name ? ` · ${stream.game_name}` : "";
    const announcementId = await db.createAnnouncement({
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
    await db.completeTwitchLiveAnnouncement(stream.id, announcementId);
    return { live: true as const, created: true as const, streamId: stream.id, announcementId };
  } catch (error) {
    console.warn("[Twitch live announcement]", error instanceof Error ? error.message : "unknown error");
    return { live: false as const, created: false as const };
  }
}
