import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { ADMIN_CODE_COOKIE, createAdminPasskeyChallengeToken, createAdminPasskeyToken, verifyAdminCodeToken, verifyAdminPasskeyChallengeToken } from "./_core/adminCode";
import type { TrpcContext } from "./_core/context";

function createContext() {
  const cookies: Array<{ name: string; value: string }> = [];
  const clearedCookies: string[] = [];
  const ctx: TrpcContext = {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      cookie: (name: string, value: string) => cookies.push({ name, value }),
      clearCookie: (name: string) => clearedCookies.push(name),
    } as TrpcContext["res"],
  };
  return { ctx, cookies, clearedCookies };
}

describe("Ancien accès par code désactivé", () => {
  it("refuse un code arbitraire sans créer de session", async () => {
    const { ctx, cookies } = createContext();
    await expect(appRouter.createCaller(ctx).auth.loginWithCode({ code: "code-test" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(cookies).toHaveLength(0);
  });
  it("refuse même le code configuré : l’identité Manus reste obligatoire", async () => {
    const { ctx, cookies } = createContext();
    await expect(appRouter.createCaller(ctx).auth.loginWithCode({ code: process.env.ADMIN_ACCESS_CODE || "code-test" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(cookies).toHaveLength(0);
  });
  it("permet d’effacer l’ancienne session par code", async () => {
    const { ctx, clearedCookies } = createContext();
    await expect(appRouter.createCaller(ctx).auth.logoutCode()).resolves.toEqual({ success: true });
    expect(clearedCookies).toContain(ADMIN_CODE_COOKIE);
  });
  it("un jeton passkey peut être signé sans que cela lui donne une identité Manus", async () => {
    const token = await createAdminPasskeyToken();
    await expect(verifyAdminCodeToken(token)).resolves.toBe(true);
    await expect(verifyAdminCodeToken("jeton-invalide")).resolves.toBe(false);
    const { ctx } = createContext();
    await expect(appRouter.createCaller(ctx).auth.passkeyAuthenticationOptions()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("protège toujours le défi WebAuthn par un jeton court signé", async () => {
    const token = await createAdminPasskeyChallengeToken("challenge-test");
    await expect(verifyAdminPasskeyChallengeToken(token)).resolves.toBe("challenge-test");
    await expect(verifyAdminPasskeyChallengeToken("jeton-invalide")).resolves.toBeNull();
  });
});
