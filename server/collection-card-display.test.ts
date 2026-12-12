import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/PublicHeader", () => ({ default: () => null }));
import { ImageSlot } from "../client/src/pages/Collection";

const card = {
  id: "card-display-fixture",
  name: "Yuiya début",
  rank: "E" as const,
  imageUrl: "/manus-storage/replays/thumbnail/0/33_04c16545.png",
};
const noop = () => {};
const visibleText = (html: string) => html.replace(/<[^>]*>/g, "");

describe("cartes de Toute ta collection", () => {
  it.each(["authentic", "rank"] as const)(
    "retire exemplaires et doublons du rendu visible en mode %s",
    displayMode => {
      for (const count of [1, 3]) {
        const html = renderToStaticMarkup(
          createElement(ImageSlot, {
            card,
            count,
            displayMode,
            onOpen: noop,
          })
        );
        expect(html).toContain(card.imageUrl);
        expect(html).toContain("object-contain");
        expect(visibleText(html)).not.toMatch(/exemplaire|doublon|×/i);
        if (displayMode === "rank")
          expect(visibleText(html)).toContain("Rang E");
        else expect(visibleText(html).trim()).toBe("");
      }
    }
  );

  it("applique aussi ce rendu à la récompense unique", () => {
    const html = renderToStaticMarkup(
      createElement(ImageSlot, {
        card: { ...card, name: "Récompense Tome 1", rank: "unique" },
        count: 2,
        displayMode: "rank",
        onOpen: noop,
      })
    );
    expect(visibleText(html)).toContain("Unique");
    expect(visibleText(html)).not.toMatch(/exemplaire|doublon|×/i);
  });

  it("conserve le verrouillage d’une carte non obtenue", () => {
    const html = renderToStaticMarkup(
      createElement(ImageSlot, {
        card,
        count: 0,
        displayMode: "authentic",
        onOpen: noop,
      })
    );
    expect(visibleText(html)).toContain("Carte à débloquer");
    expect(visibleText(html)).toContain(card.name);
    expect(html).not.toContain("<img");
  });
});
