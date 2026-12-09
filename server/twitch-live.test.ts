import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  channel: vi.fn(),
  reserve: vi.fn(),
  create: vi.fn(),
  complete: vi.fn(),
}));

vi.mock("./db", () => ({
  getTwitchChannelAuth: mocks.channel,
  reserveTwitchLiveAnnouncement: mocks.reserve,
  createAnnouncement: mocks.create,
  completeTwitchLiveAnnouncement: mocks.complete,
}));

import { announceCurrentTwitchLive, resetTwitchLiveTokenCache } from "./twitchLive";

const livePayload = {
  data: [{ id: "stream-abc", title: "Live du soir", game_name: "Dragon Ball", started_at: "2026-12-09T18:00:00Z" }],
};

beforeEach(() => {
  vi.resetAllMocks();
  resetTwitchLiveTokenCache();
  vi.stubEnv("TWITCH_CLIENT_ID", "test-client");
  vi.stubEnv("TWITCH_CLIENT_SECRET", "test-secret");
  mocks.channel.mockResolvedValue({ broadcasterUserId: "channel-123", broadcasterLogin: "luxsword" });
  mocks.reserve.mockResolvedValue(true);
  mocks.create.mockResolvedValue(42);
  mocks.complete.mockResolvedValue(undefined);
});

describe("annonce automatique du live Twitch", () => {
  it("ne fait rien si la chaîne configurée est hors ligne", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "app-token", expires_in: 3600 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [] }), { status: 200 })));

    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ live: false, created: false });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("crée une annonce publiée avec l’image fournie pour un nouveau stream", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "app-token", expires_in: 3600 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(livePayload), { status: 200 })));

    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ live: true, created: true, streamId: "stream-abc", announcementId: 42 });
    expect(mocks.reserve).toHaveBeenCalledWith({ streamId: "stream-abc", startedAt: new Date("2026-12-09T18:00:00Z") });
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
      title: "🔴 En direct sur Twitch · luxsword",
      imageUrl: "/manus-storage/public/RejoinslelivesurTwitch_230d43e7.png",
      imageKey: "public/RejoinslelivesurTwitch_230d43e7.png",
      status: "published",
      isFeatured: 1,
      isActive: 1,
    }));
    expect(mocks.complete).toHaveBeenCalledWith("stream-abc", 42);
  });

	it("n’ajoute pas de doublon lorsque le stream a déjà été annoncé", async () => {
		mocks.reserve.mockResolvedValue(false);
		vi.stubGlobal("fetch", vi.fn()
			.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "app-token", expires_in: 3600 }), { status: 200 }))
			.mockResolvedValueOnce(new Response(JSON.stringify(livePayload), { status: 200 })));

    await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ live: true, created: false, streamId: "stream-abc" });
		expect(mocks.create).not.toHaveBeenCalled();
		expect(mocks.complete).not.toHaveBeenCalled();
	});

	it("crée une nouvelle annonce lorsqu’un nouveau live commence", async () => {
		mocks.create.mockResolvedValueOnce(42).mockResolvedValueOnce(43);
		mocks.reserve.mockResolvedValueOnce(true).mockResolvedValueOnce(true);
		vi.stubGlobal("fetch", vi.fn()
			.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "app-token", expires_in: 3600 }), { status: 200 }))
			.mockResolvedValueOnce(new Response(JSON.stringify(livePayload), { status: 200 }))
			.mockResolvedValueOnce(new Response(JSON.stringify({
				data: [{ id: "stream-next", title: "Nouveau live", game_name: "Dragon Ball", started_at: "2026-12-10T18:00:00Z" }],
			}), { status: 200 })));

		await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ live: true, created: true, streamId: "stream-abc", announcementId: 42 });
		await expect(announceCurrentTwitchLive()).resolves.toMatchObject({ live: true, created: true, streamId: "stream-next", announcementId: 43 });
		expect(mocks.create).toHaveBeenCalledTimes(2);
		expect(mocks.reserve).toHaveBeenNthCalledWith(1, { streamId: "stream-abc", startedAt: new Date("2026-12-09T18:00:00Z") });
		expect(mocks.reserve).toHaveBeenNthCalledWith(2, { streamId: "stream-next", startedAt: new Date("2026-12-10T18:00:00Z") });
		expect(mocks.complete).toHaveBeenNthCalledWith(1, "stream-abc", 42);
		expect(mocks.complete).toHaveBeenNthCalledWith(2, "stream-next", 43);
	});
});
