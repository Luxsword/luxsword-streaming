import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { parse } from "cookie";
import type { User } from "../../drizzle/schema";
import { ADMIN_CODE_COOKIE, createAdminCodeToken, createAdminPasskeyToken, getAdminAccessMethod, getAdminTokenIssuedAt } from "./adminCode";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";
import * as db from "../db";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch (error) {
    // Authentication is optional for public procedures.
    user = null;
  }

  if (!user) {
    const token = parse(opts.req.headers.cookie ?? "")[ADMIN_CODE_COOKIE];
    const accessMethod = token ? await getAdminAccessMethod(token) : null;
    const issuedAt = token ? await getAdminTokenIssuedAt(token) : null;
    const revokedAt = accessMethod ? await db.getAdminSessionsRevokedAt() : null;
    const revoked = Boolean(revokedAt && issuedAt && issuedAt * 1000 <= revokedAt.getTime());
    if (accessMethod && !revoked) {
      const now = new Date();
      user = {
        id: 0,
        openId: "admin-code-session",
        name: "Administrateur",
        email: null,
        loginMethod: accessMethod,
        role: "admin",
        createdAt: now,
        updatedAt: now,
        lastSignedIn: now,
      };
      const refreshedToken = accessMethod === "admin-passkey" ? await createAdminPasskeyToken() : await createAdminCodeToken();
      opts.res.cookie(ADMIN_CODE_COOKIE, refreshedToken, { ...getSessionCookieOptions(opts.req), maxAge: 30 * 60 * 1000 });
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
