import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import * as db from "./db";
import { ENV } from "./_core/env";
import { getAnnouncementImages, getExternalEmbedUrl, getExternalReplay, getVideoSources, isSafeMediaUrl, videoQualityValues } from "../shared/replays";
import { getReplayNavigation } from "../shared/replayNavigation";
import { canResumeReplayAt, formatReplayTimestamp, parseReplayProgress } from "../shared/replayProgress";
import { matchesSearch, normalizeSearchText } from "../shared/search";
import { formatReplayDuration, replayDurationFromParts, replayDurationParts } from "../shared/replayDisplay";
import { hashCommunityAuthorToken } from "./communitySecurity";
import { obviousModeration } from "./routers/community";

describe("replays administration", () => {
  it("autorise uniquement les médias HTTPS ou servis depuis le stockage interne", () => {
    expect(isSafeMediaUrl("https://cdn.example.com/replay.mp4")).toBe(true);
    expect(isSafeMediaUrl("/manus-storage/replays/video/owner/archive.mp4")).toBe(true);
    expect(isSafeMediaUrl("http://cdn.example.com/replay.mp4")).toBe(false);
    expect(isSafeMediaUrl("javascript:alert(1)")).toBe(false);
  });

  it("ne présente que les qualités réellement fournies pour la lecture et le téléchargement", () => {
    expect(getVideoSources("/manus-storage/replays/source.mp4", JSON.stringify([
      { quality: "1080p60", url: "https://cdn.example.com/replay-1080p60.mp4" },
      { quality: "720p60", url: "https://cdn.example.com/replay-720p60.mp4" },
      { quality: "720p", url: "http://cdn.example.com/replay-720.mp4" },
    ]))).toEqual([
      { quality: "Source", url: "/manus-storage/replays/source.mp4" },
      { quality: "1080p60", url: "https://cdn.example.com/replay-1080p60.mp4" },
      { quality: "720p60", url: "https://cdn.example.com/replay-720p60.mp4" },
    ]);
    expect(videoQualityValues).toEqual(["1080p60", "1080p", "720p60", "720p", "480p"]);
  });

  it("reconnaît les liens YouTube et Twitch pour les intégrer sans héberger la vidéo", () => {
    expect(getExternalReplay("https://www.youtube.com/watch?v=ssEQShTNQv8")).toEqual({ provider: "youtube", label: "YouTube", id: "ssEQShTNQv8" });
    expect(getExternalReplay("https://www.twitch.tv/videos/1234567890")).toEqual({ provider: "twitch", label: "Twitch", target: "video", id: "1234567890" });
    expect(getExternalReplay("https://example.com/replay.mp4")).toBeNull();
    const twitch = getExternalReplay("https://www.twitch.tv/videos/1234567890");
    expect(twitch && getExternalEmbedUrl(twitch, "redifs.example")).toContain("parent=redifs.example");
  });

  it("conserve uniquement les images sûres de la galerie d’annonce", () => {
    expect(getAnnouncementImages("/manus-storage/announcements/cover.webp", JSON.stringify([
      { url: "/manus-storage/announcements/one.webp", key: "announcements/one.webp" },
      { url: "https://images.example.com/two.webp" },
      { url: "javascript:alert(1)" },
    ]))).toEqual([
      { url: "/manus-storage/announcements/one.webp", key: "announcements/one.webp" },
      { url: "https://images.example.com/two.webp" },
    ]);
  });

  it("propose la rediffusion précédente et suivante selon la chronologie", () => {
    const replays = [{ slug: "nouvelle", title: "La plus récente" }, { slug: "milieu", title: "La diffusion actuelle" }, { slug: "ancienne", title: "La plus ancienne" }];
    expect(getReplayNavigation(replays, "milieu")).toEqual({ previous: replays[2], next: replays[0] });
    expect(getReplayNavigation(replays, "nouvelle")).toEqual({ previous: replays[1], next: null });
    expect(getReplayNavigation(replays, "inconnue")).toEqual({ previous: null, next: null });
  });

  it("formate et valide une position de reprise de lecture", () => {
    expect(formatReplayTimestamp(3723)).toBe("01:02:03");
    expect(canResumeReplayAt(4)).toBe(false);
    expect(canResumeReplayAt(120, 125)).toBe(false);
    expect(canResumeReplayAt(120, 600)).toBe(true);
    expect(parseReplayProgress('{"seconds":125.9,"updatedAt":1700000000000}')).toEqual({ seconds: 125, updatedAt: 1700000000000 });
    expect(parseReplayProgress('{"seconds":2}')).toBeNull();
  });

  it("compose, limite et affiche la durée d’une rediffusion", () => {
    expect(replayDurationFromParts("1", "2", "3")).toBe(3723);
    expect(replayDurationFromParts("", "", "")).toBeNull();
    expect(replayDurationFromParts("0", "90", "0")).toBe(5400);
    expect(replayDurationParts(3723)).toEqual({ hours: 1, minutes: 2, seconds: 3 });
    expect(formatReplayDuration(3723)).toBe("1 h 02 min 03 s");
    expect(formatReplayDuration(65)).toBe("1 min 05 s");
  });

  it("recherche sans tenir compte des accents, des majuscules ou des espaces superflus", () => {
    expect(normalizeSearchText("  À  LA  UNE ")).toBe("a la une");
    expect(matchesSearch("dragon ball", "Redif DLC sur Dragon Ball Xenoverse")).toBe(true);
    expect(matchesSearch("discord", "Twitch", "Communauté Discord officielle")).toBe(true);
    expect(matchesSearch("introuvable", "Dragon Ball", "YouTube")).toBe(false);
  });

  it("refuse la création d’une rediffusion à un utilisateur non administrateur", async () => {
    const ctx: TrpcContext = {
      user: { id: 12, openId: "viewer", name: "Viewer", email: null, loginMethod: "manus", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
      req: {} as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.replays.create({ title: "Diffusion du soir", description: null, thumbnailUrl: null, thumbnailKey: null, videoUrl: "https://cdn.example.com/replay.mp4", videoKey: null, videoSources: [], status: "draft" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.replays.reorder({ replayIds: [1, 2] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.playlists.create({ title: "Aventures", description: null, thumbnailUrl: null, status: "draft", isFeatured: false, replayIds: [] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.announcements.create({ title: "Information", content: "Une annonce", images: [{ url: "/manus-storage/announcements/banner.webp", key: "announcements/banner.webp" }], status: "draft", isPinned: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.community.moderate({ id: 1, status: "published" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("enregistre la carte choisie et la durée de l’objectif d’une rediffusion", async () => {
    const nextOrder = vi.spyOn(db, "getNextReplaySortOrder").mockResolvedValue(12);
    const createReplay = vi.spyOn(db, "createReplay").mockResolvedValue(321);
    const setPlaylists = vi.spyOn(db, "setReplayPlaylists").mockResolvedValue();
    const admin = appRouter.createCaller({ user: { id: 1, openId: ENV.ownerOpenId, name: "Admin", email: null, loginMethod: "test", role: "admin", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] });
    await expect(admin.replays.create({ title: "Objectif Spargu", description: null, thumbnailUrl: null, thumbnailKey: null, videoUrl: "https://cdn.example.com/replay.mp4", videoKey: null, videoSources: [], durationSeconds: 3600, collectionGoalCardKey: "B:/manus-storage/cards/spargu.png", collectionGoalMinutes: 60, status: "draft", isPinned: false, isFeatured: false, playlistIds: [] })).resolves.toMatchObject({ success: true, id: 321 });
    expect(createReplay).toHaveBeenCalledWith(expect.objectContaining({ collectionGoalCardKey: "B:/manus-storage/cards/spargu.png", collectionGoalMinutes: 60 }));
    expect(setPlaylists).toHaveBeenCalledWith(321, []);
    nextOrder.mockRestore();
    createReplay.mockRestore();
    setPlaylists.mockRestore();
  });

  it("enregistre plusieurs objectifs de cartes sur une playlist", async () => {
    const createPlaylist = vi.spyOn(db, "createPlaylist").mockResolvedValue(654);
    const setPlaylistReplays = vi.spyOn(db, "setPlaylistReplays").mockResolvedValue();
    const admin = appRouter.createCaller({ user: { id: 1, openId: ENV.ownerOpenId, name: "Admin", email: null, loginMethod: "test", role: "admin", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] });
    const goals = [{ cardKey: "B:/manus-storage/cards/spargu.png", minutes: 60 }, { cardKey: "S:/manus-storage/cards/spargu-s.png", minutes: 240 }];
    await expect(admin.playlists.create({ title: "Objectifs Xenoverse", description: null, thumbnailUrl: null, collectionGoals: goals, status: "published", isPinned: false, isFeatured: false, replayIds: [1, 2] })).resolves.toMatchObject({ success: true, id: 654 });
    expect(createPlaylist).toHaveBeenCalledWith(expect.objectContaining({ collectionGoalsJson: JSON.stringify(goals) }));
    expect(setPlaylistReplays).toHaveBeenCalledWith(654, [1, 2]);
    createPlaylist.mockRestore();
    setPlaylistReplays.mockRestore();
  });

  it("autorise l’envoi communautaire sans connexion et publie un contenu sûr", async () => {
    const ctx: TrpcContext = { user: null, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] };
    const caller = appRouter.createCaller(ctx);
    const createPost = vi.spyOn(db, "createCommunityPost").mockResolvedValue(999);
    await expect(caller.community.create({ imageUrl: "/manus-storage/community/image.webp", imageKey: "community/image.webp", caption: null })).resolves.toMatchObject({ success: true, id: 999 });
    expect(createPost).toHaveBeenCalledWith(expect.objectContaining({ authorId: 0, authorName: "Visiteur", status: "published", authorTokenHash: expect.any(String) }));
    createPost.mockRestore();
  });

  it("réserve la modification et la suppression au jeton de l’auteur", async () => {
    const ownerToken = "a".repeat(64);
    const authorHash = vi.spyOn(db, "getCommunityPostAuthorTokenHash").mockResolvedValue(hashCommunityAuthorToken(ownerToken));
    const updatePost = vi.spyOn(db, "updateCommunityPost").mockResolvedValue();
    const deletePost = vi.spyOn(db, "deleteCommunityPost").mockResolvedValue();
    const viewer = appRouter.createCaller({ user: null, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] });
    await expect(viewer.community.updateByAuthor({ postId: 17, ownerToken, caption: null })).resolves.toEqual({ success: true });
    await expect(viewer.community.deleteByAuthor({ postId: 17, ownerToken })).resolves.toEqual({ success: true });
    await expect(viewer.community.deleteByAuthor({ postId: 17, ownerToken: "b".repeat(64) })).rejects.toThrow("Tu n’es pas l’auteur");
    expect(updatePost).toHaveBeenCalledWith(17, { caption: null });
    expect(deletePost).toHaveBeenCalledTimes(1);
    authorHash.mockRestore();
    updatePost.mockRestore();
    deletePost.mockRestore();
  });

  it("détecte les insultes et les formats de spam évidents", () => {
    expect(obviousModeration("Tu es un connard")).toEqual({ blocked: true, approved: false, reason: "insult" });
    expect(obviousModeration("https://a.test https://b.test https://c.test")).toEqual({ blocked: true, approved: false, reason: "spam" });
    expect(obviousModeration("Voici mon dessin, merci pour vos retours")).toEqual({ blocked: false, approved: true, reason: null });
  });

  it("permet une réaction publique et bloque les actions de bannissement aux non-admins", async () => {
    const banned = vi.spyOn(db, "isCommunityIpBanned").mockResolvedValue(false);
    const reaction = vi.spyOn(db, "addCommunityReaction").mockResolvedValue(true);
    const viewer = appRouter.createCaller({ user: null, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] });
    await expect(viewer.community.react({ postId: 7, emoji: "🔥" })).resolves.toEqual({ success: true, added: true });
    await expect(viewer.community.banIp({ postId: 7, reason: "spam" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(banned).toHaveBeenCalled();
    expect(reaction).toHaveBeenCalled();
    banned.mockRestore();
    reaction.mockRestore();
  });

  it("transmet une durée temporaire ou permanente au bannissement admin", async () => {
    const getIpHash = vi.spyOn(db, "getCommunityPostIpHash").mockResolvedValue("hashed-ip");
    const banIp = vi.spyOn(db, "banCommunityIp").mockResolvedValue();
    const admin = appRouter.createCaller({ user: { id: 1, openId: ENV.ownerOpenId, name: "Admin", email: null, loginMethod: "test", role: "admin", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] });
    await expect(admin.community.banIp({ postId: 7, reason: "abus", durationMinutes: 15 })).resolves.toEqual({ success: true });
    await expect(admin.community.banIp({ postId: 7, reason: "abus", durationMinutes: null })).resolves.toEqual({ success: true });
    expect(banIp).toHaveBeenNthCalledWith(1, "hashed-ip", "abus", 15);
    expect(banIp).toHaveBeenNthCalledWith(2, "hashed-ip", "abus", null);
    getIpHash.mockRestore();
    banIp.mockRestore();
  });
});
