import { Link } from "wouter";
import { CirclePlay, Command, Play, Radio, Settings2 } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { formatReplayDate } from "@shared/replays";

export default function Home() {
  const { user } = useAuth();
  const replaysQuery = trpc.replays.listPublished.useQuery();

  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="relative z-10 border-b border-white/10">
        <div className="container flex h-[74px] items-center justify-between">
          <Link href="/" className="font-mono text-sm font-medium tracking-[-.05em]">REPLAY//01</Link>
          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground sm:block">Archives de diffusion</span>
            {user?.role === "admin" && <Link href="/admin" className="inline-flex items-center gap-2 border border-white/15 px-3 py-2 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black"><Settings2 className="h-3.5 w-3.5" />Admin</Link>}
          </div>
        </div>
      </header>
      <main>
        <section className="relative border-b border-white/10">
          <div className="pointer-events-none absolute inset-0 grid-fade" />
          <div className="container relative grid min-h-[440px] items-end gap-10 pb-12 pt-20 md:min-h-[560px] md:grid-cols-[1.2fr_.8fr] md:pb-16 md:pt-28">
            <div>
              <div className="mb-6 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.2em] text-zinc-400"><Radio className="h-3.5 w-3.5 text-white" />Transmission terminée</div>
              <h1 className="max-w-3xl text-5xl font-extrabold leading-[.89] tracking-[-.075em] sm:text-7xl lg:text-8xl">LE DIRECT,<br /><span className="text-zinc-500">EN MÉMOIRE.</span></h1>
              <p className="mt-7 max-w-md text-base leading-7 text-zinc-400">Retrouvez chaque diffusion, sans bruit inutile. Des archives pensées pour être revues, quand vous le décidez.</p>
            </div>
            <div className="justify-self-end border-l border-white/20 pl-5 pb-1 font-mono text-[10px] uppercase tracking-[.15em] text-zinc-500"><p>Index</p><p className="mt-1 text-3xl tracking-[-.1em] text-white">{String(replaysQuery.data?.length ?? 0).padStart(2, "0")}</p><p className="mt-1">Rediffusions disponibles</p></div>
          </div>
        </section>
        <section className="container py-10 sm:py-14">
          <div className="mb-8 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">La sélection</p><h2 className="mt-2 text-3xl font-extrabold tracking-[-.06em] sm:text-4xl">Dernières rediffusions</h2></div><span className="hidden font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground sm:block">Du plus récent au plus ancien</span></div>
          {replaysQuery.isLoading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, index) => <div key={index} className="aspect-video animate-pulse bg-white/[.07]" />)}</div> : replaysQuery.data?.length ? <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{replaysQuery.data.map((replay, index) => <Link key={replay.id} href={`/watch/${replay.slug}`} className="group block"><article><div className="relative aspect-video overflow-hidden border border-white/10 bg-zinc-900">{replay.thumbnailUrl ? <img src={replay.thumbnailUrl} alt="" className="h-full w-full object-cover grayscale transition duration-500 group-hover:scale-[1.04] group-hover:grayscale-0" /> : <div className="h-full w-full bg-[radial-gradient(circle_at_30%_45%,#717171_0%,#202020_28%,#080808_68%)]" />}<div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" /><div className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-black/30 backdrop-blur-sm transition group-hover:scale-110 group-hover:bg-white group-hover:text-black"><Play className="h-3.5 w-3.5 fill-current" /></div><span className="absolute right-3 top-3 font-mono text-[9px] uppercase tracking-[.15em] text-white/80">Replay {String(index + 1).padStart(2, "0")}</span></div><div className="mt-4 flex gap-3"><span className="mt-1 h-px w-5 shrink-0 bg-white/60 transition group-hover:w-9" /><div><h3 className="text-lg font-bold leading-5 tracking-[-.045em] transition group-hover:text-zinc-300">{replay.title}</h3><p className="mt-2 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">{formatReplayDate(replay.publishedAt ?? replay.createdAt)}</p></div></div></article></Link>)}</div> : <div className="border border-dashed border-white/20 py-20 text-center"><CirclePlay className="mx-auto h-7 w-7 text-zinc-500" /><p className="mt-4 font-mono text-xs uppercase tracking-[.16em] text-muted-foreground">Les premières rediffusions arriveront ici.</p></div>}
        </section>
      </main>
      <footer className="border-t border-white/10"><div className="container flex flex-col gap-4 py-7 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><span>REPLAY//01 — Archives streaming</span><span className="inline-flex items-center gap-2">VOD accessible publiquement <Command className="h-3 w-3" /></span></div></footer>
    </div>
  );
}
