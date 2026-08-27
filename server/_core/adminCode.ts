import { SignJWT, jwtVerify } from "jose";
import { timingSafeEqual } from "node:crypto";

export const ADMIN_CODE_COOKIE = "luxsword_admin_access";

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
    .setExpirationTime("7d")
    .sign(jwtSecret());
}

export async function verifyAdminCodeToken(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    return payload.adminCodeAccess === true;
  } catch {
    return false;
  }
}
