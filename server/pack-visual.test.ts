import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/components/PublicHeader", () => ({ default: () => null }));
import { PackOpening } from "../client/src/pages/Collection";

const noop = () => {};
const packUrl = "/manus-storage/lx-pack-neon-transparent_3a758952.webp";
const results = ["empty", "E", "D", "C", "B", "A", "S", "reward"] as const;

describe("Nouveau visuel du pack LX", () => {
  it.each(results)("affiche le même emballage complet pour le résultat %s", result => {
    const html = renderToStaticMarkup(createElement(PackOpening, {
      stage: "pack", result, card: null, nothingItem: null,
      onReveal: noop, onSkip: noop, onCollection: noop,
    }));
    expect(html).toContain("template-pack-stage");
    expect(html).toContain("template-pack-body");
    expect(html).toContain("template-pack-top");
    expect(readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8")).toContain(packUrl);
    expect(html).not.toContain("pack-luxsword-dore");
    expect(html).toContain('aria-label="Tirer la languette du pack de gauche à droite"');
    expect(html).toContain('aria-label="Passer l’animation"');
    expect(html).not.toContain("lucide-hand");
    expect(html).not.toContain("hand-open");
  expect(html).not.toContain("luxsword-red-katana_279770ec.webp");
  });

  it("conserve le reveal de la carte et le bouton pour passer", () => {
    const html = renderToStaticMarkup(createElement(PackOpening, {
      stage: "burst", result: "S",
      card: { id: "test", name: "Carte test", rank: "S", imageUrl: "/test-card.png" },
      nothingItem: null,
      onReveal: noop, onSkip: noop, onCollection: noop,
    }));
    expect(html).toContain('src="/test-card.png"');
    expect(html).toContain("db-reveal-s");
    expect(html).toContain("Voir ma collection");
    expect(html).toContain('aria-label="Passer l’animation"');
    expect(html).not.toContain(packUrl);
  });
});


describe("pack transparent", () => {
  it("utilise une image transparente et un cadre sans fond noir", () => {
    const source = readFileSync(new URL("../client/src/pages/Collection.tsx", import.meta.url), "utf8");
    expect(source).toContain("lx-pack-neon-transparent_3a758952.webp");
    expect(source).toContain("template-pack-stage");
    expect(source).toContain("nothing-item-card");
  });
});
