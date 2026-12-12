import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { publicNavigation } from "../shared/publicNavigation";
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
import PublicHeader from "../client/src/components/PublicHeader";

function nav(path: string) {
  const html = renderToStaticMarkup(createElement(Router, { ssrPath: path, children: createElement(PublicHeader) }));
  return html.match(/<nav[^>]*aria-label="Navigation principale"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
}
function homeLink(path: string) {
  return nav(path).match(/<a\b[^>]*href="\/"[^>]*>Accueil<\/a>/)?.[0] ?? "";
}
describe("Bouton Accueil", () => {
  it("est le premier onglet de la navigation commune, sans doublon", () => {
    expect(publicNavigation[0]).toEqual({ id: "home", label: "Accueil", href: "/" });
    expect(publicNavigation.filter(item => item.id === "home")).toHaveLength(1);
    expect(publicNavigation).toHaveLength(8);
  });
  it("est rendu avec le lien de retour à l’accueil dans l’en-tête", () => {
    expect(homeLink("/rediffusions")).toContain('href="/"');
    expect(nav("/rediffusions")).toContain("Rediffusions");
  });
  it("est marqué comme onglet actif uniquement sur l’accueil", () => {
    expect(homeLink("/")).toContain('aria-current="page"');
    expect(homeLink("/mes-chaines")).not.toContain('aria-current="page"');
  });
  it("rend tous les onglets en blanc, y compris les onglets non actifs", () => {
    const links = Array.from(nav("/mes-chaines").matchAll(/<a\b[^>]*class="([^"]*)"/g), item => item[1]);
    expect(links).toHaveLength(8);
    expect(links.every(classes => classes.split(" ").includes("text-white"))).toBe(true);
    expect(links.some(classes => classes.includes("text-muted-foreground"))).toBe(false);
  });
  it("rend tous les onglets avec une taille lisible et Dubai Medium sans faux gras", () => {
    const classes = Array.from(nav("/").matchAll(/<a\b[^>]*class="([^"]*)"/g), item => item[1].split(" "));
    expect(classes).toHaveLength(8);
    expect(classes.every(tokens => tokens.includes("text-sm"))).toBe(true);
    expect(classes.some(tokens => tokens.includes("text-[10px]"))).toBe(false);
    const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");
    const style = css.match(/\.public-site-header nav a \{([^}]+)\}/)?.[1];
    expect(style).toContain('font-family: "Dubai Medium"');
    expect(style).toContain("font-weight: 500");
    expect(style).toContain("font-synthesis: none");
    expect(style).toContain("color: white");
    expect(css).not.toContain("--signal:");
  });
  it("garde le style des deux recherches et un menu pour les formats compacts", () => {
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/", children: createElement(PublicHeader) }));
    expect(html).toContain('class="public-header-inner"');
    expect(html).toContain('class="public-header-compact-search relative min-w-0"');
    expect(html).toContain("h-11 w-full min-w-0");
    expect(html).toContain("flex h-12 items-center");
    expect(html).toContain('border border-white/35 bg-white/[.055] px-3 pr-14');
    expect(html).toContain('border border-white/15 bg-black/30 px-2');
    expect(html).toContain('placeholder:text-zinc-400');
    expect(html).toContain('placeholder:text-zinc-300');
    expect(html).toContain('aria-label="Ouvrir les onglets"');
  });
  it("garde les onglets visibles dans la barre sur ordinateur et fenêtre réduite", () => {
    const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");
    const desktop = css.slice(css.indexOf("@media (min-width: 1024px) {\n  .public-header-inner"), css.indexOf(".public-site-header nav a {"));
    const reduced = css.slice(css.indexOf("@media (min-width: 1024px) and (max-width: 1439px)"), css.indexOf("@media (min-width: 1024px) and (max-width: 1199px)"));
    expect(desktop).toContain("minmax(0, max-content)");
    expect(desktop).toContain("grid-column: 2; grid-row: 1");
    expect(desktop).not.toContain("grid-row: 2");
    expect(reduced).toContain("overflow: visible");
    expect(reduced).toContain("flex-wrap: wrap");
    expect(reduced).toContain("grid-template-columns: max-content minmax(0, 1fr) max-content");
    expect(reduced).toContain("font-size: clamp(.7rem, .95vw, .86rem)");
    expect(css).toContain('font-family: "Dubai Medium"');
    const fonts = readFileSync(new URL("../client/src/fonts.css", import.meta.url), "utf8");
    expect(fonts).toContain('/fonts/dubai-medium.woff2');
    expect(css).toContain('.public-header-brand-name { display: none; }');
    expect(css).toMatch(/@media \(min-width: 1680px\) \{\s*\.public-header-brand-name \{ display: inline; \}/);
  });
  it("rend le lien d’évitement vers le contenu avant la barre publique", () => {
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/", children: createElement(PublicHeader) }));
    expect(html).toContain('<a href="#contenu" class="skip-link">Aller au contenu</a>');
    expect(html.indexOf('href="#contenu"')).toBeLessThan(html.indexOf('<header'));
  });
});
