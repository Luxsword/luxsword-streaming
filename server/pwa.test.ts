import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const publicFile = (name: string) => readFileSync(resolve(process.cwd(), "client/public", name), "utf8");

describe("PWA Luxsword Streaming", () => {
  it("déclare une application installable en français", () => {
    const manifest = JSON.parse(publicFile("manifest.webmanifest"));
    expect(manifest.name).toBe("Luxsword Streaming");
    expect(manifest.display).toBe("standalone");
    expect(manifest.orientation).toBe("any");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons).toEqual(expect.arrayContaining([
      expect.objectContaining({ src: expect.stringContaining("luxsword-pwa-icon-black-192"), sizes: "192x192", type: "image/png" }),
      expect.objectContaining({ src: expect.stringContaining("luxsword-pwa-icon-black-512"), sizes: "512x512", type: "image/png" }),
    ]));
  });

  it("évite de mettre en cache les API et les médias lourds", () => {
    const worker = publicFile("sw.js");
    expect(worker).toContain('url.pathname.startsWith("/api/")');
    expect(worker).toContain('url.pathname.startsWith("/manus-storage/")');
    expect(worker).toContain('request.mode === "navigate"');
  });

  it("référence le manifeste et le mode application iPhone", () => {
    const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
  });
});
