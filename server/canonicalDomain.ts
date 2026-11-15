export const OFFICIAL_SITE_HOST = "luxsword-streaming.manus.space";

const LEGACY_SITE_HOSTS = new Set([
  "redifsstream-kybswqud.manus.space",
]);

export function getCanonicalRedirect(host: string, originalUrl: string) {
  const normalizedHost = host.toLowerCase().split(":")[0];
  if (!LEGACY_SITE_HOSTS.has(normalizedHost)) return null;
  return `https://${OFFICIAL_SITE_HOST}${originalUrl.startsWith("/") ? originalUrl : `/${originalUrl}`}`;
}
