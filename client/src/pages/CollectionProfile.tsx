import { Link } from "wouter";
import { ArrowLeft, Crown, Package, Trophy } from "lucide-react";
import { siTwitch } from "simple-icons";
import PublicHeader from "@/components/PublicHeader";
import LoadingLogo from "@/components/LoadingLogo";
import { trpc } from "@/lib/trpc";
import { collectionCardKey as keyFor, collectionInventoryCount as inventoryCount, getTomeProgress } from "@shared/collectionProgress";

type Card = { id?: string; name: string; rank: string; imageUrl: string; imageKey?: string | null; position?: number };
type Tome = { id: string; title: string; slots: number; cardKeys: string[]; completionReward?: { name: string; imageUrl: string } | null };

export default function CollectionProfile() {
  const status = trpc.twitch.userStatus.useQuery();
  const collection = trpc.twitch.myCollection.useQuery(undefined, { enabled: status.data?.connected === true && !status.isError });
  const configQuery = trpc.collection.getConfig.useQuery();
  if (status.isLoading) return <div className="min-h-screen bg-black"><PublicHeader /><LoadingLogo label="Vérification de ta connexion Twitch…" fullScreen /></div>;
  if (status.data?.connected !== true || status.isError) return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="container py-20"><div className="mx-auto max-w-xl border border-violet-400/30 bg-card p-8 text-center">
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto h-8 w-8 fill-current text-[#9146FF]"><path d={siTwitch.path} /></svg>
    <p className="mt-5 font-mono text-[10px] uppercase tracking-[.16em] text-violet-300">Accès Twitch uniquement</p>
    <h1 className="mt-3 text-3xl font-extrabold tracking-[-.05em]">Profil Collection Twitch</h1>
    <p className="mt-3 text-sm leading-6 text-zinc-300">Connecte ton compte Twitch pour afficher ton profil et synchroniser tes cartes. Aucune autre connexion ne donne accès à la Collection.</p>
    <p className="mt-3 text-xs leading-5 text-zinc-400">La connexion Manus est réservée à l’administration.</p>
    <a href="/api/twitch/login" className="mt-7 inline-flex min-h-12 items-center justify-center bg-[#9146FF] px-5 py-3 font-mono text-[10px] uppercase tracking-[.13em] text-white transition hover:bg-[#772CE8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-2 focus-visible:ring-offset-black">Se connecter avec Twitch</a>
    <div><Link href="/collection" className="mt-5 inline-flex items-center gap-2 text-xs text-zinc-400 underline underline-offset-4 hover:text-white"><ArrowLeft className="h-4 w-4" />Retour à la Collection</Link></div>
  </div></main></div>;
  if (collection.isLoading || configQuery.isLoading) return <div className="min-h-screen bg-black"><PublicHeader /><LoadingLogo label="Chargement du profil Collection…" fullScreen /></div>;
  const inventory = (collection.data?.inventory ?? {}) as Record<string, number>;
  const rawConfig = configQuery.data as { cards?: Card[]; tomes?: Tome[] } | undefined;
  const cards = (rawConfig?.cards ?? []).map(card => ({ ...card, id: keyFor(card) })).sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  const tomes = rawConfig?.tomes ?? [];
  const owned = cards.filter(card => inventoryCount(inventory, card) > 0).length;
  const totalCopies = Object.values(inventory).reduce((sum, count) => sum + Number(count || 0), 0);
  const tomeStats = tomes.map(tome => {
    const progress = getTomeProgress(cards, tome, inventory);
    return { tome, tomeOwned: progress.owned, total: progress.total, percent: progress.percent };
  });
  const completedTomes = tomeStats.filter(({ total, tomeOwned }) => total > 0 && tomeOwned === total).length;
  return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main className="container pb-20 pt-10 sm:pt-14"><header className="border-b border-white/10 pb-8"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-amber-200">Profil Collection</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-6xl">@{status.data.login}</h1><p className="mt-3 text-sm text-zinc-400">Inventaire synchronisé avec ton compte Twitch.</p></header><section className="mt-8 grid gap-4 sm:grid-cols-3"><Metric icon={<Trophy />} label="Cartes uniques" value={`${owned} / ${cards.length}`} /><Metric icon={<Package />} label="Cartes obtenues" value={String(totalCopies)} /><Metric icon={<Crown />} label="Tomes complétés" value={`${completedTomes} / ${tomes.length}`} /></section><section className="mt-8 grid gap-4 md:grid-cols-2">{tomeStats.map(({ tome, tomeOwned, total, percent }) => <article key={tome.id} className="border border-white/10 bg-card p-5"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{tome.title}</h2><span className="font-mono text-xs text-amber-200">{tomeOwned}/{total}</span></div><p className="mt-2 text-xs text-zinc-500">{total} carte{total > 1 ? "s" : ""} unique{total > 1 ? "s" : ""} à obtenir</p><div className="mt-4 h-2 bg-white/10"><div className="h-full bg-amber-200" style={{ width: `${percent}%` }} /></div><p className="mt-3 font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{Math.round(percent)} % complété</p>{total > 0 && tomeOwned < total && <p className="mt-2 text-xs text-zinc-500">Il reste {total - tomeOwned} carte{total - tomeOwned > 1 ? "s" : ""} à obtenir.</p>}</article>)}</section><section className="mt-8 border border-white/10 bg-card p-5 sm:p-7"><h2 className="text-2xl font-bold">Dernières cartes obtenues</h2><div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{cards.filter(card => inventoryCount(inventory, card) > 0).slice(0, 12).map(card => <div key={keyFor(card)} className="overflow-hidden border border-white/10 bg-black/20"><img src={card.imageUrl} alt={card.name} loading="lazy" className="aspect-[2/3] w-full object-cover" /><p className="truncate p-2 text-xs font-semibold">{card.name}</p><p className="px-2 pb-2 font-mono text-[10px] text-zinc-500">×{inventoryCount(inventory, card)}</p></div>)}</div></section></main></div>;
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className="border border-white/10 bg-card p-5"><div className="flex items-center gap-2 text-amber-200">{icon}<span className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">{label}</span></div><p className="mt-4 text-3xl font-extrabold tracking-[-.06em]">{value}</p></div>; }
