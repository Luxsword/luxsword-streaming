import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/components/PublicHeader", () => ({ default: () => null }));
import { PackOpening } from "../client/src/pages/Collection";

const noop = () => {};
const source = readFileSync(new URL("../client/src/pages/Ouverture_du_pack_LX.html", import.meta.url), "utf8");

describe("HTML original de l’ouverture du pack LX", () => {
  it("conserve la structure et les boutons du fichier fourni", () => {
    expect(source).toContain('<div class="stage" id="stage">');
    expect(source).toContain('<div class="cards" id="cards">');
    expect(source).toContain('<div class="pack" id="pack">');
    expect(source).toContain('id="tab"');
    expect(source).toContain('id="skip"');
    expect(source).toContain('id="all"');
    expect(source).toContain('Tire la languette en haut à gauche vers la droite');
    expect(source).toContain('Tout révéler');
  });

  it.each(["empty", "E", "D", "C", "B", "A", "S", "reward"])("porte les cartes du tirage %s dans l’HTML natif", result => {
    const html = renderToStaticMarkup(createElement(PackOpening, {
      stage: "pack", result: result as never, card: null, nothingItem: null,
      onReveal: noop, onSkip: noop, onCollection: noop,
    }));
    expect(html).toContain("srcDoc=");
    expect(html).toContain("Ouverture du pack LX");
    expect(html).toContain("sandbox=\"allow-scripts\"");
  });

  it("ajoute Voir ma collection sans remplacer le modèle", () => {
    const html = renderToStaticMarkup(createElement(PackOpening, {
      stage: "pack", result: "S", card: null, nothingItem: null,
      onReveal: noop, onSkip: noop, onCollection: noop,
    }));
    expect(html).toContain("pack-template-ready");
    expect(readFileSync(new URL("../client/src/pages/Collection.tsx", import.meta.url), "utf8")).toContain("Voir ma collection");
  });
});
