import { Link, useLocation } from "wouter";
import { Bell, Bookmark, Heart, House, Image, ListVideo, Menu, Package, Radio, Search, Settings2, Sparkles, UserRound, Users } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { localizedPublicNavigation } from "@shared/publicNavigation";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";

const icons = { home: House, featured: Sparkles, announcements: Bell, replays: Radio, playlists: ListVideo, collection: Package, channels: Users, community: Image } as const;

export default function MobileTabsMenu({ embedded = false, showAdmin = false }: { embedded?: boolean; showAdmin?: boolean }) {
  const [location] = useLocation();
  const { language } = useUserPreferences();
  const navigation = localizedPublicNavigation(language);
  const ui = language === "en" ? { open: "Open tabs", search: "Search the site", shortcuts: "My shortcuts", favorites: "My favorites", later: "Watch later", profile: "My Twitch profile", pack: "Open a pack", admin: "Administration", tagline: "Your videos, cards and community.", mobile: "Mobile navigation" } : language === "es" ? { open: "Abrir pestañas", search: "Buscar en el sitio", shortcuts: "Mis accesos", favorites: "Mis favoritos", later: "Ver más tarde", profile: "Mi perfil de Twitch", pack: "Abrir un pack", admin: "Administración", tagline: "Tus vídeos, cartas y comunidad.", mobile: "Navegación móvil" } : { open: "Ouvrir les onglets", search: "Rechercher sur le site", shortcuts: "Mes raccourcis", favorites: "Mes favoris", later: "À voir plus tard", profile: "Mon profil Twitch", pack: "Ouvrir un pack", admin: "Administration", tagline: "Tes vidéos, tes cartes, ta communauté.", mobile: "Navigation mobile" };
  const wrapperClass = embedded ? "absolute right-0 top-0 z-10" : "fixed right-3 top-[17px] z-50";
  const shortcuts = [
    { href: "/rediffusions?liste=favorite", label: ui.favorites, Icon: Heart },
    { href: "/rediffusions?liste=later", label: ui.later, Icon: Bookmark },
    { href: "/collection/profil", label: ui.profile, Icon: UserRound },
  ];
  return <div className={`${wrapperClass} lg:hidden`}><Sheet>
    <SheetTrigger asChild><button type="button" className={`grid h-11 w-11 place-items-center border border-white/35 bg-white/[.055] text-white backdrop-blur-sm ${embedded ? "border-l-0" : ""}`} aria-label={ui.open}><Menu className="h-5 w-5" /></button></SheetTrigger>
    <SheetContent side="right" className="w-[min(94vw,380px)] gap-0 border-white/15 bg-[#0d0d0d] p-0 text-white">
      <SheetHeader className="border-b border-white/10 px-5 py-6"><SheetTitle className="pr-8 text-lg text-white">Luxsword Streaming</SheetTitle><p className="mt-1 text-sm text-zinc-400">{ui.tagline}</p></SheetHeader>
      <nav className="flex-1 overflow-y-auto overscroll-contain p-3" aria-label={ui.mobile}>
        <SheetClose asChild><Link href="/recherche" className="mb-3 flex min-h-12 items-center gap-3 rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-sm text-white"><Search className="h-5 w-5" />{ui.search}</Link></SheetClose>
        <div className="space-y-1">{navigation.map(item => {
          const Icon = icons[item.id];
          const active = location.split("?")[0] === item.href;
          return <SheetClose key={item.href} asChild><Link href={item.href} aria-current={active ? "page" : undefined} className={`public-mobile-nav-link flex min-h-12 items-center gap-3 rounded-lg px-4 py-3 uppercase transition focus-visible:outline focus-visible:outline-white ${active ? "bg-violet-400/20 ring-1 ring-inset ring-violet-300/40" : "hover:bg-white/10"}`}><Icon className={`h-5 w-5 ${active ? "text-violet-200" : "text-zinc-400"}`} />{item.label}</Link></SheetClose>;
        })}</div>
        <p className="mb-2 mt-6 px-4 text-xs font-semibold uppercase tracking-wider text-zinc-400">{ui.shortcuts}</p>
        {shortcuts.map(({ href, label, Icon }) => <SheetClose key={href} asChild><Link href={href} className="flex min-h-12 items-center gap-3 rounded-lg px-4 py-3 text-sm text-zinc-200 hover:bg-white/10"><Icon className="h-4 w-4 text-violet-200" />{label}</Link></SheetClose>)}
      </nav>
      <div className="mobile-menu-footer border-t border-white/10 p-4"><SheetClose asChild><Link href="/collection" className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-violet-300 px-4 py-3 text-sm font-bold text-black"><Package className="h-5 w-5" />{ui.pack}</Link></SheetClose>{showAdmin && <SheetClose asChild><Link href="/admin" className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/25 px-4 py-3 text-xs text-white"><Settings2 className="h-4 w-4" />{ui.admin}</Link></SheetClose>}</div>
    </SheetContent>
  </Sheet></div>;
}
