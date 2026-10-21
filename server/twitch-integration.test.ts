import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const routeSource = readFileSync(new URL("./twitch.ts", import.meta.url), "utf8");
const adminSource = readFileSync(new URL("../client/src/pages/AdminCollection.tsx", import.meta.url), "utf8");

describe("Twitch VIP integration", () => {
  it("protects the broadcaster OAuth flow and requests VIP management", () => {
    expect(routeSource).toContain("/api/twitch/authorize");
    expect(routeSource).toContain("/api/twitch/callback");
    expect(routeSource).toContain("channel:manage:vips");
    expect(routeSource).toContain("user.role !== \"admin\"");
    expect(routeSource).toContain("db.saveTwitchChannelAuth");
  });

  it("supports a separate Twitch login flow for Collection visitors", () => {
    expect(routeSource).toContain("/api/twitch/login");
    expect(routeSource).toContain("TWITCH_USER_COOKIE");
    expect(routeSource).toContain("db.saveTwitchUserConnection");
    expect(routeSource).toContain("/collection?twitch=connected");
    expect(routeSource).toContain("maxAge: 365 * 24 * 60 * 60 * 1000");
    expect(routeSource).not.toContain('state, force_verify: "true" });');
  });

  it("exposes the broadcaster authorization action in Collection admin", () => {
    expect(adminSource).toContain("/api/twitch/authorize");
    expect(adminSource).toContain("Autoriser Twitch pour les VIP");
    expect(adminSource).toContain("Reconnecter Twitch");
    expect(adminSource).toContain("twitchStatus.data?.connected");
  });

  it("blocks the public Collection until Twitch is connected", () => {
    const collectionSource = readFileSync(new URL("../client/src/pages/Collection.tsx", import.meta.url), "utf8");
    expect(collectionSource).toContain("trpc.twitch.userStatus.useQuery");
    expect(collectionSource).toContain("TwitchCollectionGate");
    expect(collectionSource).toContain("/api/twitch/login");
    expect(collectionSource).toContain("Connecte Twitch pour entrer");
  });

  it("synchronise l’inventaire pour permettre les logs admin", () => {
    const collectionSource = readFileSync(new URL("../client/src/pages/Collection.tsx", import.meta.url), "utf8");
    const routerSource = readFileSync(new URL("./routers/twitch.ts", import.meta.url), "utf8");
    const adminSource = readFileSync(new URL("../client/src/pages/AdminCollection.tsx", import.meta.url), "utf8");
    expect(collectionSource).toContain("trpc.twitch.myCollection.useQuery");
    expect(collectionSource).toContain("trpc.twitch.syncCollection.useMutation");
    expect(routerSource).toContain("collectionLogs");
    expect(routerSource).toContain("saveTwitchUserCollection");
    expect(adminSource).toContain("Voir toute sa collection");
  });
});
