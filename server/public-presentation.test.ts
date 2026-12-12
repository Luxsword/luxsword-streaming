import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (path: string) => readFileSync(new URL(`../client/src/${path}`, import.meta.url), "utf8");

// Static presentation contracts complement the real keyboard/browser checks.
describe("fusion sélective de la présentation publique", () => {
  it("ajoute les deux accès directs sans changer le logo de l’accueil", () => {
    const home = source("pages/Home.tsx");
    expect(home).toMatch(/href="\/rediffusions"[^>]*>[\s\S]*?Voir les rediffusions/);
    expect(home).toMatch(/href="\/collection"[^>]*>[\s\S]*?Ma collection/);
    expect(home).not.toContain("Les nouveaux lives, rediffusions et annonces");
    expect(home).not.toContain("var(--signal)");
  });

  it("rend les libellés lisibles sans remplacer la police des onglets", () => {
    const css = source("index.css");
    const label = css.match(/\.lbl \{([^}]+)\}/)?.[1];
    expect(label).toContain('font-family: "Barlow"');
    expect(label).toContain("font-size: .8125rem");
    expect(label).toContain("text-transform: none");
    expect(css).toContain(".skip-link:focus { top: .75rem; }");
    expect(css).toContain("main#contenu { scroll-margin-top: 6.5rem; }");
    expect(css).toContain("outline: 2px solid #fff");
  });

  it("agrandit les durées sans remettre les numéros décoratifs sur les miniatures", () => {
    for (const page of ["Home", "Replays", "Playlist", "PublicPages"]) {
      const text = source(`pages/${page}.tsx`);
      expect(text).toContain("text-sm font-bold tabular-nums");
      expect(text).not.toContain("Replay {String(index + 1)");
    }
    expect(source("pages/Replays.tsx")).not.toContain('recent ? "left-20"');
  });

  it("fournit une cible focusable dans chaque état des pages dotées de la barre publique", () => {
    for (const page of ["Home", "Replays", "Watch", "Playlist", "PublicPages", "Collection", "CollectionProfile", "Community", "Application"]) {
      const text = source(`pages/${page}.tsx`);
      const mains = [...text.matchAll(/<main\b([^>]*)>/g)];
      expect(mains.length, page).toBeGreaterThan(0);
      for (const main of mains) {
        expect(main[1], page).toContain('id="contenu"');
        expect(main[1], page).toContain('tabIndex={-1}');
      }
    }
  });

  it("habille les surfaces publiques sans cibler les cartes de collection ou les packs", () => {
    const css = source("public-modern.css");
    expect(source("index.css")).toContain('@import "./public-modern.css"');
    expect(css).toContain(".modern-media-card");
    expect(css).toContain(".modern-feature-card");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).not.toMatch(/\.(?:template-card|pack-screen|collection-card)\b/);
    expect(source("pages/Home.tsx")).toContain('className="home-hero relative isolate overflow-hidden"');
    expect(source("pages/Replays.tsx")).toContain('public-filter-panel');
  });
});
