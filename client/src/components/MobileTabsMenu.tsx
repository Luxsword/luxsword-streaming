import { Link } from "wouter";
import { Bell, ListVideo, Menu, Radio, Settings2, Sparkles, Users } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const menuItems = [
  { label: "À la une", href: "#une", icon: Sparkles },
  { label: "Annonces", href: "#annonces", icon: Bell },
  { label: "Rediffusions", href: "/rediffusions", icon: Radio },
  { label: "Playlists", href: "#playlists", icon: ListVideo },
  { label: "Mes chaînes", href: "#chaines", icon: Users },
];

export default function MobileTabsMenu() {
  return <div className="fixed right-3 top-3 z-50 sm:hidden"><Sheet><SheetTrigger asChild><button type="button" className="grid h-10 w-10 place-items-center border border-white/30 bg-black/85 text-white shadow-lg backdrop-blur-sm" aria-label="Ouvrir les onglets"><Menu className="h-5 w-5" /></button></SheetTrigger><SheetContent side="right" className="w-[min(88vw,340px)] border-white/15 bg-[#0d0d0d] p-0"><SheetHeader className="border-b border-white/10 px-6 py-7"><SheetTitle className="font-mono text-xs font-medium uppercase tracking-[.18em]">Luxsword_ Streaming</SheetTitle><p className="mt-2 text-sm text-muted-foreground">Tous les onglets du site.</p></SheetHeader><nav className="flex flex-1 flex-col p-3">{menuItems.map(item => { const Icon = item.icon; return <SheetClose key={item.href} asChild><a href={item.href} className="flex items-center gap-3 border-b border-white/10 px-3 py-4 font-mono text-[11px] uppercase tracking-[.13em] text-zinc-200 transition hover:bg-white hover:text-black"><Icon className="h-4 w-4" />{item.label}</a></SheetClose>; })}</nav><div className="border-t border-white/10 p-4"><SheetClose asChild><Link href="/admin" className="flex items-center justify-center gap-2 border border-white/25 px-4 py-3 font-mono text-[10px] uppercase tracking-[.14em] text-white"><Settings2 className="h-4 w-4" />Administration</Link></SheetClose></div></SheetContent></Sheet></div>;
}
