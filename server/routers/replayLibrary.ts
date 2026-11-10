import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { getTwitchUserIdFromRequest } from "../twitch";
import { getTwitchUserConnection } from "../db";
import * as libraryDb from "../replayLibraryDb";

export const replayLibraryRouter = router({
  mine: publicProcedure.query(async ({ ctx }) => {
    const id = getTwitchUserIdFromRequest(ctx.req);
    if (!id || !await getTwitchUserConnection(id)) return { connected: false as const, entries: [] as Array<{ replayId: number; favorite: number; watchLater: number }> };
    return { connected: true as const, entries: await libraryDb.listReplayLibrary(id) };
  }),
  setFlag: publicProcedure.input(z.object({ replayId: z.number().int().positive(), field: z.enum(["favorite", "watchLater"]), value: z.boolean() })).mutation(async ({ ctx, input }) => {
    const id = getTwitchUserIdFromRequest(ctx.req);
    if (!id || !await getTwitchUserConnection(id)) throw new TRPCError({ code: "UNAUTHORIZED", message: "Reconnecte Twitch pour enregistrer ta liste personnelle." });
    if (!await libraryDb.isReplayPublic(input.replayId)) throw new TRPCError({ code: "NOT_FOUND", message: "Cette rediffusion n’est plus disponible." });
    const entry = await libraryDb.setReplayLibraryFlag(id, input.replayId, input.field, input.value);
    if (!entry) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "La sauvegarde a échoué." });
    return entry;
  }),
});
