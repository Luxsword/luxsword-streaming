import { describe, expect, it, vi } from "vitest";
import { isManusOwner } from "./adminAccess";
import { appRouter } from "./routers";
import { ENV } from "./_core/env";
import * as db from "./db";
import type { TrpcContext } from "./_core/context";

const user = (openId: string, loginMethod = "manus", role: "admin" | "user" = "admin") => ({
  id: 1, openId, loginMethod, role, name: "Test", email: null,
  createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
});
const callerFor = (identity: TrpcContext["user"]) => appRouter.createCaller({
  user: identity, req: { headers: {}, protocol: "https" } as TrpcContext["req"],
  res: { cookie: vi.fn(), clearCookie: vi.fn() } as unknown as TrpcContext["res"],
});

describe("Administration réservée au compte Manus propriétaire", () => {
  it("autorise l’identité exacte du propriétaire, indépendamment du rôle en base", () => {
    expect(isManusOwner(user("owner", "manus", "user"), "owner")).toBe(true);
  });
  it("le compte vérifié reste propriétaire même si les métadonnées de déploiement changent", () => {
    const verifiedOwner = ENV.ownerOpenId;
    try {
      ENV.ownerOpenId = "deployment-metadata-not-the-site-owner";
      expect(isManusOwner(user(verifiedOwner))).toBe(true);
      expect(isManusOwner(user(ENV.ownerOpenId))).toBe(false);
      ENV.ownerOpenId = "";
      expect(isManusOwner(user(verifiedOwner))).toBe(true);
    } finally { ENV.ownerOpenId = verifiedOwner; }
  });
  it("refuse une autre identité même avec le rôle admin", () => {
    expect(isManusOwner(user("other"), "owner")).toBe(false);
  });
  it("ne s’ouvre jamais si le propriétaire n’est pas configuré", () => {
    expect(isManusOwner(user(""), "")).toBe(false);
    expect(isManusOwner(null, "owner")).toBe(false);
  });
  it("refuse les anciennes identités par code ou passkey", () => {
    expect(isManusOwner(user("admin-code-session"), "admin-code-session")).toBe(false);
    expect(isManusOwner(user("owner", "admin-code"), "owner")).toBe(false);
    expect(isManusOwner(user("owner", "admin-passkey"), "owner")).toBe(false);
  });
  it.each([null, user("another-manus-account"), user("admin-code-session", "admin-code"), user("admin-code-session", "admin-passkey")])("bloque les procédures sensibles pour une identité non autorisée", async identity => {
    const caller = callerFor(identity);
    await expect(caller.stats.replayOverview()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.collection.updateConfig({ cards: [], drops: [{ rank: "empty", label: "Vide", rate: 100 }], packs: [{ id: "default", title: "Principal" }], tomes: [] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.auth.passkeyList()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.auth.passkeyAuthenticationOptions()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.auth.passkeyAuthenticationVerify({ response: {} })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("expose isOwner uniquement pour le vrai compte Manus", async () => {
    expect((await callerFor(user(ENV.ownerOpenId)).auth.me())?.isOwner).toBe(true);
    expect((await callerFor(user("another-manus-account")).auth.me())?.isOwner).toBe(false);
    expect((await callerFor(user("admin-code-session")).auth.me())?.isOwner).toBe(false);
  });
  it("autorise les opérations admin du propriétaire", async () => {
    const spy = vi.spyOn(db, "getAdminReplayStats").mockResolvedValue({ test: true } as never);
    try {
      await expect(callerFor(user(ENV.ownerOpenId)).stats.replayOverview()).resolves.toEqual({ test: true });
    } finally { spy.mockRestore(); }
  });
});
