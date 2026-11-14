import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/components/PublicHeader", () => ({ default: () => null }));
import { PackOpening } from "../client/src/pages/Collection";

const noop = () => {};
const packUrl = "/manus-storage/lx-pack-neon_615d954d.webp";
const results = ["empty", "E", "D", "C", "B", "A", "S", "reward"] as const;

describe("Nouveau visuel du pack LX", () => {
  it.each(results)("affiche le même emballage complet pour le résultat %s", result => {
    const html = renderToStaticMarkup(createElement(PackOpening, {
      stage: "pack", result, card: null,
      onReveal: noop, onSkip: noop, onCollection: noop,
    }));
    expect(html).toContain(`src="${packUrl}"`);
    expect(html).toContain('alt="Pack LX aux néons cyan, violet et or"');
    expect(html).toContain('class="block h-full w-full object-contain transition-transform duration-300"');
    expect(html).not.toContain("scale-[1.28]");
    expect(html).not.toContain("pack-luxsword-dore");
    expect(html).toContain('aria-label="Faire glisser l’épée du logo de gauche à droite"');
    expect(html).toContain('aria-label="Passer l’animation"');
    expect(html).toContain("luxsword-sword-only_8649767a.png");
  });

  it("conserve le reveal de la carte et le bouton pour passer", () => {
    const html = renderToStaticMarkup(createElement(PackOpening, {
      stage: "burst", result: "S",
      card: { id: "test", name: "Carte test", rank: "S", imageUrl: "/test-card.png" },
      onReveal: noop, onSkip: noop, onCollection: noop,
    }));
    expect(html).toContain('src="/test-card.png"');
    expect(html).toContain("db-reveal-s");
    expect(html).toContain("Voir ma collection");
    expect(html).toContain('aria-label="Passer l’animation"');
    expect(html).not.toContain(packUrl);
  });
});
