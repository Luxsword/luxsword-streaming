import { SignJWT, jwtVerify } from "jose";
import { timingSafeEqual } from "node:crypto";

export const ADMIN_CODE_COOKIE = "luxsword_admin_access";
export const ADMIN_PASSKEY_CHALLENGE_COOKIE = "luxsword_admin_passkey_challenge";

function jwtSecret() {
  return new TextEncoder().encode(process.env.JWT_SECRET || "local-admin-session-secret");
}

export function verifyAdminAccessCode(candidate: string): boolean {
  const expected = process.env.ADMIN_ACCESS_CODE || "";
  const candidateBuffer = Buffer.from(candidate);
  const expectedBuffer = Buffer.from(expected);
  return expectedBuffer.length > 0 && candidateBuffer.length === expectedBuffer.length && timingSafeEqual(candidateBuffer, expectedBuffer);
}

export async function createAdminCodeToken() {
  return new SignJWT({ adminCodeAccess: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30m")
    .sign(jwtSecret());
}

export async function createAdminPasskeyToken() {
  return new SignJWT({ adminPasskeyAccess: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30m")
    .sign(jwtSecret());
}

export async function createAdminPasskeyChallengeToken(challenge: string) {
  return new SignJWT({ adminPasskeyChallenge: challenge })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(jwtSecret());
}

export async function verifyAdminPasskeyChallengeToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    return typeof payload.adminPasskeyChallenge === "string" ? payload.adminPasskeyChallenge : null;
  } catch {
    return null;
  }
}

export async function verifyAdminCodeToken(token: string): Promise<boolean> {
  return (await getAdminAccessMethod(token)) !== null;
}

export async function getAdminAccessMethod(token: string): Promise<"admin-code" | "admin-passkey" | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    if (payload.adminPasskeyAccess === true) return "admin-passkey";
    if (payload.adminCodeAccess === true) return "admin-code";
    return null;
  } catch {
    return null;
  }
}

export async function getAdminTokenIssuedAt(token: string): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    return typeof payload.iat === "number" ? payload.iat : null;
  } catch {
    return null;
  }
}
