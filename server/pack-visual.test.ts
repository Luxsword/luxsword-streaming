import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { packCardRenderingStyles } from "../client/src/lib/packCardRendering";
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
    expect(source).toContain('Skip ⏭');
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

  it("conserve intégralement le modèle et ajoute le rendu net avec une vraie image de carte", () => {
    const imageUrl = "/manus-storage/replays/thumbnail/0/33_04c16545.png";
    const html = renderToStaticMarkup(createElement(PackOpening, {
      stage: "pack", result: "E",
      card: { id: "visual-fixture", name: "Yuiya début", rank: "E", imageUrl },
      nothingItem: null, onReveal: noop, onSkip: noop, onCollection: noop,
    }));
    const escapedDocument = html.match(/srcDoc="([^"]+)"/)?.[1];
    expect(escapedDocument).toBeDefined();
    const document = escapedDocument!
      .replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
    expect(document.startsWith(source)).toBe(true);
    expect(document).toContain(packCardRenderingStyles);
    expect(document).toContain(imageUrl);
    expect(document).toContain("object-fit:contain!important");
    expect(document).not.toMatch(/image-rendering:\s*(pixelated|crisp-edges)/);
  });

  it("rend l’éventail et le zoom à leur taille finale sans scale d’agrandissement permanent", () => {
    expect(packCardRenderingStyles).toContain("width: calc(var(--cw) * 1.6)");
    expect(packCardRenderingStyles).toContain(".fan .card { transform: translate(var(--x), var(--y)) rotate(var(--r)); }");
    expect(packCardRenderingStyles).toMatch(/\.big\s*\{[^}]*width: min\(80vw, 320px\);[^}]*transform: none;/);
    // Compensate centering and percentage translations so the original motion stays unchanged.
    expect(packCardRenderingStyles).toContain("margin: calc(var(--ch) * -.8) 0 0 calc(var(--cw) * -.8)");
    expect(packCardRenderingStyles).toContain("translateY(15.625%) scale(.5)");
    expect(packCardRenderingStyles).toContain("translateY(-28.75%) scale(.5625)");
  });

  it("aplatit uniquement la carte retournée à la fin de la cinématique, pas pendant le flip", () => {
    expect(source).toContain("transition:transform .7s");
    expect(source).toContain('c.classList.add("fin")');
    expect(packCardRenderingStyles).toContain(".card.flipped.fin .inner { transform: none; transform-style: flat; transition: none; }");
    expect(packCardRenderingStyles).toContain(".card.flipped.fin .back { display: none; }");
    expect(packCardRenderingStyles).not.toMatch(/^\.inner\s*\{/m);
  });
});
