import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { ADMIN_CODE_COOKIE, createAdminPasskeyChallengeToken, createAdminPasskeyToken, verifyAdminCodeToken, verifyAdminPasskeyChallengeToken } from "./_core/adminCode";
import type { TrpcContext } from "./_core/context";

function createContext(): { ctx: TrpcContext; cookies: Array<{ name: string; value: string }>; clearedCookies: string[] } {
  const cookies: Array<{ name: string; value: string }> = [];
  const clearedCookies: string[] = [];
  return {
    ctx: {
      user: null,
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: {
        cookie: (name: string, value: string) => cookies.push({ name, value }),
        clearCookie: (name: string) => clearedCookies.push(name),
      } as TrpcContext["res"],
    },
    cookies,
    clearedCookies,
  };
}

describe("auth.loginWithCode", () => {
  it("refuse un code d’accès incorrect", async () => {
    const { ctx } = createContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.auth.loginWithCode({ code: "code-invalide-test" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("accepte le code configuré et crée une session administrateur", async () => {
    const code = process.env.ADMIN_ACCESS_CODE;
    expect(code).toBeTruthy();
    expect(code).toBe("26122021");
    const { ctx, cookies } = createContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.auth.loginWithCode({ code: code! })).resolves.toEqual({ success: true });
    expect(cookies).toHaveLength(1);
    expect(cookies[0]?.name).toBe(ADMIN_CODE_COOKIE);
    expect(cookies[0]?.value.length).toBeGreaterThan(20);
  });

  it("refuse l’ancien code administrateur", async () => {
    const { ctx } = createContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.auth.loginWithCode({ code: "03011979" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("supprime la session administrateur par code lors de la déconnexion", async () => {
    const { ctx, clearedCookies } = createContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.auth.logoutCode()).resolves.toEqual({ success: true });
    expect(clearedCookies).toContain(ADMIN_CODE_COOKIE);
  });

  it("accepte uniquement un jeton passkey signé comme session administrateur", async () => {
    const token = await createAdminPasskeyToken();
    await expect(verifyAdminCodeToken(token)).resolves.toBe(true);
    await expect(verifyAdminCodeToken("jeton-invalide")).resolves.toBe(false);
  });

  it("protège le défi WebAuthn par un jeton court signé", async () => {
    const token = await createAdminPasskeyChallengeToken("challenge-test");
    await expect(verifyAdminPasskeyChallengeToken(token)).resolves.toBe("challenge-test");
    await expect(verifyAdminPasskeyChallengeToken("jeton-invalide")).resolves.toBeNull();
  });
});
