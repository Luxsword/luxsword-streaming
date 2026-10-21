import { adminProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { getTwitchUserIdFromRequest } from "../twitch";
import { publicProcedure } from "../_core/trpc";
import { z } from "zod";

export const twitchRouter = router({
  status: adminProcedure.query(async () => {
    const auth = await db.getTwitchChannelAuth();
    return auth ? { connected: true as const, login: auth.broadcasterLogin } : { connected: false as const, login: null };
  }),
  userStatus: publicProcedure.query(async ({ ctx }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) return { connected: false as const, login: null };
    const connection = await db.getTwitchUserConnection(twitchUserId);
    return connection ? { connected: true as const, login: connection.twitchLogin } : { connected: false as const, login: null };
  }),
  myCollection: publicProcedure.query(async ({ ctx }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) return { inventory: {} as Record<string, number> };
    const saved = await db.getTwitchUserCollection(twitchUserId);
    try {
      const inventory = saved ? JSON.parse(saved.inventoryJson) : {};
      return { inventory: inventory && typeof inventory === "object" ? inventory as Record<string, number> : {} };
    } catch {
      return { inventory: {} as Record<string, number> };
    }
  }),
  syncCollection: publicProcedure.input(z.object({ inventory: z.record(z.string().max(180), z.number().int().min(0).max(1000000)) })).mutation(async ({ ctx, input }) => {
    const twitchUserId = getTwitchUserIdFromRequest(ctx.req);
    if (!twitchUserId) return { success: false as const };
    const connection = await db.getTwitchUserConnection(twitchUserId);
    if (!connection) return { success: false as const };
    await db.saveTwitchUserCollection({ twitchUserId, twitchLogin: connection.twitchLogin, inventory: input.inventory });
    return { success: true as const };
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
});
