import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("optimisations PageSpeed et navigation", () => {
  const css = readFileSync(resolve(process.cwd(), "client/src/index.css"), "utf8");
  const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
  const home = readFileSync(resolve(process.cwd(), "client/src/pages/Home.tsx"), "utf8");

  it("utilise Dubai Medium localement pour la barre", () => {
    expect(css).toContain('font-family: "Dubai Medium"');
    expect(css).toContain("Dubai-Medium_90e3acfc.woff2");
  });

  it("conserve le zoom accessible et charge les polices sans bloquer le rendu", () => {
    expect(html).not.toContain("maximum-scale=1");
    expect(html).toContain('rel="preload" as="style"');
    expect(html).toContain("media=\"print\" onload=\"this.media='all'\"");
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
