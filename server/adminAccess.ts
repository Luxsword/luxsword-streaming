import { createHash } from "node:crypto";
import { SITE_OWNER_IDENTITY_SHA256 } from "./siteOwnerIdentity";

type Identity = { openId: string; loginMethod?: string | null } | null | undefined;

/** Only the verified Manus identity owns this site, regardless of deployment metadata or DB roles. */
export function isManusOwner(user: Identity, expectedOwnerOpenId?: string): boolean {
  if (!user?.openId || user.openId === "admin-code-session" || user.loginMethod === "admin-code" || user.loginMethod === "admin-passkey") return false;
  // Explicit identities are used by isolated tests. Production always uses the pinned server-only identity.
  const expectedHash = expectedOwnerOpenId === undefined
    ? SITE_OWNER_IDENTITY_SHA256
    : expectedOwnerOpenId ? createHash("sha256").update(expectedOwnerOpenId).digest("hex") : "";
  if (!/^[a-f0-9]{64}$/.test(expectedHash)) return false;
  return createHash("sha256").update(user.openId).digest("hex") === expectedHash;
}
