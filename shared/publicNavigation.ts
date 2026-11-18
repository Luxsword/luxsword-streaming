export const publicNavigation = [
  { id: "home", label: "Accueil", href: "/" },
  { id: "featured", label: "À la une", href: "/a-la-une" },
  { id: "announcements", label: "Annonces", href: "/annonces" },
  { id: "replays", label: "Rediffusions", href: "/rediffusions" },
  { id: "playlists", label: "Playlists", href: "/playlists" },
  { id: "collection", label: "Collection", href: "/collection" },
  { id: "channels", label: "Mes chaînes", href: "/mes-chaines" },
  { id: "community", label: "Communauté", href: "/communaute" },
  { id: "help", label: "Aide", href: "/aide" },
] as const;

export type PublicNavigationItem = (typeof publicNavigation)[number];
