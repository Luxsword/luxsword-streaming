import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("optimisations PageSpeed et navigation", () => {
  const css = readFileSync(resolve(process.cwd(), "client/src/index.css"), "utf8");
  const fonts = readFileSync(resolve(process.cwd(), "client/src/fonts.css"), "utf8");
  const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
  const home = readFileSync(resolve(process.cwd(), "client/src/pages/Home.tsx"), "utf8");

  it("utilise Dubai Medium localement pour la barre", () => {
    expect(css).toContain('font-family: "Dubai Medium"');
    expect(fonts).toContain('/fonts/dubai-medium.woff2');
    expect(existsSync(resolve(process.cwd(), 'client/public/fonts/dubai-medium.woff2'))).toBe(true);
  });

  it("conserve le zoom accessible et charge les polices sans bloquer le rendu", () => {
    expect(html).not.toContain("maximum-scale=1");
    expect(css).toContain('@import "./fonts.css"');
    expect(html).toContain('rel="preload" as="font" type="font/woff2"');
    expect(fonts).toContain('font-display: swap');
    expect(html + css + fonts).not.toContain('fonts.googleapis.com');
  });

  it("déclare les recherches et variantes de marque Luxsword pour le référencement", () => {
    expect(html).toContain('name="keywords"');
    for (const keyword of ["Luxsword", "luxsword", "Luxsword streaming", "luxsword streaming", "luxsword stream"]) {
      expect(html).toContain(keyword);
    }
    expect(html).toContain('property="og:title"');
    expect(html).toContain('name="twitter:card"');
  });

  it("inclut la vérification Google Search Console", () => {
    expect(html).toContain('name="google-site-verification"');
    expect(html).toContain("iQzVdw-v3y19XAhp602CwI5DVwWfjMC27IQtcBHw-_s");
  });

  it("déclare Luxsword Streaming comme nom officiel du site", () => {
    expect(html).toContain("<title>Luxsword Streaming</title>");
    expect(html).toContain('property="og:site_name" content="Luxsword Streaming"');
    expect(html).toContain('"@type":"WebSite"');
    expect(html).toContain('"name":"Luxsword Streaming"');
  });

  it("diffère les images hors écran de l’accueil", () => {
    expect(home).toContain('fetchPriority="high"');
    expect(home).toContain('decoding="async"');
    expect(home).toContain('loading="lazy"');
  });
});
