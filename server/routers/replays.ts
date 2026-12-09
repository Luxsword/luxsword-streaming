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
  game: z.string().trim().max(180).nullable().optional(),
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
  collectionGoalCardKey: z.string().max(2048).nullable().optional(),
  collectionGoalMinutes: z.number().int().min(0).max(100000).nullable().optional(),
  collectionGoals: z.array(z.object({ cardKey: z.string().max(2048), minutes: z.number().int().min(1).max(100000) })).max(50).default([]),
  status: z.enum(["draft", "published"]),
  isPinned: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  scheduledAt: z.coerce.date().nullable().optional(),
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
  recordView: publicProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => { await db.incrementReplayViews(input.id); return { success: true } as const; }),
  listAdmin: adminProcedure.query(() => db.listAllReplays()),
  create: adminProcedure.input(replayInput).mutation(async ({ input }) => {
    const { playlistIds, isPinned, isFeatured, collectionGoals, ...replay } = input;
    const isPublicSelection = input.status === "published";
    const shouldFeature = isPublicSelection && !isPinned;
    const sortOrder = await db.getNextReplaySortOrder();
    const replayId = await db.createReplay({
      ...replay,
      game: input.game?.trim() || null,
      slug: createSlug(input.title),
      description: input.description || null,
      thumbnailUrl: input.thumbnailUrl || null,
      thumbnailKey: input.thumbnailKey || null,
      videoKey: input.videoKey || null,
      videoSources: input.videoSources.length ? JSON.stringify(input.videoSources) : null,
      durationSeconds: input.durationSeconds || null,
      sortOrder,
      isPinned: isPublicSelection && isPinned ? 1 : 0,
      isFeatured: shouldFeature ? 1 : 0,
      publishedAt: input.status === "published" ? new Date() : null,
      scheduledAt: input.scheduledAt ?? null,
    });
    await db.setReplayPlaylists(replayId, playlistIds);
    if (isPublicSelection && isPinned) await db.setContentHighlight("replay", replayId, "pinned");
    else if (shouldFeature) await db.setContentHighlight("replay", replayId, "featured");
    return { success: true, id: replayId } as const;
  }),
  update: adminProcedure
    .input(z.object({ id: z.number().int().positive(), replay: replayInput }))
    .mutation(async ({ input }) => {
      const { playlistIds, isPinned, isFeatured, collectionGoals, ...replay } = input.replay;
      const isPublicSelection = replay.status === "published";
      const previousReplay = await db.getReplayById(input.id);
      const shouldFeature = isPublicSelection && !isPinned && (isFeatured || previousReplay?.status !== "published");
      await db.updateReplay(input.id, {
        ...replay,
        game: replay.game?.trim() || null,
        description: replay.description || null,
        thumbnailUrl: replay.thumbnailUrl || null,
        thumbnailKey: replay.thumbnailKey || null,
        videoKey: replay.videoKey || null,
        videoSources: replay.videoSources.length ? JSON.stringify(replay.videoSources) : null,
        durationSeconds: replay.durationSeconds || null,
        collectionGoalsJson: collectionGoals.length ? JSON.stringify(collectionGoals) : null,
        isPinned: isPublicSelection && isPinned ? 1 : 0,
        isFeatured: shouldFeature ? 1 : 0,
        publishedAt: replay.status === "published" ? new Date() : undefined,
        scheduledAt: replay.scheduledAt ?? null,
      });
      await db.setReplayPlaylists(input.id, playlistIds);
      if (isPublicSelection && isPinned) await db.setContentHighlight("replay", input.id, "pinned");
      else if (shouldFeature) await db.setContentHighlight("replay", input.id, "featured");
      return { success: true } as const;
    }),
  delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deleteReplay(input.id);
    return { success: true } as const;
  }),
  setFeatured: adminProcedure.input(z.object({ id: z.number().int().positive(), isFeatured: z.boolean() })).mutation(async ({ input }) => {
    if (input.isFeatured) await db.setContentHighlight("replay", input.id, "featured");
    else await db.setReplayFeatured(input.id, false);
    return { success: true } as const;
  }),
  reorder: adminProcedure.input(z.object({ replayIds: z.array(z.number().int().positive()).min(1).max(500).refine(ids => new Set(ids).size === ids.length, "Chaque rediffusion ne peut apparaître qu’une seule fois.") })).mutation(async ({ input }) => {
    await db.setReplayOrder(input.replayIds);
    return { success: true } as const;
  }),
});
