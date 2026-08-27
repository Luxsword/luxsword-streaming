import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { parse } from "cookie";
import type { User } from "../../drizzle/schema";
import { ADMIN_CODE_COOKIE, verifyAdminCodeToken } from "./adminCode";
import { sdk } from "./sdk";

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
    if (token && await verifyAdminCodeToken(token)) {
      const now = new Date();
      user = {
        id: 0,
        openId: "admin-code-session",
        name: "Administrateur",
        email: null,
        loginMethod: "admin-code",
        role: "admin",
        createdAt: now,
        updatedAt: now,
        lastSignedIn: now,
      };
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
