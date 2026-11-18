import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, Search, Settings2 } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { publicNavigation } from "@shared/publicNavigation";
import MobileTabsMenu from "@/components/MobileTabsMenu";
import { SocialChannels } from "@/components/SocialChannels";

export default function PublicHeader() {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const compactSearchRef = useRef<HTMLInputElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const currentPath = location.split("?")[0];
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const target = [desktopSearchRef.current, compactSearchRef.current].find(input => input?.offsetParent !== null);
        target?.focus();
        target?.select();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    setLocation(
      term ? `/recherche?q=${encodeURIComponent(term)}` : "/recherche"
    );
  };

  return (
    <>
      <header className="public-site-header sticky top-0 z-40 border-b border-white/10 bg-black/90 text-white shadow-[0_12px_36px_rgba(0,0,0,.24)] backdrop-blur-md">
        <div className="public-header-inner">
          <div className="public-header-brand flex items-center gap-2">
            {currentPath !== "/" && (
              <button
                type="button"
                onClick={() => {
                  if (window.history.length > 1) window.history.back();
                  else setLocation("/");
                }}
                className="grid h-10 w-10 shrink-0 place-items-center border border-white/25 text-white sm:hidden"
                aria-label="Retour"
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
              <span className="public-header-brand-name">
                LUXSWORD STREAMING
              </span>
            </Link>
          </div>
          <div className="public-header-compact-search relative min-w-0">
            <form
              onSubmit={submit}
              className="flex h-10 w-full min-w-0 items-center border border-white/35 bg-white/[.055] px-3 pr-14 shadow-[0_0_0_1px_rgba(255,255,255,.035)]"
            >
              <Search className="mr-2 h-4 w-4 shrink-0 text-zinc-300" />
              <input
                aria-label="Rechercher sur le site"
                aria-keyshortcuts="Control+K Meta+K"
                ref={compactSearchRef}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Rechercher"
                className="min-w-0 flex-1 bg-transparent font-mono text-[10px] uppercase tracking-[.07em] text-white outline-none placeholder:text-zinc-400"
              />
              <button
                type="submit"
                aria-label="Lancer la recherche"
                className="sr-only"
              >
                Rechercher
              </button>
            </form>
            <MobileTabsMenu embedded />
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
            {publicNavigation.map(item => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={currentPath === item.href ? "page" : undefined}
                className="whitespace-nowrap text-sm font-bold uppercase tracking-[.01em] text-white transition"
              >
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
                aria-label="Rechercher sur le site"
                aria-keyshortcuts="Control+K Meta+K"
                ref={desktopSearchRef}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Rechercher"
                className="w-32 bg-transparent font-mono text-[12px] uppercase tracking-[.08em] text-white outline-none placeholder:text-zinc-300 xl:w-32"
              />
              <button
                type="submit"
                aria-label="Lancer la recherche"
                className="sr-only"
              >
                Rechercher
              </button>
            </form>
            {user?.isOwner && (
              <Link
                href="/admin"
                aria-label="Administration"
                className="inline-flex h-12 shrink-0 items-center justify-center border border-white/35 px-2 text-white transition hover:border-white focus-visible:outline focus-visible:outline-white"
              >
                <Settings2 className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </header>
      <SocialChannels variant="rail" />
    </>
  );
}
