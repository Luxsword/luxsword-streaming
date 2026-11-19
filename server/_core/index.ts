import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import path from "node:path";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { storagePut } from "../storage";
import * as db from "../db";
import { getRequestIp, hashCommunityIp } from "../communitySecurity";
import { serveStatic, setupVite } from "./vite";
import { registerTwitchRoutes } from "../twitch";
import { isManusOwner } from "../adminAccess";
import { getCanonicalRedirect } from "../canonicalDomain";

const ACCEPTED_MEDIA_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function safeFilename(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 120) || "media";
}

function decodeFilenameHeader(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
function escapeXml(value: string) {
  return value.replace(/[<>&'\"]/g, character => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", "\"": "&quot;" })[character] ?? character);
}
function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.use((req, res, next) => {
    const forwardedHost = String(req.headers["x-forwarded-host"] || "")
      .split(",", 1)[0]
      .trim();
    const requestHost = forwardedHost || req.hostname;
    const canonicalUrl = getCanonicalRedirect(requestHost, req.originalUrl);
    if (canonicalUrl) {
      res.redirect(308, canonicalUrl);
      return;
    }
    next();
  });
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  // Certains auditeurs ajoutent un slash final au chemin du manifeste. Sans
  // cette route explicite, Vite/Express renvoie alors l’index HTML du SPA.
  app.get(["/.well-known/ai-catalog.json", "/.well-known/ai-catalog.json/", "/ai-catalog.json", "/ai-catalog.json/"], (_req, res) => {
    res.type("application/json").sendFile(path.resolve(process.cwd(), "client/public/.well-known/ai-catalog.json"));
  });
  app.get(["/sitemap.xml", "/sitemap.xml/"], async (_req, res, next) => {
    try {
      const [publishedReplays, publishedPlaylists] = await Promise.all([
        db.listPublishedReplays(),
        db.listPublishedPlaylists(),
      ]);
      const urls = [
        "/",
        "/rediffusions",
        "/annonces",
        "/playlists",
        "/mes-chaines",
        "/collection",
        ...publishedReplays.map(replay => `/watch/${replay.slug}`),
        ...publishedPlaylists.map(playlist => `/playlist/${playlist.slug}`),
      ];
      const uniqueUrls = Array.from(new Set(urls));
      const body = uniqueUrls.map(url => `  <url><loc>https://luxsword-streaming.com${escapeXml(url)}</loc></url>`).join("\n");
      res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`);
    } catch (error) {
      next(error);
    }
  });
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  await registerTwitchRoutes(app);
  app.post(
    "/api/media/upload",
    express.raw({ type: "*/*", limit: "150mb" }),
    async (req, res) => {
      const { user } = await createContext({ req, res, info: {} } as Parameters<typeof createContext>[0]);
      const isCommunityUpload = String(req.headers["x-media-kind"] || "") === "community";
      if (isCommunityUpload && await db.isCommunityIpBanned(hashCommunityIp(getRequestIp(req)))) {
        res.status(403).json({ error: "Cette adresse est bannie de la communauté." });
        return;
      }
      const isOwnerAdmin = isManusOwner(user);
      if (!isCommunityUpload && !isOwnerAdmin) {
        res.status(403).json({ error: isCommunityUpload ? "Connectez-vous pour envoyer une image." : "Accès administrateur requis." });
        return;
      }

      const mimeType = String(req.headers["x-file-type"] || "");
      const kind = String(req.headers["x-media-kind"] || "");
      const filename = safeFilename(decodeFilenameHeader(String(req.headers["x-file-name"] || "media")));
      if (!ACCEPTED_MEDIA_TYPES.has(mimeType) || !["video", "thumbnail", "community"].includes(kind) || !Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: "Type de média ou fichier non pris en charge." });
        return;
      }
      if ((kind === "video" && !mimeType.startsWith("video/")) || ((kind === "thumbnail" || kind === "community") && !mimeType.startsWith("image/"))) {
        res.status(400).json({ error: "Le type de fichier ne correspond pas au média demandé." });
        return;
      }
      if (kind === "community" && req.body.length > 12 * 1024 * 1024) {
        res.status(413).json({ error: "Cette image dépasse la limite de 12 Mo." });
        return;
      }

      try {
        const folder = kind === "community" ? "community" : "replays";
        const ownerFolder = user?.id ?? "visitor";
        const { key, url } = await storagePut(`${folder}/${kind}/${ownerFolder}/${filename}`, req.body, mimeType);
        res.status(201).json({ key, url });
      } catch (error) {
        console.error("[Media upload]", error);
        res.status(500).json({ error: "L’envoi du média a échoué." });
      }
    },
  );
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
