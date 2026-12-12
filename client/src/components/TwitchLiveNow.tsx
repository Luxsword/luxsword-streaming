import { useEffect, useState } from "react";
import { Bell, Clock3, ExternalLink, Radio } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatLiveDuration } from "@shared/twitchLive";

export function useTwitchLive() {
  return trpc.featured.liveStatus.useQuery(undefined, {
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
    retry: 1,
  });
}

export function LiveTiming({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-200">
    <span>Début à <time dateTime={new Date(startedAt).toISOString()}>{new Date(startedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</time></span>
    <span className="inline-flex items-center gap-1.5"><Clock3 className="h-4 w-4" />En live depuis {formatLiveDuration(startedAt, now)}</span>
  </div>;
}

export default function TwitchLiveNow() {
  const live = useTwitchLive();
  const stream = live.data?.stream;
  const [permission, setPermission] = useState<string>(() => typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  if (!stream) return null;
  return <section aria-labelledby="live-now-title" className="container py-8 sm:py-10">
    <div className="modern-live-surface overflow-hidden rounded-xl border border-violet-300/35 bg-gradient-to-br from-violet-950/70 via-zinc-950 to-zinc-950 lg:grid lg:grid-cols-[1fr_320px]">
      <div className="p-5 sm:p-8">
        <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-rose-200"><span className="h-2.5 w-2.5 rounded-full bg-red-400" />En ce moment · En direct sur Twitch</p>
        <h2 id="live-now-title" className="text-2xl font-extrabold tracking-tight sm:text-4xl">{stream.title || `Le live de ${stream.login}`}</h2>
        {stream.game && <p className="mb-4 mt-3 text-sm text-violet-200">{stream.game}</p>}
        <div className="mt-4"><LiveTiming startedAt={stream.startedAt} /></div>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={stream.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-white px-5 py-3 text-sm font-bold text-black transition hover:bg-violet-100"><Radio className="h-4 w-4" />Voir le live<ExternalLink className="h-4 w-4" /></a>
          {permission === "default" && <button type="button" onClick={async () => {
            try { setPermission(await Notification.requestPermission()); } catch { setPermission("unsupported"); }
          }} className="inline-flex min-h-12 items-center gap-2 rounded-md border border-white/25 px-4 py-3 text-sm text-white"><Bell className="h-4 w-4" />Activer les alertes navigateur</button>}
        </div>
        <p className="mt-4 text-xs leading-5 text-zinc-400">Une seule alerte par live sur cet appareil. Les alertes fonctionnent tant que le site est ouvert.</p>
      </div>
      <img src={stream.imageUrl} alt="Rejoins le live Luxsword sur Twitch" width={640} height={360} loading="lazy" decoding="async" className="hidden h-full w-full bg-black/30 object-contain lg:block" />
    </div>
  </section>;
}
