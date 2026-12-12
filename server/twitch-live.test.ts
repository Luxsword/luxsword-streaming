import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ channel: vi.fn(), publish: vi.fn(), clear: vi.fn() }));
vi.mock("./db", () => ({
  getTwitchChannelAuth: mocks.channel,
  publishTwitchLiveAnnouncement: mocks.publish,
  clearEndedTwitchHighlights: mocks.clear,
}));
import { getCurrentTwitchLive, resetTwitchLiveTokenCache } from "./twitchLive";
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
});
afterEach(() => {
  expect(mocks.publish).not.toHaveBeenCalled();
  expect(mocks.clear).not.toHaveBeenCalled();
  vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
});

describe("live Twitch uniquement dans le bloc du haut", () => {
  it("n’affiche aucun bloc lorsque la chaîne est hors ligne", async () => {
    twitch({ data: [] });
    await expect(getCurrentTwitchLive()).resolves.toEqual({ status: "offline", stream: null });
  });
  it("expose l’image, le titre, le jeu et le début sans créer d’annonce", async () => {
    twitch({ data: [stream] });
    await expect(getCurrentTwitchLive()).resolves.toEqual({ status: "live", stream: {
      streamId: stream.id, startedAt: Date.parse(stream.started_at), title: stream.title,
      game: "Dragon Ball", login: "luxsword", url: "https://twitch.tv/luxsword",
      imageUrl: "/manus-storage/public/RejoinslelivesurTwitch_230d43e7.png",
    } });
  });
  it("partage la vérification entre vingt requêtes simultanées et réutilise le cache", async () => {
    const fetchMock = twitch({ data: [stream] });
    const results = await Promise.all(Array.from({ length: 20 }, () => getCurrentTwitchLive()));
    expect(results.every(result => result.status === "live")).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await getCurrentTwitchLive();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("actualise le même live après expiration du cache sans publier", async () => {
    const fetchMock = twitch({ data: [stream] }, { data: [stream] });
    await getCurrentTwitchLive();
    vi.advanceTimersByTime(31_000);
    await expect(getCurrentTwitchLive()).resolves.toMatchObject({ status: "live", stream: { streamId: stream.id } });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("détecte un nouveau live sans créer une nouvelle annonce", async () => {
    twitch({ data: [stream] }, { data: [{ ...stream, id: "stream-next", started_at: "2026-12-10T18:00:00Z" }] });
    await getCurrentTwitchLive();
    vi.advanceTimersByTime(31_000);
    await expect(getCurrentTwitchLive()).resolves.toMatchObject({ status: "live", stream: { streamId: "stream-next" } });
  });
  it("masque le bloc à la transition live vers hors ligne sans modifier les archives", async () => {
    twitch({ data: [stream] }, { data: [] });
    await getCurrentTwitchLive();
    vi.advanceTimersByTime(31_000);
    await expect(getCurrentTwitchLive()).resolves.toEqual({ status: "offline", stream: null });
  });
  it("distingue une erreur API et réessaie après cinq secondes", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ access_token: "app-token", expires_in: 3600 }))
      .mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json({ data: [stream] }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getCurrentTwitchLive()).resolves.toEqual({ status: "unavailable", stream: null });
    vi.advanceTimersByTime(6_000);
    await expect(getCurrentTwitchLive()).resolves.toMatchObject({ status: "live" });
  });
  it("ne confond pas une réponse invalide avec une fin de live", async () => {
    twitch({ invalid: true });
    await expect(getCurrentTwitchLive()).resolves.toEqual({ status: "unavailable", stream: null });
  });
  it("ne consulte pas Twitch si la chaîne n’est pas configurée", async () => {
    mocks.channel.mockResolvedValue(null);
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    await expect(getCurrentTwitchLive()).resolves.toEqual({ status: "unavailable", stream: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
