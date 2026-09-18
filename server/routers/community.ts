import { z } from "zod";
import * as db from "../db";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "../_core/trpc";

const postInput = z.object({
  imageUrl: z.string().startsWith("/manus-storage/").max(2048),
  imageKey: z.string().min(1).max(512),
  caption: z.string().trim().max(500).nullable().optional(),
});

export const communityRouter = router({
  listPublished: publicProcedure.query(() => db.listPublishedCommunityPosts()),
  listAdmin: adminProcedure.query(() => db.listAllCommunityPosts()),
  create: protectedProcedure.input(postInput).mutation(async ({ ctx, input }) => {
    const id = await db.createCommunityPost({
      authorId: ctx.user.id,
      authorName: ctx.user.name || "Membre de la communauté",
      imageUrl: input.imageUrl,
      imageKey: input.imageKey,
      caption: input.caption || null,
      status: "pending",
    });
    return { success: true, id } as const;
  }),
  moderate: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["pending", "published", "rejected"]) })).mutation(async ({ input }) => {
    await db.updateCommunityPost(input.id, { status: input.status });
    return { success: true } as const;
  }),
  delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deleteCommunityPost(input.id);
    return { success: true } as const;
  }),
});
