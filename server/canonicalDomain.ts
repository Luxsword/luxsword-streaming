export const OFFICIAL_SITE_HOST = "luxsword-streaming.com";

const LEGACY_SITE_HOSTS = new Set([
  "redifsstream-kybswqud.manus.space",
  "luxsword-streaming.manus.space",
  "www.luxsword-streaming.com",
]);

export function getCanonicalRedirect(host: string, originalUrl: string) {
  const normalizedHost = host.toLowerCase().split(":")[0];
  if (!LEGACY_SITE_HOSTS.has(normalizedHost)) return null;
  return `https://${OFFICIAL_SITE_HOST}${originalUrl.startsWith("/") ? originalUrl : `/${originalUrl}`}`;
}

export function getCanonicalPageUrl(originalUrl: string) {
  const pathname = originalUrl.split("?", 1)[0].split("#", 1)[0] || "/";
  const normalizedPath = pathname === "/" ? "/" : `/${pathname.replace(/^\/+|\/+$/g, "")}`;
  return `https://${OFFICIAL_SITE_HOST}${normalizedPath}`;
}
