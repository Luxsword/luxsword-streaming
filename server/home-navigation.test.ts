import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { publicNavigation } from "../shared/publicNavigation";
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
import PublicHeader from "../client/src/components/PublicHeader";

function nav(path: string) {
  const html = renderToStaticMarkup(createElement(Router, { ssrPath: path }, createElement(PublicHeader)));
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
});
