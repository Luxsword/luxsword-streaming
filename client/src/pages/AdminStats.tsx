import { BarChart3, Eye, Radio, TrendingUp } from "lucide-react";
import { Link } from "wouter";
import DashboardLayout from "@/components/DashboardLayout";
import LoadingLogo from "@/components/LoadingLogo";
import { trpc } from "@/lib/trpc";

export default function AdminStats() {
  const statsQuery = trpc.stats.replayOverview.useQuery();
  const stats = statsQuery.data;
  if (statsQuery.isLoading) return <DashboardLayout><LoadingLogo label="Chargement des statistiques…" /></DashboardLayout>;
  return <DashboardLayout><main className="mx-auto max-w-6xl pb-16 text-foreground">
    <header className="mb-8 flex flex-col gap-4 border-b border-white/10 pb-7 sm:flex-row sm:items-end sm:justify-between"><div><p className="font-mono text-[11px] uppercase tracking-[.18em] text-muted-foreground">Luxsword_ Streaming · Administration</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-5xl">Statistiques</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Suivi rapide des rediffusions publiées et de leur audience.</p></div><Link href="/admin" className="border border-white/20 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[.12em] transition hover:border-white hover:bg-white hover:text-black">Retour aux rediffusions</Link></header>
    <section className="grid gap-4 sm:grid-cols-3"><Stat icon={<Radio />} label="Rediffusions publiées" value={String(stats?.replayCount ?? 0)} /><Stat icon={<Eye />} label="Vues cumulées" value={String(stats?.totalViews ?? 0)} /><Stat icon={<TrendingUp />} label="Moyenne par rediffusion" value={String(stats?.replayCount ? Math.round((stats.totalViews ?? 0) / stats.replayCount) : 0)} /></section>
    <section className="mt-8 border border-white/10 bg-card p-5 sm:p-7"><div className="flex items-center gap-3"><BarChart3 className="h-5 w-5" /><div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Classement audience</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Rediffusions les plus regardées</h2></div></div><div className="mt-6 space-y-3">{stats?.topReplays.length ? stats.topReplays.map((replay, index) => <Link key={replay.id} href={`/watch/${replay.slug}`} className="flex items-center gap-4 border border-white/10 bg-black/20 p-4 transition hover:border-white/50"><span className="w-7 font-mono text-sm text-muted-foreground">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 flex-1 truncate font-semibold">{replay.title}</span><span className="flex items-center gap-1.5 font-mono text-xs text-zinc-300"><Eye className="h-3.5 w-3.5" />{replay.views ?? 0} vue{(replay.views ?? 0) > 1 ? "s" : ""}</span></Link>) : <p className="border border-dashed border-white/20 p-8 text-center text-sm text-muted-foreground">Aucune rediffusion publiée pour le moment.</p>}</div></section>
  </main></DashboardLayout>;
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className="border border-white/10 bg-card p-5"><div className="flex items-center gap-2 text-zinc-300">{icon}<span className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">{label}</span></div><p className="mt-4 text-4xl font-extrabold tracking-[-.06em]">{value}</p></div>; }
