import { FormEvent, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, Search, Settings2 } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { localizedPublicNavigation } from "@shared/publicNavigation";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";
import MobileTabsMenu from "@/components/MobileTabsMenu";
import { SocialChannels } from "@/components/SocialChannels";
import PublicAIAssistant from "@/components/PublicAIAssistant";
import PublicUserSettings from "@/components/PublicUserSettings";

export default function PublicHeader() {
  const { user } = useAuth();
  const { language } = useUserPreferences();
  const [location, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const currentPath = location.split("?")[0];
  const navigation = localizedPublicNavigation(language);
  const ui = language === "en" ? { search: "Search", searchSite: "Search the site", back: "Back", admin: "Administration" } : language === "es" ? { search: "Buscar", searchSite: "Buscar en el sitio", back: "Volver", admin: "Administración" } : { search: "Rechercher", searchSite: "Rechercher sur le site", back: "Retour", admin: "Administration" };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    setLocation(
      term ? `/recherche?q=${encodeURIComponent(term)}` : "/recherche"
    );
  };

  return (
    <>
      <a href="#contenu" className="skip-link">Aller au contenu</a>
      <header className="modern-header public-site-header sticky top-0 z-40 border-b border-white/10 bg-black/90 text-white shadow-[0_12px_36px_rgba(0,0,0,.24)] backdrop-blur-md">
        <div className="public-header-inner">
          <div className="public-header-brand flex items-center gap-2">
            {currentPath !== "/" && (
              <button
                type="button"
                onClick={() => {
                  if (window.history.length > 1) window.history.back();
                  else setLocation("/");
                }}
                className="grid h-11 w-11 shrink-0 place-items-center border border-white/25 text-white sm:hidden"
                aria-label={ui.back}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2.5 font-mono text-sm font-medium tracking-[-.05em] text-white"
            >
              <span className="grid h-8 w-8 place-items-center bg-black p-1">
                <img
                  src="/manus-storage/lx-official-transparent_61ce594e.webp"
                  alt="Logo Luxsword Streaming"
                  className="h-full w-full object-contain"
                />
              </span>
              <img
                src="/manus-storage/MOI_ameliore_c1231eeb.webp"
                alt="Photo de profil de Luxsword"
                className="h-8 w-8 rounded-full border border-white/50 object-cover"
              />
              <img
                src="/luxsword-streaming-nav-tight.webp"
                alt="Luxsword Streaming"
                className="public-header-brand-logo"
              />
            </Link>
          </div>
          <div className="public-header-compact-search relative min-w-0">
            <form
              onSubmit={submit}
              className="flex h-11 w-full min-w-0 items-center border border-white/35 bg-white/[.055] px-3 pr-14 shadow-[0_0_0_1px_rgba(255,255,255,.035)]"
            >
              <Search className="mr-2 h-4 w-4 shrink-0 text-zinc-300" />
              <input
                aria-label={ui.searchSite}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={ui.search}
                className="min-w-0 flex-1 bg-transparent lbl text-white outline-none placeholder:text-zinc-400"
              />
              <button
                type="submit"
                aria-label="Lancer la recherche"
                className="sr-only"
              >
                {ui.search}
              </button>
            </form>
            <MobileTabsMenu embedded showAdmin={user?.isOwner === true} />
          </div>
          <nav
            className="public-header-nav"
            aria-label="Navigation principale"
            onFocusCapture={event => {
              if (
                event.currentTarget.scrollWidth >
                event.currentTarget.clientWidth
              )
                (event.target as HTMLElement).scrollIntoView({
                  block: "nearest",
                  inline: "nearest",
                });
            }}
          >
            {navigation.map(item => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={currentPath === item.href ? "page" : undefined}
                className="whitespace-nowrap text-sm font-bold uppercase tracking-[.01em] text-white transition"
              >
                <span className="nav-christmas-hat" aria-hidden="true">🎅</span>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="public-header-actions">
            <form
              onSubmit={submit}
              className="flex h-12 items-center border border-white/15 bg-black/30 px-2"
            >
              <Search className="mr-2 h-5 w-5 text-zinc-200" />
              <input
                aria-label={ui.searchSite}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={ui.search}
                className="w-32 bg-transparent lbl text-white outline-none placeholder:text-zinc-300 xl:w-32"
              />
              <button
                type="submit"
                aria-label="Lancer la recherche"
                className="sr-only"
              >
                {ui.search}
              </button>
            </form>
            {user?.isOwner && (
              <Link
                href="/admin"
                aria-label={ui.admin}
                className="inline-flex h-12 shrink-0 items-center justify-center border border-white/35 px-2 text-white transition hover:border-white focus-visible:outline focus-visible:outline-white"
              >
                <Settings2 className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
          <PublicUserSettings inHeader />
        </div>
      </header>
      <SocialChannels variant="rail" />
      <PublicAIAssistant />
    </>
  );
}
