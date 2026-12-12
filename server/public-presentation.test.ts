import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (path: string) => readFileSync(new URL(`../client/src/${path}`, import.meta.url), "utf8");

// Static presentation contracts complement the real keyboard/browser checks.
describe("fusion sélective de la présentation publique", () => {
  it("allège le hero sans changer le logo, les réseaux et le compteur de l’accueil", () => {
    const home = source("pages/Home.tsx");
    expect(home).not.toContain("Le stream continue ici");
    expect(home).not.toContain("Voir les rediffusions");
    expect(home).not.toContain("Ma collection");
    expect(home).toContain("home-hero-social");
    expect(home).toContain("home-hero-count");
    expect(home).toContain("luxsword-home-wordmark-transparent");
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

  it("rétablit les playlists rectangulaires sans annuler les autres surfaces modernes", () => {
    const home = source("pages/Home.tsx");
    const section = home.slice(home.indexOf('id="playlists"'), home.indexOf("</main>"));
    expect(section).not.toContain("modern-feature-card");
    expect(section).not.toContain("modern-pill");
    expect(section).toContain("min-h-60");
    const pages = source("pages/PublicPages.tsx");
    const grid = pages.slice(pages.indexOf("function PlaylistGrid"), pages.indexOf("function PublicHighlightCard"));
    expect(grid).not.toContain("modern-feature-card");
    expect(grid).toContain("min-h-64");
    expect(pages).toContain("legacyPresentation = false");
    expect(pages.slice(pages.indexOf("export function PlaylistsPage"), pages.indexOf("export function ChannelsPage"))).toContain("legacyPresentation");
    expect(source("pages/Playlist.tsx")).not.toMatch(/modern-media-card|modern-card-image|public-page/);
  });

  it("isole la modernisation de Collection des cartes authentiques et du pack HTML", () => {
    const collection = source("pages/Collection.tsx");
    expect(collection).toContain("collection-pack-panel");
    expect(collection).toContain('aria-label="Aperçu de ta collection"');
    expect(collection).toContain("{summary.owned}");
    expect(collection).toContain("{packsRemaining}");
    expect(collection).toContain("/ 35");
    expect(collection).toContain("Renouvellement à 20 h");
    expect(collection).toContain('href="/api/twitch/login"');
    expect(collection).toContain("collection-album-controls");
    const css = source("collection-modern.css");
    expect(css).not.toMatch(/\.(?:template-card|pack-screen|collection-card)\b|\biframe\s*\{|\.collection-page\s+img\b/);
    expect(css).toContain("prefers-reduced-motion: reduce");
  });

  it("conserve les actions auteur et la modération dans la nouvelle galerie Communauté", () => {
    const community = source("pages/Community.tsx");
    expect(community).toContain("community-composer");
    expect(community).toContain("community-post-grid");
    expect(community).toContain("{ownerTokens[post.id] && (");
    expect(community).toContain("updateByAuthor.mutateAsync");
    expect(community).toContain("deleteByAuthor.mutateAsync");
    expect(community).toContain("maxLength={500}");
    expect(community).toContain("12 * 1024 * 1024");
    expect(community).toContain("community-moderation");
    expect(source("community-modern.css")).toContain("min-height: 44px");
  });
});
