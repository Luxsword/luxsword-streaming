import { Link } from "wouter";
import { ArrowLeft, Copy, Crown, Package, Trophy } from "lucide-react";
import { siTwitch } from "simple-icons";
import PublicHeader from "@/components/PublicHeader";
import LoadingLogo from "@/components/LoadingLogo";
import MissingCardRecommendations from "@/components/MissingCardRecommendations";
import { trpc } from "@/lib/trpc";
import { collectionCardKey as keyFor, collectionInventoryCount as inventoryCount, getTomeProgress } from "@shared/collectionProgress";
import { collectionSummary } from "@shared/collectionInsights";

type Card = { id?: string; name: string; rank: string; imageUrl: string; imageKey?: string | null; position?: number; packIds?: string[] };
type Tome = { id: string; title: string; slots: number; cardKeys: string[]; completionReward?: { name: string; imageUrl: string } | null };
type Config = { cards: Card[]; tomes: Tome[]; drops: { rank: string; rate: number }[]; packs: { id: string; title: string }[] };

export default function CollectionProfile() {
  const status = trpc.twitch.userStatus.useQuery(undefined, { retry: false, refetchOnWindowFocus: true });
  const collection = trpc.twitch.myCollection.useQuery(undefined, { enabled: status.data?.connected === true && !status.isError });
  const configQuery = trpc.collection.getConfig.useQuery();
  if (status.isLoading) return <div className="min-h-screen bg-black"><PublicHeader /><main id="contenu" tabIndex={-1}><LoadingLogo label="Vérification de ta connexion Twitch…" fullScreen /></main></div>;
  if (status.data?.connected !== true || status.isError) return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main tabIndex={-1} id="contenu" className="container py-20"><div className="mx-auto max-w-xl border border-violet-400/30 bg-card p-8 text-center">
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto h-8 w-8 fill-current text-[#9146FF]"><path d={siTwitch.path} /></svg>
    <p className="mt-5 font-mono text-[10px] uppercase tracking-[.16em] text-violet-300">Accès Twitch uniquement</p>
    <h1 className="mt-3 text-3xl font-extrabold tracking-[-.05em]">Profil Collection Twitch</h1>
    <p className="mt-3 text-sm leading-6 text-zinc-300">Connecte ton compte Twitch pour afficher ton profil et synchroniser tes cartes. Aucune autre connexion ne donne accès à la Collection.</p>
    <a href="/api/twitch/login" className="mt-7 inline-flex min-h-12 items-center justify-center rounded-md bg-[#9146FF] px-5 py-3 text-sm font-semibold text-white">Se connecter avec Twitch</a>
    <div><Link href="/collection" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm text-zinc-300 underline underline-offset-4"><ArrowLeft className="h-4 w-4" />Retour à la Collection</Link></div>
  </div></main></div>;
  if (collection.isLoading || configQuery.isLoading) return <div className="min-h-screen bg-black"><PublicHeader /><main id="contenu" tabIndex={-1}><LoadingLogo label="Chargement du profil Collection…" fullScreen /></main></div>;
  if (collection.isError || configQuery.isError) return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main tabIndex={-1} id="contenu" className="container py-16"><h1 className="text-3xl">Profil momentanément indisponible</h1><p role="alert" className="mt-4 text-zinc-300">Impossible de charger l’inventaire. Tes cartes n’ont pas été modifiées.</p><button type="button" onClick={() => { void collection.refetch(); void configQuery.refetch(); }} className="mt-6 min-h-12 rounded-md border border-white/30 px-5">Réessayer</button></main></div>;
  const inventory = (collection.data?.inventory ?? {}) as Record<string, number>;
  const rawConfig = configQuery.data as Config | undefined;
  const cards = (rawConfig?.cards ?? []).map(card => ({ ...card, id: keyFor(card) })).sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  const tomes = rawConfig?.tomes ?? [];
  const summary = collectionSummary(cards, inventory);
  const tomeStats = tomes.map(tome => ({ tome, ...getTomeProgress(cards, tome, inventory) }));
  const completedTomes = tomeStats.filter(item => item.complete).length;
  return <div className="min-h-screen bg-background text-foreground"><PublicHeader /><main tabIndex={-1} id="contenu" className="container pb-28 pt-10 sm:pt-14">
    <header className="border-b border-white/10 pb-8"><p className="text-xs font-semibold uppercase tracking-[.18em] text-violet-200">Profil Collection Twitch</p><h1 className="mt-3 break-words text-4xl font-extrabold tracking-tight sm:text-6xl">@{status.data.login}</h1><p className="mt-3 text-sm text-zinc-400">Ta collection appartient uniquement à ton compte Twitch, quel que soit ton appareil.</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/collection" className="inline-flex min-h-12 items-center gap-2 rounded-md bg-violet-300 px-5 py-3 text-sm font-bold text-black"><Package className="h-4 w-4" />Ouvrir un pack</Link><a href="/api/twitch/logout" className="inline-flex min-h-12 items-center rounded-md border border-white/25 px-4 py-3 text-sm">Changer de compte Twitch</a></div></header>
    <section className="mt-8 rounded-xl border border-violet-300/25 bg-gradient-to-br from-violet-950/50 to-zinc-950 p-6 sm:p-8" aria-labelledby="global-progress-title"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="global-progress-title" className="text-2xl font-bold">Progression globale</h2><p className="mt-2 text-sm text-zinc-300">{summary.owned} cartes uniques obtenues sur {summary.total} cartes de base.</p></div><p className="text-4xl font-extrabold text-violet-200">{Math.round(summary.percent)} %</p></div><Progress value={summary.percent} label="Progression globale de la collection" /><p className="mt-3 text-xs text-zinc-400">Les récompenses de tomes sont distinctes et n’augmentent pas le nombre de cartes nécessaires pour les compléter.</p></section>
    <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric icon={<Trophy />} label="Cartes uniques" value={`${summary.owned} / ${summary.total}`} /><Metric icon={<Package />} label="Exemplaires de base" value={String(summary.copies)} /><Metric icon={<Copy />} label="Doublons" value={String(summary.duplicates)} /><Metric icon={<Crown />} label="Tomes complétés" value={`${completedTomes} / ${tomes.length}`} /></section>
    <section className="mt-8 grid gap-4 md:grid-cols-2" aria-label="Progression par tome">{tomeStats.map(({ tome, owned, total, percent, complete }) => <article key={tome.id} className="rounded-xl border border-white/15 bg-card p-5"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{tome.title}</h2><span className="text-sm font-semibold text-amber-200">{owned}/{total}</span></div><Progress value={percent} label={`Progression de ${tome.title}`} /><p className="mt-3 text-sm text-zinc-300">{complete ? "Tome terminé" : `${Math.round(percent)} % complété · ${total - owned} cartes manquantes`}</p>{complete && tome.completionReward && <p className="mt-2 text-sm text-violet-200">{inventory[`reward-${tome.id}`] ? "Récompense obtenue" : "Une récompense surprise t’attend dans un pack."}</p>}</article>)}</section>
    <MissingCardRecommendations cards={cards} drops={rawConfig?.drops ?? []} packs={rawConfig?.packs ?? [{ id: "default", title: "Pack principal" }]} inventory={inventory} />
    <section className="mt-8 rounded-xl border border-white/15 bg-card p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">Tes cartes</h2><Link href="/collection" className="inline-flex min-h-11 items-center text-sm text-violet-200 underline underline-offset-4">Voir tout l’album</Link></div>{summary.owned ? <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{cards.filter(card => inventoryCount(inventory, card) > 0).slice(0, 12).map(card => { const count = inventoryCount(inventory, card); return <div key={keyFor(card)} className="overflow-hidden rounded-lg border border-white/10 bg-black/20"><img src={card.imageUrl} alt={card.name} width={200} height={300} loading="lazy" decoding="async" className="aspect-[2/3] w-full object-contain" /><p className="p-2 text-sm font-semibold">{card.name}</p><p className="px-2 pb-3 text-xs text-zinc-300">{count} exemplaire{count > 1 ? "s" : ""}{count > 1 && <span className="mt-1 block text-violet-200">{count - 1} doublon{count > 2 ? "s" : ""}</span>}</p></div>; })}</div> : <p className="mt-4 text-sm text-zinc-400">Ouvre ton premier pack pour commencer ta collection.</p>}</section>
  </main></div>;
}
function Progress({ value, label }: { value: number; label: string }) {
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-200" style={{ width: `${value}%` }} /></div>;
}
function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className="rounded-xl border border-white/10 bg-card p-4 sm:p-5"><div className="flex items-center gap-2 text-violet-200"><span className="[&>svg]:h-4 [&>svg]:w-4">{icon}</span><span className="text-xs text-zinc-300">{label}</span></div><p className="mt-4 text-2xl font-extrabold sm:text-3xl">{value}</p></div>; }
