import { nanoid } from "nanoid";
import { z } from "zod";
import * as db from "../db";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { isSafeMediaUrl } from "../../shared/replays";
import { getCurrentTwitchLive } from "../twitchLive";

const optionalMediaUrl = z.string().max(2048).refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier du site.").nullable().optional();

function createSlug(title: string) {
  const base = title.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 145);
  return `${base || "playlist"}-${nanoid(7).toLowerCase()}`;
}

const collectionGoal = z.object({ cardKey: z.string().max(2048), minutes: z.number().int().min(1).max(100000) });
const playlistInput = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(3000).nullable().optional(),
  thumbnailUrl: optionalMediaUrl,
  collectionGoals: z.array(collectionGoal).max(50).default([]),
  status: z.enum(["draft", "published"]),
  isPinned: z.boolean().default(false),
  isFeatured: z.boolean(),
  replayIds: z.array(z.number().int().positive()).max(100),
});

const announcementInput = z.object({
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(1).max(3000),
  images: z.array(z.object({ url: z.string().max(2048).refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier du site."), key: z.string().max(512).nullable().optional() })).default([]),
  videos: z.array(z.object({ url: z.string().max(2048).refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier du site."), key: z.string().max(512).nullable().optional(), thumbnailUrl: z.string().max(2048).refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier du site.").nullable().optional() })).max(20).default([]),
  status: z.enum(["draft", "published"]),
  isPinned: z.boolean(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  scheduledAt: z.coerce.date().nullable().optional(),
});

export const playlistRouter = router({
  listPublished: publicProcedure.query(() => db.listPublishedPlaylists()),
  bySlug: publicProcedure.input(z.object({ slug: z.string().min(1).max(180) })).query(({ input }) => db.getPublishedPlaylistBySlug(input.slug)),
  forReplay: publicProcedure.input(z.object({ replayId: z.number().int().positive() })).query(({ input }) => db.listPlaylistsForReplay(input.replayId)),
  listAdmin: adminProcedure.query(() => db.listAllPlaylists()),
  create: adminProcedure.input(playlistInput).mutation(async ({ input }) => {
    const isPublicSelection = input.status === "published";
    const id = await db.createPlaylist({ slug: createSlug(input.title), title: input.title, description: input.description || null, thumbnailUrl: input.thumbnailUrl || null, collectionGoalsJson: input.collectionGoals.length ? JSON.stringify(input.collectionGoals) : null, status: input.status, isPinned: isPublicSelection && input.isPinned ? 1 : 0, isFeatured: isPublicSelection && input.isFeatured ? 1 : 0 });
    await db.setPlaylistReplays(id, input.replayIds);
    if (isPublicSelection && input.isPinned) await db.setContentHighlight("playlist", id, "pinned");
    else if (isPublicSelection && input.isFeatured) await db.setContentHighlight("playlist", id, "featured");
    return { success: true, id } as const;
  }),
  update: adminProcedure.input(z.object({ id: z.number().int().positive(), playlist: playlistInput })).mutation(async ({ input }) => {
    const isPublicSelection = input.playlist.status === "published";
    await db.updatePlaylist(input.id, { title: input.playlist.title, description: input.playlist.description || null, thumbnailUrl: input.playlist.thumbnailUrl || null, collectionGoalsJson: input.playlist.collectionGoals.length ? JSON.stringify(input.playlist.collectionGoals) : null, status: input.playlist.status, isPinned: isPublicSelection && input.playlist.isPinned ? 1 : 0, isFeatured: isPublicSelection && input.playlist.isFeatured ? 1 : 0 });
    await db.setPlaylistReplays(input.id, input.playlist.replayIds);
    if (isPublicSelection && input.playlist.isPinned) await db.setContentHighlight("playlist", input.id, "pinned");
    else if (isPublicSelection && input.playlist.isFeatured) await db.setContentHighlight("playlist", input.id, "featured");
    return { success: true } as const;
  }),
  reorder: adminProcedure.input(z.object({ playlistIds: z.array(z.number().int().positive()).min(1).max(500).refine(ids => new Set(ids).size === ids.length, "Chaque playlist ne peut apparaître qu’une seule fois.") })).mutation(async ({ input }) => {
    await db.setPlaylistOrder(input.playlistIds);
    return { success: true } as const;
  }),
  delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deletePlaylist(input.id);
    return { success: true } as const;
  }),
});

export const announcementRouter = router({
  listPublished: publicProcedure.query(() => db.listPublishedAnnouncements()),
  listAdmin: adminProcedure.query(() => db.listAllAnnouncements()),
  history: adminProcedure.query(() => db.listAnnouncementHistory()),
  recordHistory: adminProcedure.input(announcementInput).mutation(async ({ ctx, input }) => {
    await db.recordAnnouncementHistory({
      adminOpenId: ctx.user.openId,
      title: input.title,
      content: input.content,
      imagesJson: input.images.length ? JSON.stringify(input.images) : null,
      videosJson: input.videos.length ? JSON.stringify(input.videos) : null,
      status: input.status,
      isPinned: input.isPinned ? 1 : 0,
      isFeatured: input.isFeatured ? 1 : 0,
      isActive: input.isActive ? 1 : 0,
      scheduledAt: input.scheduledAt ?? null,
    });
    return { success: true } as const;
  }),
  create: adminProcedure.input(announcementInput).mutation(async ({ input }) => {
    const cover = input.images[0];
    const isPublicSelection = input.status === "published";
    const shouldFeature = isPublicSelection && !input.isPinned;
    const id = await db.createAnnouncement({ title: input.title, content: input.content, imageUrl: cover?.url || null, imageKey: cover?.key || null, imageUrls: input.images.length ? JSON.stringify(input.images) : null, videoUrls: input.videos.length ? JSON.stringify(input.videos) : null, status: input.status, isPinned: isPublicSelection && input.isPinned ? 1 : 0, isFeatured: shouldFeature ? 1 : 0, isActive: input.isActive ? 1 : 0, scheduledAt: input.scheduledAt ?? null });
    if (isPublicSelection && input.isPinned) await db.setContentHighlight("announcement", id, "pinned");
    else if (shouldFeature) await db.setContentHighlight("announcement", id, "featured");
    return { success: true } as const;
  }),
  update: adminProcedure.input(z.object({ id: z.number().int().positive(), announcement: announcementInput })).mutation(async ({ input }) => {
    const cover = input.announcement.images[0];
    const isPublicSelection = input.announcement.status === "published";
    const shouldFeature = isPublicSelection && !input.announcement.isPinned;
    await db.updateAnnouncement(input.id, { title: input.announcement.title, content: input.announcement.content, imageUrl: cover?.url || null, imageKey: cover?.key || null, imageUrls: input.announcement.images.length ? JSON.stringify(input.announcement.images) : null, videoUrls: input.announcement.videos.length ? JSON.stringify(input.announcement.videos) : null, status: input.announcement.status, isPinned: isPublicSelection && input.announcement.isPinned ? 1 : 0, isFeatured: shouldFeature ? 1 : 0, isActive: input.announcement.isActive ? 1 : 0, scheduledAt: input.announcement.scheduledAt ?? null });
    if (isPublicSelection && input.announcement.isPinned) await db.setContentHighlight("announcement", input.id, "pinned");
    else if (shouldFeature) await db.setContentHighlight("announcement", input.id, "featured");
    return { success: true } as const;
  }),
  delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deleteAnnouncement(input.id);
    return { success: true } as const;
  }),
});

export const featuredRouter = router({
  listPublic: publicProcedure.query(() => db.listPublicHighlights()),
  liveStatus: publicProcedure.query(async () => {
    const result = await getCurrentTwitchLive();
    return { status: result.status, stream: result.stream };
  }),
});


const collectionCard = z.object({ id: z.string().trim().min(1).max(120).optional(), name: z.string().trim().min(1).max(180), rank: z.enum(["E", "D", "C", "B", "A", "S"]), imageUrl: z.string().max(2048).refine(isSafeMediaUrl), imageKey: z.string().max(512).nullable().optional(), goalMinutes: z.number().int().min(0).max(100000).optional(), position: z.number().int().min(1).max(500).optional(), packIds: z.array(z.string().trim().min(1).max(80)).max(20).default(["default"]) });
const collectionDrop = z.object({ rank: z.enum(["empty", "E", "D", "C", "B", "A", "S"]), label: z.string().trim().min(1).max(180), rate: z.number().min(0).max(100) });
const collectionPack = z.object({ id: z.string().trim().min(1).max(80), title: z.string().trim().min(1).max(120) });
const collectionTome = z.object({ id: z.string().trim().min(1).max(80), title: z.string().trim().min(1).max(120), description: z.string().max(500).default(""), backgroundImageUrl: z.string().max(2048).refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier du site.").nullable().optional(), slots: z.number().int().min(1).max(500), cardKeys: z.array(z.string().max(2048)).max(500), cardPositions: z.record(z.string().max(2048), z.number().int().min(1).max(500)).default({}), completionReward: z.object({ name: z.string().trim().min(1).max(120), rank: z.literal("unique"), imageUrl: z.string().max(2048).refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier du site."), imageKey: z.string().max(512).nullable().optional() }).nullable().optional() });
export const collectionRouter = router({
  getConfig: publicProcedure.query(() => db.getCollectionSettings()),
  updateConfig: adminProcedure.input(z.object({ cards: z.array(collectionCard).max(500), drops: z.array(collectionDrop).max(20), packs: z.array(collectionPack).max(20).default([{ id: "default", title: "Pack principal" }]), tomes: z.array(collectionTome).max(50).default([]) })).mutation(async ({ input }) => { const total = input.drops.reduce((sum, item) => sum + item.rate, 0); if (Math.abs(total - 100) > 0.01) throw new TRPCError({ code: "BAD_REQUEST", message: `Les taux doivent totaliser 100 % (actuellement ${total.toFixed(2)} %).` }); if (input.drops.filter(item => item.rank === "empty").length !== 1) throw new TRPCError({ code: "BAD_REQUEST", message: "Ajoutez exactement une ligne pour les packs vides." }); if (!input.packs.some(pack => pack.id === "default")) throw new TRPCError({ code: "BAD_REQUEST", message: "Conservez un pack principal." }); await db.updateCollectionSettings(input.cards, input.drops, input.packs, input.tomes); return { success: true } as const; }),
});
