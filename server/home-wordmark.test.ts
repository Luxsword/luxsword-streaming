import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
vi.mock("@/components/PublicHeader", () => ({ default: () => null }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  replays: { listPublished: { useQuery: () => ({ data: [], isLoading: false }) } },
  playlists: { listPublished: { useQuery: () => ({ data: [] }) } },
  announcements: { listPublished: { useQuery: () => ({ data: [] }) } },
  featured: { listPublic: { useQuery: () => ({ data: [] }) }, liveStatus: { useQuery: () => ({ data: { status: "offline", stream: null } }) } },
} }));
vi.mock("@/hooks/useReplayLibrary", () => ({ useReplayLibrary: () => ({ entries: {}, disabled: false, setFlag: vi.fn() }) }));
vi.mock("@/hooks/useReplayProgress", () => ({ useReplayProgress: () => ({}) }));
import Home from "../client/src/pages/Home";

describe("Visuel Luxsword Streaming de l’accueil", () => {
  it("utilise le nouveau logo fourni sans l’ancien visuel", () => {
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/" }, createElement(Home)));
    const title = html.match(/<img\b[^>]*alt="Luxsword Streaming"[^>]*>/)?.[0];
    expect(title).toContain('/manus-storage/luxsword-home-wordmark-transparent_3875c7df.webp');
    expect(html).not.toContain('luxsword-streaming-home_3dd39859.png');
    expect(title).toContain('width="1535"');
    expect(title).toContain('height="1024"');
    expect(title).toContain('object-contain');
  });
  it("conserve les personnages de fond sans le bouton Twitch retiré", () => {
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/" }, createElement(Home)));
    expect(html).toContain('/manus-storage/trois-guerriers-accueil_8bcd2785.webp');
    expect(html).not.toContain('Voir en direct sur Twitch');
  });
});
