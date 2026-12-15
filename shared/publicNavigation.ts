export const publicNavigation = [
  { id: "home", label: "Accueil", href: "/" },
  { id: "featured", label: "À la une", href: "/a-la-une" },
  { id: "announcements", label: "Annonces", href: "/annonces" },
  { id: "replays", label: "Rediffusions", href: "/rediffusions" },
  { id: "playlists", label: "Playlists", href: "/playlists" },
  { id: "collection", label: "Collection", href: "/collection" },
  { id: "channels", label: "Réseaux sociaux", href: "/mes-chaines" },
  { id: "community", label: "Communauté", href: "/communaute" },
] as const;

export type PublicNavigationItem = (typeof publicNavigation)[number];
export type PublicLanguage = "fr" | "en" | "es";

const translations: Record<PublicLanguage, Record<PublicNavigationItem["id"], string>> = {
  fr: { home: "Accueil", featured: "À la une", announcements: "Annonces", replays: "Rediffusions", playlists: "Playlists", collection: "Collection", channels: "Réseaux sociaux", community: "Communauté" },
  en: { home: "Home", featured: "Featured", announcements: "Announcements", replays: "Replays", playlists: "Playlists", collection: "Collection", channels: "Social networks", community: "Community" },
  es: { home: "Inicio", featured: "Destacados", announcements: "Anuncios", replays: "Repeticiones", playlists: "Listas", collection: "Colección", channels: "Redes sociales", community: "Comunidad" },
};

export function localizedPublicNavigation(language: PublicLanguage) {
  return publicNavigation.map(item => ({ ...item, label: translations[language][item.id] }));
}
