import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/components/PublicHeader", () => ({ default: () => null }));
import { CollectionAlbum } from "../client/src/pages/Collection";
import { ChannelsPage } from "../client/src/pages/PublicPages";

const cards = Array.from({ length: 33 }, (_, i) => ({
  id: `card-${i + 1}`,
  name: `Carte ${i + 1}`,
  rank: "B" as const,
  imageUrl: `/normal-${i + 1}.png`,
  position: i + 1,
}));
const config = {
  cards,
  packs: [{ id: "default", title: "Pack" }],
  tomes: [
    {
      id: "tome-1",
      title: "Tome 1",
      slots: 33,
      cardKeys: cards.map(card => card.id),
      completionReward: {
        name: "Surprise du Tome 1",
        rank: "unique" as const,
        imageUrl: "/reward.png",
      },
    },
  ],
};
const complete = Object.fromEntries(cards.map(card => [card.id, 1]));
const renderAlbum = (inventory: Record<string, number>) =>
  renderToStaticMarkup(
    createElement(CollectionAlbum, {
      config,
      inventory,
      onClose: () => {},
      onOpenCard: () => {},
    })
  );
const images = (html: string) =>
  Array.from(html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g), match => match[1]);

describe("Place de la récompense dans l’album", () => {
  it("ne réserve pas de première case à une récompense non obtenue", () => {
    const html = renderAlbum({ "card-1": 1 });
    expect(images(html)).toEqual(["/normal-1.png"]);
    expect(html).not.toContain("Surprise du Tome 1");
    expect(html).toContain("Récompense verrouillée");
    expect(html).toContain("1 cartes obtenues sur 33");
  });
  it("tome complété mais pack non ouvert : carte toujours absente", () => {
    const html = renderAlbum(complete);
    expect(images(html)).toHaveLength(33);
    expect(images(html)[0]).toBe("/normal-1.png");
    expect(html).not.toContain("/reward.png");
    expect(html).toContain("Récompense disponible : ouvre un pack");
    expect(html).toContain("33 cartes obtenues sur 33");
  });
  it("récompense reçue : apparaît en première position, une seule fois", () => {
    const html = renderAlbum({ ...complete, "reward-tome-1": 1 });
    const urls = images(html);
    expect(urls[0]).toBe("/reward.png");
    expect(urls[1]).toBe("/normal-1.png");
    expect(urls.filter(url => url === "/reward.png")).toHaveLength(1);
    expect(urls).toHaveLength(34);
    expect(html).toContain("33 cartes obtenues sur 33");
    expect(html).not.toContain("Récompense disponible : ouvre un pack");
  });
  it("compteur de récompense nul : pas de carte ni de case réservée", () => {
    const html = renderAlbum({ ...complete, "reward-tome-1": 0 });
    expect(images(html)).toHaveLength(33);
    expect(html).not.toContain("Surprise du Tome 1");
  });
  it("une ancienne récompense obtenue reste visible même si le tome évolue", () => {
    const html = renderAlbum({ "card-1": 1, "reward-tome-1": 1 });
    expect(images(html)).toEqual(["/reward.png", "/normal-1.png"]);
    expect(html).toContain("1 cartes obtenues sur 33");
  });
});

describe("Album sans bloc de filtres", () => {
  it("n’affiche plus les contrôles ni le panneau des filtres", () => {
    const html = renderAlbum(complete);
    expect(html).not.toMatch(/<(input|select)\b/);
    expect(html).not.toMatch(
      /Progression et filtres|Rechercher par nom|Filtrer par rang|Filtrer par statut|Tous les rangs|Réinitialiser les filtres/
    );
    expect(html.match(/<section\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('aria-label="Choisir un tome"');
    expect(html).toContain('role="progressbar"');
    expect(images(html)).toHaveLength(33);
  });
  it("affiche les cartes verrouillées et les doublons sans filtrage", () => {
    const html = renderAlbum({ "card-1": 3 });
    expect(images(html)).toEqual(["/normal-1.png"]);
    expect(html.match(/Carte à débloquer/g) ?? []).toHaveLength(32);
    expect(html).toContain("Ouvrir Carte 1, rang B, 3 exemplaires");
    expect(html).toContain("1 cartes obtenues sur 33");
  });
  it("affiche un état vide sans proposer de filtres inexistants", () => {
    const emptyConfig = {
      cards: [],
      packs: [],
      tomes: [{ id: "empty", title: "Tome vide", slots: 0, cardKeys: [] }],
    };
    const html = renderToStaticMarkup(
      createElement(CollectionAlbum, {
        config: emptyConfig,
        inventory: {},
        onClose: () => {},
        onOpenCard: () => {},
      })
    );
    expect(html).toContain("Aucune carte dans ce tome pour le moment.");
    expect(html).not.toContain("filtres");
  });
});

describe("Identité au centre de Mes chaînes", () => {
  it("utilise l’avatar de chaîne plutôt que le logo LX du site", () => {
    const html = renderToStaticMarkup(createElement(ChannelsPage));
    expect(images(html)).toEqual(["/manus-storage/MOI_ameliore_c1231eeb.webp"]);
    expect(html).toContain('alt="Logo de la chaîne Luxsword_"');
    expect(html).toContain("rounded-full object-cover");
    expect(html).not.toContain("lx-official-transparent");
    expect((html.match(/target="_blank"/g) ?? []).length).toBe(4);
  });
});
