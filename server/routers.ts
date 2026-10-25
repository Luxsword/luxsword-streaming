import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { ADMIN_CODE_COOKIE, createAdminCodeToken, verifyAdminAccessCode } from "./_core/adminCode";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { announcementRouter, collectionRouter, featuredRouter, playlistRouter } from "./routers/content";
import { communityRouter } from "./routers/community";
import { replayRouter } from "./routers/replays";
import { twitchRouter } from "./routers/twitch";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
    loginWithCode: publicProcedure.input(z.object({ code: z.string().min(1).max(256) })).mutation(async ({ ctx, input }) => {
      if (!verifyAdminAccessCode(input.code)) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Code d’accès incorrect." });
      }
      const cookieOptions = getSessionCookieOptions(ctx.req);
      const token = await createAdminCodeToken();
      ctx.res.cookie(ADMIN_CODE_COOKIE, token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
      return { success: true } as const;
    }),
    logoutCode: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(ADMIN_CODE_COOKIE, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  replays: replayRouter,
  playlists: playlistRouter,
  announcements: announcementRouter,
  community: communityRouter,
  collection: collectionRouter,
  featured: featuredRouter,
  twitch: twitchRouter,
  stats: router({
    replayOverview: adminProcedure.query(() => db.getAdminReplayStats()),
  }),
});

export type AppRouter = typeof appRouter;
