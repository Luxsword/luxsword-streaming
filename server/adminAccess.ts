import { ENV } from "./_core/env";

type Identity = { openId: string; loginMethod?: string | null } | null | undefined;

/** Database roles and old code/passkey sessions can never replace the owner's Manus identity. */
export function isManusOwner(user: Identity, ownerOpenId: string = ENV.ownerOpenId): boolean {
  return Boolean(ownerOpenId && user?.openId === ownerOpenId && user.openId !== "admin-code-session"
    && user.loginMethod !== "admin-code" && user.loginMethod !== "admin-passkey");
}
