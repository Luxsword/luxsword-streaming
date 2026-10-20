import { adminProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { getTwitchUserIdFromRequest } from "../twitch";
import { publicProcedure } from "../_core/trpc";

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
});
