import { adminProcedure, router } from "../_core/trpc";
import * as db from "../db";

export const twitchRouter = router({
  status: adminProcedure.query(async () => {
    const auth = await db.getTwitchChannelAuth();
    return auth ? { connected: true as const, login: auth.broadcasterLogin } : { connected: false as const, login: null };
  }),
});
