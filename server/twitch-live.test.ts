import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ channel: vi.fn(), publish: vi.fn(), clear: vi.fn() }));
vi.mock("./db", () => ({
  getTwitchChannelAuth: mocks.channel,
  publishTwitchLiveAnnouncement: mocks.publish,
  clearEndedTwitchHighlights: mocks.clear,
}));
import { announceCurrentTwitchLive, resetTwitchLiveTokenCache } from "./twitchLive";
const stream = { id: "stream-abc", title: "Live du soir", game_name: "Dragon Ball", started_at: "2026-12-09T18:00:00Z" };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
function twitch(...payloads: unknown[]) {
  const fetchMock = vi.fn().mockResolvedValueOnce(json({ access_token: "app-token", expires_in: 3600 }));
  payloads.forEach(data => fetchMock.mockResolvedValueOnce(json(data)));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
beforeEach(() => {
  vi.resetAllMocks();
  resetTwitchLiveTokenCache();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T19:00:00Z"));
  vi.stubEnv("TWITCH_CLIENT_ID", "test-client");
  vi.stubEnv("TWITCH_CLIENT_SECRET", "test-secret");
  mocks.channel.mockResolvedValue({ broadcasterUserId: "channel-123", broadcasterLogin: "luxsword" });
  mocks.publish.mockResolvedValue({ created: true, announcementId: 42 });
  mocks.clear.mockResolvedValue(undefined);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("cycle de vie des annonces Twitch", () => {
  it("retire les annonces terminées de la sélection sans en recréer hors ligne", async () => {
    twitch({ data: [] });
    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ status: "offline", live: false, created: false, stream: null });
    expect(mocks.clear).toHaveBeenCalledWith();
    expect(mocks.publish).not.toHaveBeenCalled();
  });
  it("crée l’annonce avec la photo fournie et expose le début du live en UTC", async () => {
    twitch({ data: [stream] });
    const result = await announceCurrentTwitchLive();
    expect(result).toMatchObject({ live: true, created: true, announcementId: 42, stream: { streamId: stream.id, announcementId: 42, startedAt: Date.parse(stream.started_at), url: "https://twitch.tv/luxsword" } });
    expect(mocks.publish).toHaveBeenCalledWith({ streamId: stream.id, startedAt: new Date(stream.started_at) }, expect.objectContaining({ imageKey: "public/RejoinslelivesurTwitch_230d43e7.png", isFeatured: 1, status: "published", isActive: 1 }));
    expect(mocks.clear).toHaveBeenCalledWith(42);
  });
  it("partage la vérification entre les requêtes simultanées", async () => {
    const fetchMock = twitch({ data: [stream] });
    const results = await Promise.all(Array.from({ length: 20 }, () => announceCurrentTwitchLive()));
    expect(results.every(result => result.live)).toBe(true);
    expect(mocks.publish).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ created: false });
    expect(mocks.publish).toHaveBeenCalledTimes(1);
  });
  it("ne recrée pas l’annonce du même stream après expiration du cache", async () => {
    mocks.publish.mockResolvedValueOnce({ created: true, announcementId: 42 }).mockResolvedValueOnce({ created: false, announcementId: 42 });
    twitch({ data: [stream] }, { data: [stream] });
    await announceCurrentTwitchLive();
    vi.advanceTimersByTime(31_000);
    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ live: true, created: false, announcementId: 42 });
  });
  it("crée une nouvelle annonce pour un nouveau live", async () => {
    mocks.publish.mockResolvedValueOnce({ created: true, announcementId: 42 }).mockResolvedValueOnce({ created: true, announcementId: 43 });
    twitch({ data: [stream] }, { data: [{ ...stream, id: "stream-next", started_at: "2026-12-10T18:00:00Z" }] });
    await announceCurrentTwitchLive();
    vi.advanceTimersByTime(31_000);
    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ created: true, streamId: "stream-next", announcementId: 43 });
    expect(mocks.clear).toHaveBeenLastCalledWith(43);
  });
  it("retire la mise en avant à la transition live vers hors ligne", async () => {
    twitch({ data: [stream] }, { data: [] });
    await announceCurrentTwitchLive();
    vi.advanceTimersByTime(31_000);
    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ status: "offline", stream: null });
    expect(mocks.clear).toHaveBeenLastCalledWith();
  });
  it("ne retire pas l’annonce en cas d’erreur de l’API Twitch", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(json({ access_token: "app-token", expires_in: 3600 })).mockResolvedValueOnce(json({}, 503)));
    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ status: "unavailable" });
    expect(mocks.clear).not.toHaveBeenCalled();
  });
  it("ne confond pas une réponse invalide avec une fin de live", async () => {
    twitch({ invalid: true });
    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ status: "unavailable" });
    expect(mocks.clear).not.toHaveBeenCalled();
  });
  it("ne publie rien si la chaîne Twitch n’est pas configurée", async () => {
    mocks.channel.mockResolvedValue(null);
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ status: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
