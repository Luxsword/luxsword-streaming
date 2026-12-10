import { Link, useLocation } from "wouter";
import { Bell, Bookmark, Heart, House, Image, ListVideo, Menu, Package, Radio, Search, Settings2, Sparkles, UserRound, Users } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { publicNavigation } from "@shared/publicNavigation";

const icons = { home: House, featured: Sparkles, announcements: Bell, replays: Radio, playlists: ListVideo, collection: Package, channels: Users, community: Image } as const;

export default function MobileTabsMenu({ embedded = false, showAdmin = false }: { embedded?: boolean; showAdmin?: boolean }) {
  const [location] = useLocation();
  const wrapperClass = embedded ? "absolute right-0 top-0 z-10" : "fixed right-3 top-[17px] z-50";
  const shortcuts = [
    { href: "/rediffusions?liste=favorite", label: "Mes favoris", Icon: Heart },
    { href: "/rediffusions?liste=later", label: "À voir plus tard", Icon: Bookmark },
    { href: "/collection/profil", label: "Mon profil Twitch", Icon: UserRound },
  ];
  return <div className={`${wrapperClass} lg:hidden`}><Sheet>
    <SheetTrigger asChild><button type="button" className={`grid h-11 w-11 place-items-center border border-white/35 bg-white/[.055] text-white backdrop-blur-sm ${embedded ? "border-l-0" : ""}`} aria-label="Ouvrir les onglets"><Menu className="h-5 w-5" /></button></SheetTrigger>
    <SheetContent side="right" className="w-[min(94vw,380px)] gap-0 border-white/15 bg-[#0d0d0d] p-0 text-white">
      <SheetHeader className="border-b border-white/10 px-5 py-6"><SheetTitle className="pr-8 text-lg text-white">Luxsword Streaming</SheetTitle><p className="mt-1 text-sm text-zinc-400">Tes vidéos, tes cartes, ta communauté.</p></SheetHeader>
      <nav className="flex-1 overflow-y-auto overscroll-contain p-3" aria-label="Navigation mobile">
        <SheetClose asChild><Link href="/recherche" className="mb-3 flex min-h-12 items-center gap-3 rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-sm text-white"><Search className="h-5 w-5" />Rechercher sur le site</Link></SheetClose>
        <div className="space-y-1">{publicNavigation.map(item => {
          const Icon = icons[item.id];
          const active = location.split("?")[0] === item.href;
          return <SheetClose key={item.href} asChild><Link href={item.href} aria-current={active ? "page" : undefined} className={`public-mobile-nav-link flex min-h-12 items-center gap-3 rounded-lg px-4 py-3 uppercase transition focus-visible:outline focus-visible:outline-white ${active ? "bg-violet-400/20 ring-1 ring-inset ring-violet-300/40" : "hover:bg-white/10"}`}><Icon className={`h-5 w-5 ${active ? "text-violet-200" : "text-zinc-400"}`} />{item.label}</Link></SheetClose>;
        })}</div>
        <p className="mb-2 mt-6 px-4 text-xs font-semibold uppercase tracking-wider text-zinc-400">Mes raccourcis</p>
        {shortcuts.map(({ href, label, Icon }) => <SheetClose key={href} asChild><Link href={href} className="flex min-h-12 items-center gap-3 rounded-lg px-4 py-3 text-sm text-zinc-200 hover:bg-white/10"><Icon className="h-4 w-4 text-violet-200" />{label}</Link></SheetClose>)}
      </nav>
      <div className="mobile-menu-footer border-t border-white/10 p-4"><SheetClose asChild><Link href="/collection" className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-violet-300 px-4 py-3 text-sm font-bold text-black"><Package className="h-5 w-5" />Ouvrir un pack</Link></SheetClose>{showAdmin && <SheetClose asChild><Link href="/admin" className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/25 px-4 py-3 text-xs text-white"><Settings2 className="h-4 w-4" />Administration</Link></SheetClose>}</div>
    </SheetContent>
  </Sheet></div>;
}
