import { adminProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { getTwitchUserIdFromRequest } from "../twitch";
import { publicProcedure } from "../_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

const dailyPackLimit = 50;
const localDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date locale invalide.");

export const twitchRouter = router({
  status: adminProcedure.query(async () => {
    const auth = await db.getTwitchChannelAuth();
    return auth ? { connected: true as const, login: auth.broadcasterLogin } : { connected: false as const, login: null };
  }),
  userStatus: publicProcedure.query(async ({ ctx }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) return { connected: false as const, login: null, twitchUserId: null };
    const connection = await db.getTwitchUserConnection(twitchUserId);
    return connection
      ? { connected: true as const, login: connection.twitchLogin, twitchUserId }
      : { connected: false as const, login: null, twitchUserId: null };
  }),
  packStatus: publicProcedure.input(z.object({ localDate: localDateSchema })).query(async ({ ctx, input }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) return { connected: false as const, date: input.localDate, count: 0, limit: dailyPackLimit };
    const connection = await db.getTwitchUserConnection(twitchUserId);
    if (!connection) return { connected: false as const, date: input.localDate, count: 0, limit: dailyPackLimit };
    const status = await db.getTwitchUserPackStatus(twitchUserId, input.localDate);
    return { connected: true as const, ...status, limit: dailyPackLimit };
  }),
  claimPack: publicProcedure.input(z.object({ localDate: localDateSchema })).mutation(async ({ ctx, input }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) return { allowed: false as const, reason: "not_connected" as const, date: input.localDate, count: 0, limit: dailyPackLimit };
    const connection = await db.getTwitchUserConnection(twitchUserId);
    if (!connection) return { allowed: false as const, reason: "not_connected" as const, date: input.localDate, count: 0, limit: dailyPackLimit };
    const claimed = await db.claimTwitchUserPack({ twitchUserId, twitchLogin: connection.twitchLogin, localDate: input.localDate, limit: dailyPackLimit });
    if (claimed.allowed) await db.recordPackOpening({ twitchUserId, twitchLogin: connection.twitchLogin, localDate: input.localDate });
    return claimed.allowed ? { ...claimed, limit: dailyPackLimit } : { ...claimed, reason: "limit_reached" as const, limit: dailyPackLimit };
  }),
  myCollection: publicProcedure.query(async ({ ctx }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) return { inventory: {} as Record<string, number> };
    const connection = await db.getTwitchUserConnection(twitchUserId);
    if (!connection) return { inventory: {} as Record<string, number> };
    const saved = await db.getTwitchUserCollection(twitchUserId);
    try {
      const inventory = saved ? JSON.parse(saved.inventoryJson) : {};
      return { inventory: inventory && typeof inventory === "object" ? inventory as Record<string, number> : {} };
    } catch {
      return { inventory: {} as Record<string, number> };
    }
  }),
  syncCollection: publicProcedure.input(z.object({ inventory: z.record(z.string().max(2048), z.number().int().min(0).max(1000000)) })).mutation(async ({ ctx, input }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) return { success: false as const };
    const connection = await db.getTwitchUserConnection(twitchUserId);
    if (!connection) return { success: false as const };
    const inventory = await db.saveTwitchUserCollection({ twitchUserId, twitchLogin: connection.twitchLogin, inventory: input.inventory });
    return { success: true as const, inventory };
  }),
  claimTomeReward: publicProcedure.mutation(async ({ ctx }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) throw new TRPCError({ code: "UNAUTHORIZED", message: "Connecte ton compte Twitch pour recevoir la récompense." });
    const connection = await db.getTwitchUserConnection(twitchUserId);
    if (!connection) throw new TRPCError({ code: "UNAUTHORIZED" });
    return db.claimTwitchTomeReward({ twitchUserId, twitchLogin: connection.twitchLogin });
  }),
  collectionLogs: adminProcedure.query(async () => {
    const rows = await db.listTwitchUserCollections();
    return rows.map(row => {
      let inventory: Record<string, number> = {};
      try {
        const parsed = JSON.parse(row.inventoryJson);
        if (parsed && typeof parsed === "object") inventory = parsed as Record<string, number>;
      } catch { /* ignore malformed legacy data */ }
      return { twitchUserId: row.twitchUserId, twitchLogin: row.twitchLogin, inventory, totalCards: Object.values(inventory).reduce((sum, count) => sum + Number(count || 0), 0), updatedAt: row.updatedAt };
    });
  }),
  packOpeningStats: adminProcedure.query(() => db.getPackOpeningStats()),
});
