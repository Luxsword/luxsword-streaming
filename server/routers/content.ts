import { nanoid } from "nanoid";
import { z } from "zod";
import * as db from "../db";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { isSafeMediaUrl } from "../../shared/replays";

const optionalMediaUrl = z.string().max(2048).refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier du site.").nullable().optional();

function createSlug(title: string) {
  const base = title.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 145);
  return `${base || "playlist"}-${nanoid(7).toLowerCase()}`;
}

const playlistInput = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(3000).nullable().optional(),
  thumbnailUrl: optionalMediaUrl,
  status: z.enum(["draft", "published"]),
  isFeatured: z.boolean(),
  replayIds: z.array(z.number().int().positive()).max(100),
});

const announcementInput = z.object({
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(1).max(3000),
  images: z.array(z.object({ url: z.string().max(2048).refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier du site."), key: z.string().max(512).nullable().optional() })).default([]),
  status: z.enum(["draft", "published"]),
  isPinned: z.boolean(),
});

export const playlistRouter = router({
  listPublished: publicProcedure.query(() => db.listPublishedPlaylists()),
  bySlug: publicProcedure.input(z.object({ slug: z.string().min(1).max(180) })).query(({ input }) => db.getPublishedPlaylistBySlug(input.slug)),
  forReplay: publicProcedure.input(z.object({ replayId: z.number().int().positive() })).query(({ input }) => db.listPlaylistsForReplay(input.replayId)),
  listAdmin: adminProcedure.query(() => db.listAllPlaylists()),
  create: adminProcedure.input(playlistInput).mutation(async ({ input }) => {
    const id = await db.createPlaylist({ slug: createSlug(input.title), title: input.title, description: input.description || null, thumbnailUrl: input.thumbnailUrl || null, status: input.status, isFeatured: input.isFeatured ? 1 : 0 });
    await db.setPlaylistReplays(id, input.replayIds);
    return { success: true, id } as const;
  }),
  update: adminProcedure.input(z.object({ id: z.number().int().positive(), playlist: playlistInput })).mutation(async ({ input }) => {
    await db.updatePlaylist(input.id, { title: input.playlist.title, description: input.playlist.description || null, thumbnailUrl: input.playlist.thumbnailUrl || null, status: input.playlist.status, isFeatured: input.playlist.isFeatured ? 1 : 0 });
    await db.setPlaylistReplays(input.id, input.playlist.replayIds);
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
  create: adminProcedure.input(announcementInput).mutation(async ({ input }) => {
    const cover = input.images[0];
    await db.createAnnouncement({ title: input.title, content: input.content, imageUrl: cover?.url || null, imageKey: cover?.key || null, imageUrls: input.images.length ? JSON.stringify(input.images) : null, status: input.status, isPinned: input.isPinned ? 1 : 0 });
    return { success: true } as const;
  }),
  update: adminProcedure.input(z.object({ id: z.number().int().positive(), announcement: announcementInput })).mutation(async ({ input }) => {
    const cover = input.announcement.images[0];
    await db.updateAnnouncement(input.id, { title: input.announcement.title, content: input.announcement.content, imageUrl: cover?.url || null, imageKey: cover?.key || null, imageUrls: input.announcement.images.length ? JSON.stringify(input.announcement.images) : null, status: input.announcement.status, isPinned: input.announcement.isPinned ? 1 : 0 });
    return { success: true } as const;
  }),
  delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deleteAnnouncement(input.id);
    return { success: true } as const;
  }),
});
