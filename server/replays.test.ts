import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { getVideoSources, isSafeMediaUrl } from "../shared/replays";

describe("replays administration", () => {
  it("autorise uniquement les médias HTTPS ou servis depuis le stockage interne", () => {
    expect(isSafeMediaUrl("https://cdn.example.com/replay.mp4")).toBe(true);
    expect(isSafeMediaUrl("/manus-storage/replays/video/owner/archive.mp4")).toBe(true);
    expect(isSafeMediaUrl("http://cdn.example.com/replay.mp4")).toBe(false);
    expect(isSafeMediaUrl("javascript:alert(1)")).toBe(false);
  });

  it("ne présente que les qualités réellement fournies pour la lecture et le téléchargement", () => {
    expect(getVideoSources("/manus-storage/replays/source.mp4", JSON.stringify([
      { quality: "1080p", url: "https://cdn.example.com/replay-1080.mp4" },
      { quality: "720p", url: "http://cdn.example.com/replay-720.mp4" },
    ]))).toEqual([
      { quality: "Source", url: "/manus-storage/replays/source.mp4" },
      { quality: "1080p", url: "https://cdn.example.com/replay-1080.mp4" },
    ]);
  });

  it("refuse la création d’une rediffusion à un utilisateur non administrateur", async () => {
    const ctx: TrpcContext = {
      user: { id: 12, openId: "viewer", name: "Viewer", email: null, loginMethod: "manus", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
      req: {} as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.replays.create({ title: "Diffusion du soir", description: null, thumbnailUrl: null, thumbnailKey: null, videoUrl: "https://cdn.example.com/replay.mp4", videoKey: null, videoSources: [], status: "draft" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
