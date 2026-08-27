import { nanoid } from "nanoid";
import { z } from "zod";
import * as db from "../db";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { isSafeMediaUrl, videoQualityValues } from "../../shared/replays";
import { maxReplayDurationSeconds } from "../../shared/replayDisplay";

const mediaUrl = z
  .string()
  .max(2048)
  .refine(isSafeMediaUrl, "Utilisez une URL HTTPS ou un fichier envoyé sur le site.");

const replayInput = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(5000).nullable().optional(),
  thumbnailUrl: mediaUrl.nullable().optional(),
  thumbnailKey: z.string().max(512).nullable().optional(),
  videoUrl: mediaUrl,
  videoKey: z.string().max(512).nullable().optional(),
  videoSources: z.array(z.object({
    quality: z.enum(videoQualityValues),
    url: mediaUrl,
    key: z.string().max(512).nullable().optional(),
  })).max(videoQualityValues.length).default([]),
  durationSeconds: z.number().int().min(1).max(maxReplayDurationSeconds).nullable().optional(),
  status: z.enum(["draft", "published"]),
  isFeatured: z.boolean().default(false),
  playlistIds: z.array(z.number().int().positive()).max(100).default([]),
});

function createSlug(title: string) {
  const base = title
    .toLocaleLowerCase("fr-FR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 145);
  return `${base || "rediffusion"}-${nanoid(7).toLowerCase()}`;
}

export const replayRouter = router({
  listPublished: publicProcedure.query(() => db.listPublishedReplays()),
  listFeatured: publicProcedure.query(() => db.listFeaturedReplays()),
  bySlug: publicProcedure.input(z.object({ slug: z.string().min(1).max(180) })).query(({ input }) => db.getPublishedReplayBySlug(input.slug)),
  listAdmin: adminProcedure.query(() => db.listAllReplays()),
  create: adminProcedure.input(replayInput).mutation(async ({ input }) => {
    const { playlistIds, ...replay } = input;
    const sortOrder = await db.getNextReplaySortOrder();
    const replayId = await db.createReplay({
      ...replay,
      slug: createSlug(input.title),
      description: input.description || null,
      thumbnailUrl: input.thumbnailUrl || null,
      thumbnailKey: input.thumbnailKey || null,
      videoKey: input.videoKey || null,
      videoSources: input.videoSources.length ? JSON.stringify(input.videoSources) : null,
      durationSeconds: input.durationSeconds || null,
      sortOrder,
      isFeatured: input.isFeatured ? 1 : 0,
      publishedAt: input.status === "published" ? new Date() : null,
    });
    await db.setReplayPlaylists(replayId, playlistIds);
    return { success: true, id: replayId } as const;
  }),
  update: adminProcedure
    .input(z.object({ id: z.number().int().positive(), replay: replayInput }))
    .mutation(async ({ input }) => {
      const { playlistIds, ...replay } = input.replay;
      await db.updateReplay(input.id, {
        ...replay,
        description: replay.description || null,
        thumbnailUrl: replay.thumbnailUrl || null,
        thumbnailKey: replay.thumbnailKey || null,
        videoKey: replay.videoKey || null,
        videoSources: replay.videoSources.length ? JSON.stringify(replay.videoSources) : null,
        durationSeconds: replay.durationSeconds || null,
        isFeatured: replay.isFeatured ? 1 : 0,
        publishedAt: replay.status === "published" ? new Date() : undefined,
      });
      await db.setReplayPlaylists(input.id, playlistIds);
      return { success: true } as const;
    }),
  delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deleteReplay(input.id);
    return { success: true } as const;
  }),
  setFeatured: adminProcedure.input(z.object({ id: z.number().int().positive(), isFeatured: z.boolean() })).mutation(async ({ input }) => {
    await db.setReplayFeatured(input.id, input.isFeatured);
    return { success: true } as const;
  }),
  reorder: adminProcedure.input(z.object({ replayIds: z.array(z.number().int().positive()).min(1).max(500).refine(ids => new Set(ids).size === ids.length, "Chaque rediffusion ne peut apparaître qu’une seule fois.") })).mutation(async ({ input }) => {
    await db.setReplayOrder(input.replayIds);
    return { success: true } as const;
  }),
});
