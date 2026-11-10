import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { parse } from "cookie";
import type { User } from "../../drizzle/schema";
import { COOKIE_NAME } from "../../shared/const";
import { ADMIN_CODE_COOKIE, ADMIN_PASSKEY_CHALLENGE_COOKIE } from "./adminCode";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";
import { ENV } from "./env";
import { isManusOwner } from "../adminAccess";
import * as db from "../db";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(opts: CreateExpressContextOptions): Promise<TrpcContext> {
  let user: User | null = null;
  try {
    user = await sdk.authenticateRequest(opts.req);
    if (isManusOwner(user)) {
      const cookies = parse(opts.req.headers.cookie ?? "");
      const bearer = opts.req.headers.authorization;
      const token = cookies[COOKIE_NAME] ?? (typeof bearer === "string" && bearer.startsWith("Bearer ") ? bearer.slice(7) : undefined);
      const session = await sdk.verifySession(token);
      const revokedAt = await db.getAdminSessionsRevokedAt();
      if (!session || session.openId !== user!.openId || session.appId !== ENV.appId || (revokedAt && (!session.issuedAt || session.issuedAt * 1000 <= revokedAt.getTime()))) {
        user = null;
        opts.res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(opts.req), maxAge: -1 });
      } else {
        // Owner sessions expire after inactivity. Renewal never creates a different identity.
        const refreshed = await sdk.createSessionToken(user!.openId, { name: user!.name || "Luxsword_", expiresInMs: 30 * 60 * 1000 });
        opts.res.cookie(COOKIE_NAME, refreshed, { ...getSessionCookieOptions(opts.req), maxAge: 30 * 60 * 1000 });
      }
    }
  } catch {
    // Public procedures remain accessible; errors never manufacture an admin identity.
    user = null;
  }
  // Old standalone access tokens are obsolete, even if they are cryptographically valid.
  const cookies = parse(opts.req.headers.cookie ?? "");
  if (cookies[ADMIN_CODE_COOKIE]) opts.res.clearCookie(ADMIN_CODE_COOKIE, { ...getSessionCookieOptions(opts.req), maxAge: -1 });
  if (cookies[ADMIN_PASSKEY_CHALLENGE_COOKIE] && !isManusOwner(user)) opts.res.clearCookie(ADMIN_PASSKEY_CHALLENGE_COOKIE, { ...getSessionCookieOptions(opts.req), maxAge: -1 });
  return { req: opts.req, res: opts.res, user };
}
