import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ authenticate: vi.fn(), verify: vi.fn(), sign: vi.fn(), revokedAt: vi.fn() }));
vi.mock("./_core/sdk", () => ({ sdk: { authenticateRequest: mocks.authenticate, verifySession: mocks.verify, createSessionToken: mocks.sign } }));
vi.mock("./db", () => ({ getAdminSessionsRevokedAt: mocks.revokedAt }));
import { createContext } from "./_core/context";
import { ENV } from "./_core/env";
import { COOKIE_NAME } from "../shared/const";
import { ADMIN_CODE_COOKIE, createAdminCodeToken, createAdminPasskeyToken } from "./_core/adminCode";

const owner = { id: 1, openId: ENV.ownerOpenId, name: "Owner", email: null, loginMethod: "manus", role: "admin", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
const options = (cookie = "") => ({
  req: { protocol: "https", headers: { cookie } }, res: { cookie: vi.fn(), clearCookie: vi.fn() }, info: {},
});
const context = (opts: ReturnType<typeof options>) => createContext(opts as unknown as Parameters<typeof createContext>[0]);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.authenticate.mockResolvedValue(owner);
  mocks.verify.mockResolvedValue({ openId: ENV.ownerOpenId, appId: ENV.appId, name: "Owner", issuedAt: Math.floor(Date.now() / 1000) });
  mocks.sign.mockResolvedValue("renewed-owner-token");
  mocks.revokedAt.mockResolvedValue(null);
});

describe("Sessions du propriétaire Manus sans contournement", () => {
  it.each([createAdminCodeToken, createAdminPasskeyToken])("un ancien cookie signé ne remplace jamais une connexion Manus", async generate => {
    mocks.authenticate.mockRejectedValue(new Error("No Manus session"));
    const opts = options(`${ADMIN_CODE_COOKIE}=${await generate()}`);
    expect((await context(opts)).user).toBeNull();
    expect(opts.res.clearCookie).toHaveBeenCalledWith(ADMIN_CODE_COOKIE, expect.anything());
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("renouvelle la session du propriétaire pendant 30 minutes", async () => {
    const opts = options(`${COOKIE_NAME}=valid-owner-token`);
    expect((await context(opts)).user?.openId).toBe(ENV.ownerOpenId);
    expect(mocks.sign).toHaveBeenCalledWith(ENV.ownerOpenId, { name: "Owner", expiresInMs: 30 * 60 * 1000 });
    expect(opts.res.cookie).toHaveBeenCalledWith(COOKIE_NAME, "renewed-owner-token", expect.objectContaining({ maxAge: 30 * 60 * 1000 }));
  });
  it("refuse un jeton qui ne correspond pas à l’identité propriétaire", async () => {
    mocks.verify.mockResolvedValue({ openId: "different-user", appId: ENV.appId, name: "Owner", issuedAt: 100 });
    expect((await context(options(`${COOKIE_NAME}=mismatched-token`))).user).toBeNull();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("refuse une session propriétaire d’une autre application", async () => {
    mocks.verify.mockResolvedValue({ openId: ENV.ownerOpenId, appId: "different-app", name: "Owner", issuedAt: 100 });
    expect((await context(options(`${COOKIE_NAME}=wrong-app`))).user).toBeNull();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("bloque un jeton propriétaire émis avant la révocation globale", async () => {
    mocks.verify.mockResolvedValue({ openId: ENV.ownerOpenId, appId: ENV.appId, name: "Owner", issuedAt: 100 });
    mocks.revokedAt.mockResolvedValue(new Date(200000));
    const opts = options(`${COOKIE_NAME}=revoked-token`);
    expect((await context(opts)).user).toBeNull();
    expect(opts.res.clearCookie).toHaveBeenCalledWith(COOKIE_NAME, expect.anything());
  });
  it("bloque également les anciens jetons sans date après révocation", async () => {
    mocks.verify.mockResolvedValue({ openId: ENV.ownerOpenId, appId: ENV.appId, name: "Owner" });
    mocks.revokedAt.mockResolvedValue(new Date(200000));
    expect((await context(options(`${COOKIE_NAME}=legacy-manus-token`))).user).toBeNull();
  });
  it("conserve un visiteur Manus sans lui donner une session admin", async () => {
    mocks.authenticate.mockResolvedValue({ ...owner, openId: "ordinary-user", role: "admin" });
    expect((await context(options(`${COOKIE_NAME}=visitor-token`))).user?.openId).toBe("ordinary-user");
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});
