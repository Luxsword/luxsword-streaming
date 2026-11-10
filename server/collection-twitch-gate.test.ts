import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ status: vi.fn(), collection: vi.fn(), config: vi.fn(), auth: vi.fn() }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: mocks.auth }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
    twitch: {
      userStatus: { useQuery: mocks.status },
      myCollection: { useQuery: mocks.collection },
      packStatus: { useQuery: () => ({ data: { count: 0 } }) },
      claimPack: { useMutation: () => ({}) },
      claimTomeReward: { useMutation: () => ({}) },
      syncCollection: { useMutation: () => ({}) },
    },
    collection: { getConfig: { useQuery: mocks.config } },
    replays: { listPublished: { useQuery: () => ({ data: [] }) } },
    playlists: { listPublished: { useQuery: () => ({ data: [] }) } },
  },
}));
import CollectionPage from "../client/src/pages/Collection";
import CollectionProfile from "../client/src/pages/CollectionProfile";

const config = {
  cards: [{ id: "hero", name: "Carte privée", rank: "S", imageUrl: "/private.png" }],
  drops: [{ rank: "empty", label: "Vide", rate: 100 }],
  packs: [{ id: "default", title: "Principal" }],
  tomes: [{ id: "tome-1", title: "Tome 1", slots: 1, cardKeys: ["hero"] }],
};
const render = (page: typeof CollectionPage) => renderToStaticMarkup(
  createElement(Router, { ssrPath: page === CollectionProfile ? "/collection/profil" : "/collection" }, createElement(page)),
);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockReturnValue({ user: null });
  mocks.status.mockReturnValue({ data: { connected: false, login: null }, isLoading: false, isError: false });
  // Even cached inventory/config must remain invisible behind the Twitch gate.
  mocks.collection.mockReturnValue({ data: { inventory: { hero: 2 } }, isLoading: false });
  mocks.config.mockReturnValue({ data: config, isLoading: false });
});

describe.each([
  ["Collection", CollectionPage],
  ["Profil Collection", CollectionProfile],
] as const)("Gate SSR %s", (_name, page) => {
  it.each([
    ["anonyme", null],
    ["Manus", { loginMethod: "manus", isOwner: false }],
    ["propriétaire Manus", { loginMethod: "manus", isOwner: true }],
  ] as const)("ne contourne pas Twitch pour %s", (_label, user) => {
    mocks.auth.mockReturnValue({ user });
    const html = render(page);
    expect(html).toContain("Accès Twitch uniquement");
    expect(html).toContain("Se connecter avec Twitch");
    expect(html).toContain('href="/api/twitch/login"');
    expect(html).not.toContain("Manus");
    expect(html).not.toContain('href="/api/oauth');
    expect(html).toContain("#9146FF");
    expect(html).not.toContain("Carte privée");
    expect(html).not.toContain("Cartes uniques");
    expect(html).not.toContain("Ouvrir un pack");
    expect(html).not.toContain("oauth/login");
    expect(mocks.collection).toHaveBeenCalledWith(undefined, { enabled: false });
  });

  it("reste fermé en cas d’erreur malgré un ancien statut connecté en cache", () => {
    mocks.status.mockReturnValue({ data: { connected: true, login: "cached_login" }, isLoading: false, isError: true });
    const html = render(page);
    expect(html).toContain("Accès Twitch uniquement");
    expect(html).not.toContain("Carte privée");
    expect(mocks.collection).toHaveBeenCalledWith(undefined, { enabled: false });
  });

  it("attend la vérification Twitch sans afficher les données de Collection", () => {
    mocks.status.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    const html = render(page);
    expect(html).toContain("Vérification de ta connexion Twitch");
    expect(html).not.toContain("Carte privée");
    expect(html).not.toContain("Ouvrir un pack");
  });

  it("affiche le gate immédiatement même si le profil ou la configuration charge encore", () => {
    mocks.collection.mockReturnValue({ data: undefined, isLoading: true });
    mocks.config.mockReturnValue({ data: undefined, isLoading: true });
    expect(render(page)).toContain("Accès Twitch uniquement");
  });

  it("ouvre la page pour une connexion Twitch sans session Manus", () => {
    mocks.status.mockReturnValue({ data: { connected: true, login: "twitch_viewer" }, isLoading: false, isError: false });
    const html = render(page);
    expect(html).not.toContain("Accès Twitch uniquement");
    expect(html).toContain(page === CollectionProfile ? "@twitch_viewer" : "Ta collection");
    expect(mocks.collection).toHaveBeenCalledWith(undefined, { enabled: true });
  });
});
