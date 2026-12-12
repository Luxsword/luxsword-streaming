import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let browser: Record<string, unknown>;
let scripts: Array<{ src: string; async: boolean; addEventListener: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn>; onError?: () => void }>;
const api = { Player: class {}, PlayerState: { ENDED: 0, PLAYING: 1 } };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  scripts = [];
  browser = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", {
    querySelector: vi.fn(() => null),
    createElement: vi.fn(() => {
      const script = { src: "", async: false, addEventListener: vi.fn(), remove: vi.fn(), onError: undefined as (() => void) | undefined };
      script.addEventListener.mockImplementation((name, callback) => { if (name === "error") script.onError = callback; });
      scripts.push(script);
      return script;
    }),
    head: { appendChild: vi.fn() },
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("chargement YouTube compatible avec un navigateur protecteur", () => {
  it("réutilise l’API déjà prête sans ajouter de script", async () => {
    browser.YT = api;
    const { loadYouTubeIframeApi } = await import("../client/src/lib/youtubeApi");
    expect(await loadYouTubeIframeApi()).toBe(api);
    expect(scripts).toHaveLength(0);
  });
  it("partage un seul chargement et résout les requêtes au signal de disponibilité", async () => {
    const { loadYouTubeIframeApi } = await import("../client/src/lib/youtubeApi");
    const first = loadYouTubeIframeApi();
    expect(loadYouTubeIframeApi()).toBe(first);
    expect(scripts).toHaveLength(1);
    browser.YT = api;
    (browser.onYouTubeIframeAPIReady as () => void)();
    expect(await first).toBe(api);
  });
  it("termine proprement si le script est bloqué et autorise un nouvel essai", async () => {
    const { loadYouTubeIframeApi } = await import("../client/src/lib/youtubeApi");
    const first = loadYouTubeIframeApi();
    const rejected = expect(first).rejects.toThrow("bloqué");
    scripts[0].onError?.();
    await rejected;
    expect(scripts[0].remove).toHaveBeenCalledTimes(1);
    const next = loadYouTubeIframeApi();
    expect(next).not.toBe(first);
    browser.YT = api;
    (browser.onYouTubeIframeAPIReady as () => void)();
    expect(await next).toBe(api);
  });
  it("ne reste jamais en attente lorsque le navigateur ne reçoit aucun callback", async () => {
    const { loadYouTubeIframeApi } = await import("../client/src/lib/youtubeApi");
    const rejected = expect(loadYouTubeIframeApi()).rejects.toThrow("ne répond pas");
    await vi.advanceTimersByTimeAsync(12_001);
    await rejected;
  });
  it("rejette un signal prêt sans API au lieu de laisser le chargement tourner", async () => {
    const { loadYouTubeIframeApi } = await import("../client/src/lib/youtubeApi");
    const rejected = expect(loadYouTubeIframeApi()).rejects.toThrow("indisponible");
    (browser.onYouTubeIframeAPIReady as () => void)();
    await rejected;
  });
  it("préserve le callback éventuellement enregistré par un autre lecteur", async () => {
    const previous = vi.fn(); browser.onYouTubeIframeAPIReady = previous;
    const { loadYouTubeIframeApi } = await import("../client/src/lib/youtubeApi");
    const pending = loadYouTubeIframeApi();
    browser.YT = api;
    (browser.onYouTubeIframeAPIReady as () => void)();
    expect(await pending).toBe(api);
    expect(previous).toHaveBeenCalledTimes(1);
  });
});
