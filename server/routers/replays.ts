import { nanoid } from "nanoid";
import { z } from "zod";
import * as db from "../db";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { isSafeMediaUrl } from "../../shared/replays";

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
    quality: z.enum(["1080p", "720p", "480p"]),
    url: mediaUrl,
    key: z.string().max(512).nullable().optional(),
  })).max(3).default([]),
  status: z.enum(["draft", "published"]),
  isFeatured: z.boolean().default(false),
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
    await db.createReplay({
      ...input,
      slug: createSlug(input.title),
      description: input.description || null,
      thumbnailUrl: input.thumbnailUrl || null,
      thumbnailKey: input.thumbnailKey || null,
      videoKey: input.videoKey || null,
      videoSources: input.videoSources.length ? JSON.stringify(input.videoSources) : null,
      isFeatured: input.isFeatured ? 1 : 0,
      publishedAt: input.status === "published" ? new Date() : null,
    });
    return { success: true } as const;
  }),
  update: adminProcedure
    .input(z.object({ id: z.number().int().positive(), replay: replayInput }))
    .mutation(async ({ input }) => {
      await db.updateReplay(input.id, {
        ...input.replay,
        description: input.replay.description || null,
        thumbnailUrl: input.replay.thumbnailUrl || null,
        thumbnailKey: input.replay.thumbnailKey || null,
        videoKey: input.replay.videoKey || null,
        videoSources: input.replay.videoSources.length ? JSON.stringify(input.replay.videoSources) : null,
        isFeatured: input.replay.isFeatured ? 1 : 0,
        publishedAt: input.replay.status === "published" ? new Date() : undefined,
      });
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
});
