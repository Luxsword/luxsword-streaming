import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, ChevronRight, Crown, Download, Gem, Lock, Maximize2, Package, PackageOpen, Radio, Search, SkipForward, Sparkles, Star, Trophy, X, Zap } from "lucide-react";
import { toast } from "sonner";
import PublicHeader from "@/components/PublicHeader";
import { trpc } from "@/lib/trpc";
import { formatReplayTimestamp } from "@shared/replayProgress";
import LoadingLogo from "@/components/LoadingLogo";
import { findPendingTomeReward, getTomeCards, getTomeProgress, getTomeRewardCard, mergeCollectionInventories, type TomeRewardRank } from "@shared/collectionProgress";
import { collectionRanks, filterCollectionCards, matchesCollectionFilters, type CollectionRankFilter, type CollectionStatusFilter } from "@shared/collectionFilters";

type Rank = "E" | "D" | "C" | "B" | "A" | "S";
type Card = { id?: string; name: string; rank: Rank; imageUrl: string; imageKey?: string | null; position?: number; packIds?: string[] };
type DisplayCard = Omit<Card, "rank"> & { rank: Rank | TomeRewardRank };
type Pack = { id: string; title: string };
type Tome = { id: string; title: string; description?: string; slots: number; cardKeys: string[]; cardPositions?: Record<string, number>; backgroundImageUrl?: string | null; completionReward?: { name: string; rank: TomeRewardRank; imageUrl: string; imageKey?: string | null } | null };
type Drop = { rank: "empty" | Rank; label: string; rate: number };
type Result = "empty" | Rank | "reward";
const watchKey = "luxsword:collection:dragon-ball-xenoverse-seconds";
const inventoryKey = "luxsword:collection:inventory";
const pendingRewardKey = "luxsword:collection:pending-reward";
const cardRegistryKey = "luxsword:collection:card-registry";
const dailyPackLimit = 50;
function getLocalDateKey() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; }
const defaultConfig = { cards: [{ name: "Spargu · Dragon céleste", rank: "B" as Rank, imageUrl: "/manus-storage/spargu-b_23e8aabf.png", position: 1, packIds: ["default"] }, { name: "Spargu le héros", rank: "S" as Rank, imageUrl: "/manus-storage/spargu-hero_65e16c7a.png", position: 2, packIds: ["default"] }], drops: [{ rank: "empty" as const, label: "Aucune carte", rate: 65 }, { rank: "E" as Rank, label: "Rang E", rate: 12.89 }, { rank: "D" as Rank, label: "Rang D", rate: 10.31 }, { rank: "C" as Rank, label: "Rang C", rate: 7.73 }, { rank: "B" as Rank, label: "Rang B", rate: 2.58 }, { rank: "A" as Rank, label: "Rang A", rate: 1.03 }, { rank: "S" as Rank, label: "Rang S", rate: 0.46 }], packs: [{ id: "default", title: "Pack principal" }], tomes: [{ id: "tome-1", title: "Tome 1", description: "Première collection", slots: 8, cardKeys: [] as string[], cardPositions: {} as Record<string, number>, completionReward: { name: "Carte récompense · Tome 1", rank: "unique" as const, imageUrl: "/manus-storage/tome-1-completion-reward_6b6eaddb.png", imageKey: "tome-1-completion-reward" } }] };
const rankTone: Record<string, string> = { E: "text-zinc-300", D: "text-sky-300", C: "text-emerald-300", B: "text-amber-200", A: "text-orange-300", S: "text-fuchsia-200", unique: "text-amber-200" };
function rankLabel(rank: DisplayCard["rank"]) { return rank === "unique" ? "Unique" : rank; }
function legacyKeyFor(card: Card) { return `${card.rank}:${card.imageUrl}`; }
function cardId(card: Pick<Card, "name" | "rank" | "imageUrl" | "imageKey">) { if (card.imageKey) return `card-${card.imageKey.replace(/[^a-zA-Z0-9_-]/g, "-").slice(-90)}`; const raw = `${card.name}|${card.rank}|${card.imageUrl}`; let hash = 2166136261; for (let index = 0; index < raw.length; index += 1) hash = Math.imul(hash ^ raw.charCodeAt(index), 16777619); return `card-${(hash >>> 0).toString(36)}`; }
function keyFor(card: Card) { return card.id ?? cardId(card); }
function cardMatchesKey(card: Card, rawKey: string) { return keyFor(card) === rawKey || legacyKeyFor(card) === rawKey || card.imageKey === rawKey || card.name === rawKey; }
function getInventoryCount(inventory: Record<string, number>, card: Card) { return Math.max(0, ...[keyFor(card), legacyKeyFor(card), card.imageKey, card.name].filter((key): key is string => Boolean(key)).map(key => Number(inventory[key] ?? 0))); }
function readInventory(): Record<string, number> { try { const value = JSON.parse(window.localStorage.getItem(inventoryKey) ?? "{}"); return typeof value === "object" && value ? value : {}; } catch { return {}; } }
function normalizeInventory(source: Record<string, number>, cards: Card[]): Record<string, number> {
  const result: Record<string, number> = { ...source };
  for (const [rawKey, count] of Object.entries(source)) {
    const card = cards.find(item => keyFor(item) === rawKey || legacyKeyFor(item) === rawKey || item.imageKey === rawKey || item.name === rawKey);
    if (card) {
      const stableKey = keyFor(card);
      result[stableKey] = Math.max(result[stableKey] ?? 0, Number(count) || 0);
      if (stableKey !== rawKey) delete result[rawKey];
    }
  }
  return result;
}
function roll(drops: Drop[], cards: Card[], packId = "default"): { result: Result; card: Card | null } { const value = Math.random() * 100; let cursor = 0; const selected = drops.find(drop => { cursor += Number(drop.rate); return value < cursor; }); if (!selected || selected.rank === "empty") return { result: "empty", card: null }; const options = cards.filter(card => card.rank === selected.rank && (card.packIds ?? ["default"]).includes(packId)); if (!options.length) return { result: "empty", card: null }; const card = options[Math.floor(Math.random() * options.length)]; return { result: card.rank, card }; }
function playRevealSound(result: Result) { if (typeof window === "undefined" || !window.AudioContext) return; try { const context = new window.AudioContext(); const oscillator = context.createOscillator(); const gain = context.createGain(); const frequency = result === "reward" ? 880 : result === "S" ? 660 : result === "empty" ? 180 : 420; oscillator.type = result === "reward" || result === "S" ? "triangle" : "sine"; oscillator.frequency.setValueAtTime(frequency, context.currentTime); oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.8, context.currentTime + .22); gain.gain.setValueAtTime(.0001, context.currentTime); gain.gain.exponentialRampToValueAtTime(.08, context.currentTime + .02); gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + .34); oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + .36); window.setTimeout(() => void context.close(), 500); } catch { /* Audio is optional and can be blocked by the browser. */ } }

export default function CollectionPage() {
  const configQuery = trpc.collection.getConfig.useQuery();
  const twitchStatus = trpc.twitch.userStatus.useQuery();
  const [localDate, setLocalDate] = useState(getLocalDateKey);
  const packStatus = trpc.twitch.packStatus.useQuery({ localDate }, { enabled: twitchStatus.data?.connected === true, refetchOnWindowFocus: true });
  const claimPack = trpc.twitch.claimPack.useMutation();
  const claimTomeReward = trpc.twitch.claimTomeReward.useMutation();
  const openingRequest = useRef(false);
  const [preparingPack, setPreparingPack] = useState(false);
  const trpcUtils = trpc.useUtils();
  const savedCollection = trpc.twitch.myCollection.useQuery();
  const syncCollection = trpc.twitch.syncCollection.useMutation();
  const replaysQuery = trpc.replays.listPublished.useQuery();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  const rawConfig = (configQuery.data as { cards: Card[]; drops: Drop[]; packs?: Pack[]; tomes?: Tome[] } | undefined) ?? defaultConfig;
  const config = useMemo(() => {
    const cards = (rawConfig.cards as Card[]).map(card => ({ ...card, id: card.id ?? cardId(card) })).sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
    const resolveKey = (rawKey: string) => cards.find(card => keyFor(card) === rawKey || legacyKeyFor(card) === rawKey || card.imageKey === rawKey || card.name === rawKey)?.id ?? rawKey;
    const fallbackTome = { id: "tome-1", title: "Tome 1", description: "Première collection", slots: 8, cardKeys: [] as string[], completionReward: defaultConfig.tomes[0].completionReward };
    const tomes = rawConfig.tomes?.length ? rawConfig.tomes.map(tome => ({ ...tome, cardKeys: Array.from(new Set(tome.cardKeys.map(resolveKey))), completionReward: getTomeRewardCard(tome) ?? (tome.id === "tome-1" ? defaultConfig.tomes[0].completionReward : null) })) : [fallbackTome];
    return { ...rawConfig, cards, packs: rawConfig.packs?.length ? rawConfig.packs : [{ id: "default", title: "Pack principal" }], tomes };
  }, [rawConfig]);
  const [opening, setOpening] = useState(false);
  const [stage, setStage] = useState<"logo" | "pack" | "charge" | "burst">("logo");
  const [result, setResult] = useState<Result>("empty");
  const [wonCard, setWonCard] = useState<DisplayCard | null>(null);
  const [selectedCard, setSelectedCard] = useState<DisplayCard | null>(null);
  const [completionCelebration, setCompletionCelebration] = useState<{ tomeTitle: string; reward: DisplayCard } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [selectedPack, setSelectedPack] = useState("default");
  const [inventory, setInventory] = useState<Record<string, number>>({});
  const [inventoryReady, setInventoryReady] = useState(false);
  const [watchSeconds, setWatchSeconds] = useState(0);
  const dailyPackCount = packStatus.data?.count ?? 0;
  const totalCards = Object.values(inventory).reduce((sum, count) => sum + count, 0);
  const packsRemaining = Math.max(0, dailyPackLimit - dailyPackCount);
  const emptyRate = config.drops.find(drop => drop.rank === "empty")?.rate ?? 65;
  const ranksConfigured = useMemo(() => Array.from(new Set(config.cards.map(card => card.rank))), [config.cards]);
  const playlistGoals = useMemo(() => (playlistsQuery.data ?? []).flatMap(playlist => { try { return (playlist.collectionGoalsJson ? JSON.parse(playlist.collectionGoalsJson) : []) as Array<{ cardKey: string; minutes: number }>; } catch { return []; } }), [playlistsQuery.data]);
  const objectiveKeys = useMemo(() => new Set(playlistGoals.filter(goal => watchSeconds >= goal.minutes * 60).map(goal => goal.cardKey)), [playlistGoals, watchSeconds]);
  const maxObjectiveSeconds = Math.max(1, ...playlistGoals.map(goal => goal.minutes * 60));
  useEffect(() => { const sync = () => { setLocalDate(getLocalDateKey()); const saved = Number(window.localStorage.getItem(watchKey) ?? 0); setWatchSeconds(Number.isFinite(saved) ? Math.max(0, saved) : 0); const current = normalizeInventory(readInventory(), config.cards); let registry: Record<string, string> = {}; try { const value = JSON.parse(window.localStorage.getItem(cardRegistryKey) ?? "{}"); if (value && typeof value === "object") registry = value as Record<string, string>; } catch { registry = {}; } let migrated = false; config.cards.forEach(card => { const stableKey = keyFor(card); const oldKey = registry[stableKey] ?? legacyKeyFor(card); if (!current[stableKey] && oldKey !== stableKey && current[oldKey]) { current[stableKey] = current[oldKey]; migrated = true; } registry[stableKey] = legacyKeyFor(card); }); if (savedCollection.data?.inventory) Object.entries(normalizeInventory(savedCollection.data.inventory as Record<string, number>, config.cards)).forEach(([key, count]) => { if ((current[key] ?? 0) < Number(count)) { current[key] = Number(count); migrated = true; } }); if (migrated) window.localStorage.setItem(inventoryKey, JSON.stringify(current)); window.localStorage.setItem(cardRegistryKey, JSON.stringify(registry)); setInventory(current); setInventoryReady(true); }; if (!savedCollection.isLoading) sync(); const interval = window.setInterval(() => setLocalDate(getLocalDateKey()), 60_000); window.addEventListener("focus", sync); window.addEventListener("storage", sync); return () => { window.clearInterval(interval); window.removeEventListener("focus", sync); window.removeEventListener("storage", sync); }; }, [config.cards, savedCollection.data, savedCollection.isLoading]);
  useEffect(() => { if (!inventoryReady || !twitchStatus.data?.connected) return; syncCollection.mutate({ inventory }); }, [inventory, inventoryReady, twitchStatus.data?.connected]);
  useEffect(() => { if (!objectiveKeys.size) return; const current = normalizeInventory(readInventory(), config.cards); let changed = false; config.cards.forEach(card => { const key = keyFor(card); if (objectiveKeys.has(key) && !current[key]) { current[key] = 1; changed = true; } }); if (changed) { window.localStorage.setItem(inventoryKey, JSON.stringify(current)); setInventory(current); } }, [config.cards, objectiveKeys]);
  const pendingReward = useMemo(() => inventoryReady && !configQuery.isLoading
    ? findPendingTomeReward(config.cards, config.tomes, inventory) : null,
    [config.cards, config.tomes, inventory, inventoryReady, configQuery.isLoading]);
  useEffect(() => {
    try {
      if (!pendingReward) { window.localStorage.removeItem(pendingRewardKey); return; }
      const noticeId = pendingReward.reward.id;
      if (window.localStorage.getItem(pendingRewardKey) !== noticeId) {
        window.localStorage.setItem(pendingRewardKey, noticeId);
        toast.success("Une récompense vous attend dans la Collection.");
      }
    } catch { /* Notification storage is optional; it never controls eligibility. */ }
  }, [pendingReward]);
  useEffect(() => { if (!opening) return; document.body.style.overflow = "hidden"; const close = (event: KeyboardEvent) => { if (event.key === "Escape") event.preventDefault(); }; document.addEventListener("keydown", close); return () => { document.body.style.overflow = ""; document.removeEventListener("keydown", close); }; }, [opening]);
  if (twitchStatus.isLoading) return <div className="min-h-screen bg-black text-foreground"><LoadingLogo label="Vérification de ta connexion Twitch…" fullScreen /></div>;
  if (!twitchStatus.data?.connected) return <TwitchCollectionGate />;
  const openPack = async () => {
    if (opening || openingRequest.current || !inventoryReady || configQuery.isLoading || configQuery.isError) return;
    openingRequest.current = true;
    setPreparingPack(true);
    try {
      const current = mergeCollectionInventories(inventory, normalizeInventory(readInventory(), config.cards), savedCollection.data?.inventory ?? {});
      const synced = await syncCollection.mutateAsync({ inventory: current });
      if (!synced.success) throw new Error("Reconnecte ton compte Twitch pour ouvrir le pack.");
      // The server checks the latest inventory, ignoring deleted references, and grants the reward once.
      const rewardClaim = await claimTomeReward.mutateAsync();
      let next = rewardClaim.inventory;
      let drawn: { result: Result; card: DisplayCard | null };
      if (rewardClaim.claimed) {
        drawn = { result: "reward" as Result, card: { ...rewardClaim.reward, rank: "unique" } };
        window.localStorage.removeItem(pendingRewardKey);
      } else {
        if (dailyPackCount >= dailyPackLimit) { toast.error("La limite de 50 packs pour aujourd’hui est atteinte."); return; }
        const claim = await claimPack.mutateAsync({ localDate });
        if (!claim.allowed) {
          await packStatus.refetch();
          toast.error(claim.reason === "not_connected" ? "Reconnecte ton compte Twitch." : "La limite de 50 packs pour aujourd’hui est atteinte.");
          return;
        }
        trpcUtils.twitch.packStatus.setData({ localDate }, cached => cached ? { ...cached, count: claim.count } : cached);
        const drawnPack = roll(config.drops, config.cards, selectedPack);
        drawn = drawnPack;
        if (drawnPack.card) {
          next = { ...next, [keyFor(drawnPack.card)]: getInventoryCount(next, drawnPack.card) + 1 };
          window.localStorage.setItem(inventoryKey, JSON.stringify(next));
          const saved = await syncCollection.mutateAsync({ inventory: next });
          if (!saved.success) throw new Error("La sauvegarde de la carte a échoué. Reconnecte Twitch.");
          next = saved.inventory;
        }
      }
      window.localStorage.setItem(inventoryKey, JSON.stringify(next));
      setInventory(next);
      trpcUtils.twitch.myCollection.setData(undefined, { inventory: next });
      setResult(drawn.result);
      setWonCard(drawn.card);
      setStage("logo");
      setOpening(true);
      // Skip can reveal immediately; this timer must never send the user back to the pack.
      window.setTimeout(() => setStage(current => current === "logo" ? "pack" : current), 700);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d’ouvrir le pack. Réessaie.");
    } finally {
      openingRequest.current = false;
      setPreparingPack(false);
    }
  };
  return <div className="min-h-screen overflow-x-clip bg-black text-foreground">{!opening && <><PublicHeader /><main className="relative isolate pb-20 pt-10 sm:pt-14"><div className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-fixed bg-center opacity-30" style={{ backgroundImage: "url(/manus-storage/collection-background_6a8e28f5.webp)" }} /><div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,.7),rgba(0,0,0,.93)_38%,#000_80%)]" /><div className="container"><header className="border-b border-white/10 pb-9"><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground"><Package className="h-3.5 w-3.5" />Collection · Inventaire</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-6xl">Ta collection</h1><p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-300">Les cartes sont affichées avec leur image originale. Un même pack peut donner plusieurs fois la même carte.</p></header><div className="mt-5 flex justify-end"><a href="/collection/profil" className="inline-flex items-center gap-2 border border-white/25 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[.12em] text-white transition hover:border-white hover:bg-white hover:text-black"><Crown className="h-3.5 w-3.5" />Mon profil Collection</a></div>{pendingReward && <div className="mt-7 flex items-start gap-4 border border-amber-200/50 bg-amber-950/35 p-4 shadow-[0_0_35px_rgba(251,191,36,.16)]"><div className="grid h-10 w-10 shrink-0 place-items-center border border-amber-200/50 bg-amber-200 text-black"><Bell className="h-5 w-5" /></div><div className="min-w-0"><p className="font-mono text-[10px] uppercase tracking-[.16em] text-amber-200">Récompense disponible</p><p className="mt-1 text-sm font-semibold text-white">Une récompense vous attend.</p><p className="mt-1 text-xs leading-5 text-amber-100/70">Ouvre un pack pour recevoir directement la carte de fin du {pendingReward.tomeTitle}.</p></div></div>}<section className="mt-9 grid gap-8 lg:grid-cols-[minmax(0,330px)_1fr]"><aside className="relative self-start overflow-hidden border border-white/15 bg-zinc-950/85 p-6"><div className="pointer-events-none absolute -right-12 -top-10 h-64 w-44 rotate-6" aria-hidden="true"><div className="absolute -inset-6 bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,.24),transparent_68%)]" /><img src="/manus-storage/pack-luxsword-dore_0df74efe.webp" alt="" className="relative h-full w-full object-contain opacity-35" /></div><div className="relative"><p className="font-mono text-[10px] uppercase tracking-[.15em] text-fuchsia-200">Pack disponible</p><h2 className="mt-3 text-3xl font-extrabold tracking-[-.06em]">Éveil cosmique</h2><p className="mt-3 text-sm leading-6 text-zinc-300">Ouvre un pack pour tenter de gagner une image. Les doublons sont autorisés.</p>{config.packs.length > 1 && <label className="mt-5 block font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">Choisir un pack<select value={selectedPack} onChange={event => setSelectedPack(event.target.value)} className="mt-2 h-10 w-full border border-white/20 bg-black px-3 text-sm text-white">{config.packs.map(pack => <option key={pack.id} value={pack.id}>{pack.title}</option>)}</select></label>}<div className="mt-8 flex items-center gap-3 border border-white/15 bg-black/30 p-3"><div className="grid h-10 w-10 place-items-center bg-white text-black"><Sparkles className="h-5 w-5" /></div><div><p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">Contenu possible</p><p className="mt-1 text-sm font-bold">{config.cards.length} carte{config.cards.length > 1 ? "s" : ""} configurée{config.cards.length > 1 ? "s" : ""}</p></div></div><button type="button" onClick={openPack} disabled={opening || preparingPack || !inventoryReady || configQuery.isLoading || configQuery.isError || (!pendingReward && (!config.cards.length || packsRemaining === 0))} className="mt-6 flex h-12 w-full items-center justify-center gap-2 bg-white font-mono text-[10px] uppercase tracking-[.14em] text-black transition hover:bg-zinc-200 disabled:opacity-60">{opening || preparingPack ? "Préparation du pack…" : pendingReward ? "Ouvrir et recevoir la récompense" : packsRemaining === 0 ? "Limite quotidienne atteinte" : "Ouvrir un pack"}<ChevronRight className="h-4 w-4" /></button><p className="mt-3 text-center text-[11px] text-zinc-400">{pendingReward ? "Carte récompense garantie · sans utiliser un pack quotidien" : `${emptyRate}% de chance que le pack soit vide · doublons autorisés`}</p><p className={`mt-2 text-center font-mono text-[10px] uppercase tracking-[.12em] ${packsRemaining === 0 ? "text-red-300" : "text-zinc-500"}`}>{packsRemaining} pack{packsRemaining > 1 ? "s" : ""} restant{packsRemaining > 1 ? "s" : ""} aujourd’hui · limite 50</p></div></aside><section><div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Tes cartes</h2></div><div className="flex flex-col gap-2 sm:flex-row sm:items-center"><button type="button" onClick={() => setShowAll(true)} className="inline-flex min-h-10 w-full items-center justify-center gap-2 border border-white/25 px-3 py-2 font-mono text-[9px] uppercase tracking-[.12em] text-white hover:border-white sm:w-auto"><PackageOpen className="h-3.5 w-3.5" />Voir toute ta collection</button><span className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">{totalCards} obtenue{totalCards > 1 ? "s" : ""}</span></div></div><div className="grid grid-cols-2 items-start justify-items-center gap-3 sm:grid-cols-3 lg:grid-cols-4">{config.cards.map(card => <ImageSlot key={keyFor(card)} card={card} count={getInventoryCount(inventory, card) ?? 0} onOpen={() => setSelectedCard(card)} />)}{Array.from({ length: Math.max(0, 8 - config.cards.length) }).map((_, index) => <EmptySlot key={index} index={config.cards.length + index + 1} />)}</div></section></section><section className="mt-12 border-t border-white/10 pt-8"><div className="flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Taux gérés par l’administration</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Chance par ouverture</h2></div><span className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">100%</span></div><div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{config.drops.map(drop => <DropRow key={drop.rank} drop={drop} />)}</div><p className="mt-4 flex items-center gap-2 text-xs text-zinc-400"><Zap className="h-3.5 w-3.5" />Le visionnage peut débloquer plusieurs cartes selon les objectifs configurés sur chaque playlist.</p><div className="mt-6 border border-fuchsia-300/20 bg-fuchsia-950/20 p-4"><div className="flex items-center justify-between gap-3"><p className="font-mono text-[10px] uppercase tracking-[.13em] text-fuchsia-200">Progression alternative</p><p className="font-mono text-xs text-white">{formatReplayTimestamp(Math.floor(watchSeconds))}</p></div><div className="mt-3 h-2 bg-black/50"><div className="h-full bg-fuchsia-200" style={{ width: `${Math.min(100, watchSeconds / maxObjectiveSeconds * 100)}%` }} /></div><p className="mt-2 text-xs text-zinc-400">Objectifs actifs : {playlistGoals.length} objectif{playlistGoals.length > 1 ? "s" : ""} de playlist.</p></div></section><section className="mt-8 grid gap-4 sm:grid-cols-3"><Stat icon={<Trophy />} label="Rang maximum" value={ranksConfigured.at(-1) ?? "—"} /><Stat icon={<Star />} label="Cartes obtenues" value={String(totalCards)} /><Stat icon={<Crown />} label="Doublons" value={String(Math.max(0, totalCards - config.cards.filter(card => (getInventoryCount(inventory, card) ?? 0) > 0).length))} /></section></div></main></>}{selectedCard && <CardViewer card={selectedCard} onClose={() => setSelectedCard(null)} />}{showAll && <CollectionAlbum config={config} inventory={inventory} onClose={() => setShowAll(false)} onOpenCard={setSelectedCard} />}{opening && <PackOpening stage={stage} result={result} card={wonCard} onReveal={() => { playRevealSound(result); setStage("charge"); window.setTimeout(() => setStage("burst"), 1050); }} onSkip={() => { playRevealSound(result); setStage("burst"); }} onCollection={() => setOpening(false)} />}{completionCelebration && <TomeCompletionCelebration tomeTitle={completionCelebration.tomeTitle} reward={completionCelebration.reward} onClose={() => setCompletionCelebration(null)} />}</div>;
  }
function TwitchCollectionGate() { return <main className="grid min-h-screen place-items-center bg-black px-5 text-white"><section className="w-full max-w-lg border border-white/15 bg-white/[.035] p-7 text-center shadow-[0_25px_80px_rgba(0,0,0,.5)] sm:p-10"><div className="mx-auto grid h-14 w-14 place-items-center border border-white/25 bg-white text-black"><Radio className="h-6 w-6" /></div><p className="mt-7 font-mono text-[10px] uppercase tracking-[.2em] text-fuchsia-200">Collection sécurisée</p><h1 className="mt-3 text-3xl font-extrabold tracking-[-.06em] sm:text-5xl">Connecte Twitch pour entrer</h1><p className="mt-4 text-sm leading-6 text-zinc-400">La collection, les packs et ton inventaire sont réservés aux visiteurs connectés avec leur compte Twitch.</p><button type="button" onClick={() => { window.location.href = "/api/twitch/login"; }} className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 bg-white px-5 font-mono text-[10px] uppercase tracking-[.14em] text-black transition hover:bg-zinc-200">Se connecter avec Twitch<ChevronRight className="h-4 w-4" /></button><a href="/" className="mt-5 inline-block text-xs text-zinc-500 underline underline-offset-4 hover:text-white">Retourner à l’accueil</a></section></main>; }
 function TomeCompletionCelebration({ tomeTitle, reward, onClose }: { tomeTitle: string; reward: DisplayCard; onClose: () => void }) { return <div className="fixed inset-0 z-[140] flex items-center justify-center overflow-hidden bg-black/95 p-5" role="dialog" aria-modal="true" aria-label="Récompense de tome"><div className="tome-celebration-rays pointer-events-none absolute inset-[-30%]" /><div className="relative w-full max-w-md text-center"><p className="font-mono text-[10px] uppercase tracking-[.3em] text-amber-200">Tome complété</p><h2 className="mt-3 text-4xl font-extrabold tracking-[-.07em] text-white sm:text-5xl">Récompense surprise</h2><p className="mt-3 text-sm text-zinc-300">{tomeTitle} est terminé. Une nouvelle carte a été ajoutée à ta collection.</p><div className="db-reveal-reward mx-auto mt-8 w-[min(72vw,300px)]"><img src={reward.imageUrl} alt={reward.name} className="mx-auto aspect-[2/3] w-full object-contain shadow-[0_0_90px_rgba(251,191,36,.75)]" /></div><p className="mt-5 font-bold text-amber-100">{reward.name} · Rang {rankLabel(reward.rank)}</p><button type="button" onClick={onClose} className="mt-7 inline-flex h-11 items-center justify-center border border-white bg-white px-5 font-mono text-[10px] uppercase tracking-[.14em] text-black hover:bg-zinc-200">Continuer</button></div></div>; }
export function CollectionAlbum({ config, inventory, onClose, onOpenCard }: {
  config: { cards: Card[]; packs: Pack[]; tomes: Tome[] };
  inventory: Record<string, number>;
  onClose: () => void;
  onOpenCard: (card: DisplayCard) => void;
}) {
  const [tomeId, setTomeId] = useState(config.tomes[0]?.id ?? "");
  const [filter, setFilter] = useState<CollectionStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [rankFilter, setRankFilter] = useState<CollectionRankFilter>("all");
  const tome = config.tomes.find(item => item.id === tomeId) ?? config.tomes[0];
  const cards = useMemo(() => {
    const cards = getTomeCards(config.cards, tome);
    const rawKeys = cards.map(keyFor);
    if (tome?.id !== "tome-1") cards.sort((a, b) =>
      (tome?.cardPositions?.[keyFor(a)] ?? rawKeys.indexOf(keyFor(a))) -
      (tome?.cardPositions?.[keyFor(b)] ?? rawKeys.indexOf(keyFor(b)))
    );
    return cards;
  }, [config.cards, tome]);

  // Always compute progression and eligibility on the entire tome, never visibleCards.
  const progress = getTomeProgress(config.cards, tome, inventory);
  const tomeComplete = progress.complete;
  const lockedCount = progress.total - progress.owned;
  const reward = getTomeRewardCard(tome);
  const rewardCount = reward ? Number(inventory[reward.id] ?? 0) : 0;
  const rewardCard = reward && rewardCount > 0 ? reward : null;
  const filters = { search, rank: rankFilter, status: filter };
  const visibleCards = filterCollectionCards(cards, inventory, filters);
  const showReward = Boolean(reward && matchesCollectionFilters(reward, rewardCount, filters));
  const visibleCount = visibleCards.length + Number(showReward);
  const filtersActive = Boolean(search.trim()) || rankFilter !== "all" || filter !== "all";
  const resetFilters = () => { setSearch(""); setRankFilter("all"); setFilter("all"); };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  return (
    <div className="fixed inset-0 z-[110] isolate overflow-y-auto overscroll-contain bg-zinc-950 text-white [scrollbar-gutter:stable]" role="dialog" aria-modal="true" aria-label="Toute ta collection">
      {/* Fixed siblings cover the viewport even when a long tome scrolls. */}
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={tome?.backgroundImageUrl ? { backgroundImage: `url(${tome.backgroundImageUrl})` } : undefined}
        aria-hidden="true"
      />
      <div className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(180deg,rgba(9,9,11,.42),rgba(9,9,11,.58))]" aria-hidden="true" />
      <div className="relative z-10 mx-auto w-full max-w-7xl space-y-5 px-4 py-5 sm:space-y-6 sm:px-8 sm:py-8">
        <header className="border border-white/15 bg-black/55 p-4 shadow-lg backdrop-blur-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[.16em] text-fuchsia-200">Album de collection</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-[-.05em] sm:text-5xl">Toute ta collection</h2>
              <p className="mt-3 text-sm leading-6 text-zinc-300">Consulte tous les tomes et retrouve tes cartes par nom ou par rang.</p>
            </div>
            <button type="button" onClick={onClose} className="grid h-11 w-11 shrink-0 place-items-center border border-white/30 bg-black/40 text-white transition hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Fermer toute la collection">
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-5" aria-label="Choisir un tome">
            {config.tomes.map(item => (
              <button type="button" key={item.id} onClick={() => setTomeId(item.id)} aria-pressed={item.id === tome?.id} className={`min-h-10 border px-4 py-2 font-mono text-[10px] uppercase tracking-[.12em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${item.id === tome?.id ? "border-white bg-white text-black" : "border-white/25 bg-black/30 text-white hover:border-white/60"}`}>
                {item.title}
              </button>
            ))}
          </nav>
        </header>

        {tome && (
          <section className="space-y-5 border border-white/15 bg-black/55 p-4 shadow-lg backdrop-blur-sm sm:p-6" aria-label={`Progression et filtres du ${tome.title}`}>
            <div>
              <h3 className="text-xl font-bold tracking-[-.035em]">{tome.title}</h3>
              {tome.description && <p className="mt-2 text-sm leading-6 text-zinc-300">{tome.description}</p>}
              <p className="mt-3 font-mono text-[10px] uppercase leading-5 tracking-[.12em] text-amber-200">
                {progress.owned} carte{progress.owned > 1 ? "s" : ""} obtenue{progress.owned > 1 ? "s" : ""} sur {progress.total} · {lockedCount} verrouillée{lockedCount > 1 ? "s" : ""}
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={`Progression du ${tome.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.percent)} aria-valuetext={`${progress.owned} cartes obtenues sur ${progress.total}`}>
                <div className="h-full bg-amber-200" style={{ width: `${progress.percent}%` }} />
              </div>
            </div>

            <div className="grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-[minmax(0,1fr)_190px]">
              <label className="block text-xs font-medium text-zinc-300" htmlFor="collection-card-search">
                Rechercher par nom
                <span className="relative mt-2 block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input id="collection-card-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nom d’une carte…" className="h-11 w-full border border-white/20 bg-black/55 pl-10 pr-3 text-sm text-white placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70" />
                </span>
              </label>
              <label className="block text-xs font-medium text-zinc-300" htmlFor="collection-card-rank">
                Filtrer par rang
                <select id="collection-card-rank" value={rankFilter} onChange={event => setRankFilter(event.target.value as CollectionRankFilter)} className="mt-2 h-11 w-full border border-white/20 bg-zinc-950 px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
                  <option value="all">Tous les rangs</option>
                  {collectionRanks.map(rank => <option key={rank} value={rank}>Rang {rankLabel(rank)}</option>)}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par statut">
              {([
                ["all", "Toutes"], ["obtained", "Obtenues"], ["locked", "Verrouillées"], ["duplicates", "Doublons"],
              ] as const).map(([value, label]) => (
                <button type="button" key={value} onClick={() => setFilter(value)} aria-pressed={filter === value} className={`min-h-10 border px-3 py-2 font-mono text-[9px] uppercase tracking-[.12em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${filter === value ? "border-white bg-white text-black" : "border-white/20 bg-black/30 text-zinc-300 hover:border-white/60"}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <p className="text-xs leading-5 text-zinc-300" role="status" aria-live="polite">
                {visibleCount} carte{visibleCount > 1 ? "s" : ""} affichée{visibleCount > 1 ? "s" : ""}{showReward ? " · récompense incluse" : ""}. Progression du tome inchangée par les filtres.
              </p>
              {filtersActive && <button type="button" onClick={resetFilters} className="min-h-10 text-xs text-white underline underline-offset-4 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Réinitialiser les filtres</button>}
            </div>
          </section>
        )}

        <section className="border border-white/10 bg-black/20 p-3 sm:p-5" aria-label={`Cartes du ${tome?.title ?? "tome"}`}>
          {visibleCount > 0 ? (
            <div className="grid grid-cols-2 items-start justify-items-center gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5">
              {showReward && reward && (rewardCard ? (
                <ImageSlot key={rewardCard.id} card={rewardCard} count={rewardCount} onOpen={() => onOpenCard(rewardCard)} />
              ) : (
                <div className="grid aspect-[2/3] w-full max-w-[220px] place-items-center border border-amber-200/30 bg-black/60 p-3 text-center sm:p-4">
                  <div className="min-w-0">
                    <div className="mx-auto grid h-8 w-8 place-items-center border border-amber-200/40 bg-black sm:h-12 sm:w-12"><Lock className="h-4 w-4 text-amber-200 sm:h-6 sm:w-6" /></div>
                    <p className="mt-3 font-mono text-[8px] uppercase leading-3 tracking-[.06em] text-amber-100 sm:mt-4 sm:text-[9px] sm:leading-4 sm:tracking-[.1em]">{tomeComplete ? "Récompense disponible" : "Récompense verrouillée"}</p>
                    <p className="mt-2 font-mono text-[9px] text-amber-200">Rang Unique</p>
                    <p className="mt-2 line-clamp-2 break-words text-[11px] leading-4 text-amber-100/80 sm:text-xs" title={reward.name}>{reward.name}</p>
                    <p className="mt-2 text-[10px] leading-3 text-zinc-300 sm:text-[11px] sm:leading-4">{tomeComplete ? "Ouvre un pack pour la recevoir" : `Termine ${tome?.title}`}</p>
                  </div>
                </div>
              ))}
              {visibleCards.map(card => <ImageSlot key={keyFor(card)} card={card} count={getInventoryCount(inventory, card) ?? 0} onOpen={() => onOpenCard(card)} />)}
            </div>
          ) : (
            <div className="border border-dashed border-white/20 bg-black/55 px-5 py-12 text-center">
              <Search className="mx-auto h-6 w-6 text-zinc-400" />
              <p className="mt-4 text-sm font-semibold text-white">Aucune carte ne correspond aux filtres.</p>
              <p className="mt-2 text-xs leading-5 text-zinc-300">Essaie un autre nom, un autre rang ou un autre statut.</p>
              {filtersActive && <button type="button" onClick={resetFilters} className="mt-5 min-h-10 border border-white/30 px-4 py-2 text-xs text-white hover:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Réinitialiser les filtres</button>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ImageSlot({ card, count, onOpen }: { card: DisplayCard; count: number; onOpen: () => void }) {
  if (!count) return (
    <div className="grid aspect-[2/3] w-full max-w-[220px] place-items-center border border-dashed border-white/25 bg-black/55 p-3 text-center sm:p-4">
      <div className="min-w-0">
        <div className="mx-auto grid h-8 w-8 place-items-center border border-white/25 bg-black sm:h-12 sm:w-12"><Lock className="h-4 w-4 text-white sm:h-6 sm:w-6" /></div>
        <p className="mt-3 font-mono text-[8px] uppercase leading-3 tracking-[.06em] text-zinc-200 sm:mt-4 sm:text-[9px] sm:leading-4 sm:tracking-[.1em]">Carte à débloquer</p>
        <p className="mt-2 line-clamp-2 break-words text-[11px] leading-4 text-zinc-300 sm:text-xs" title={card.name}>{card.name}</p>
        <p className={`mt-2 font-mono text-[9px] uppercase tracking-[.1em] ${rankTone[card.rank]}`}>Rang {rankLabel(card.rank)}</p>
        <p className="mt-2 hidden text-[11px] leading-4 text-zinc-400 sm:block">Obtiens-la avec un pack</p>
      </div>
    </div>
  );
  return (
    <button type="button" onClick={onOpen} aria-label={`Ouvrir ${card.name}, rang ${rankLabel(card.rank)}, ${count} exemplaire${count > 1 ? "s" : ""}`} className="group relative flex aspect-[2/3] w-full max-w-[220px] flex-col overflow-hidden border border-white/25 bg-black/70 text-left transition hover:border-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
      <div className="flex min-h-0 flex-1 items-center justify-center p-2">
        <img src={card.imageUrl} alt={card.name} loading="lazy" className="h-full w-full object-contain" />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-black/75 px-2 py-2 sm:px-3">
        <span className={`font-mono text-[9px] uppercase tracking-[.1em] ${rankTone[card.rank]}`}>Rang {rankLabel(card.rank)}</span>
        <span className="font-mono text-xs font-bold text-white">×{count}</span>
      </div>
      <span className="absolute right-2 top-2 inline-flex items-center gap-1 border border-white/50 bg-black/70 px-2 py-1 font-mono text-[8px] uppercase tracking-[.1em] text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"><Maximize2 className="h-3 w-3" />Ouvrir</span>
    </button>
  );
}
function CardViewer({ card, onClose }: { card: DisplayCard; onClose: () => void }) { const fileName = `${card.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-rang-${card.rank}.png`; return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-5" role="dialog" aria-modal="true" aria-label={`Carte ${card.name} en plein écran`}><button type="button" onClick={onClose} className="absolute right-5 top-5 grid h-11 w-11 place-items-center border border-white/30 text-white hover:border-white" aria-label="Fermer le plein écran"><X className="h-5 w-5" /></button><div className="flex max-h-[92vh] max-w-[92vw] flex-col items-center"><img src={card.imageUrl} alt={card.name} className="max-h-[78vh] max-w-full object-contain" /><p className="mt-4 text-center text-sm font-bold text-white">{card.name} · Rang {rankLabel(card.rank)}</p><a href={card.imageUrl} download={fileName} className="mt-4 inline-flex h-11 items-center gap-2 border border-white bg-white px-5 font-mono text-[10px] uppercase tracking-[.14em] text-black hover:bg-zinc-200"><Download className="h-4 w-4" />{card.rank === "unique" ? "Télécharger la carte Unique" : "Télécharger la carte"}</a></div></div>; }
function EmptySlot({ index }: { index: number }) { return <div className="grid aspect-[2/3] w-full max-w-[220px] place-items-center border border-dashed border-white/20 bg-black/35 p-4 text-center"><div><Package className="mx-auto h-5 w-5 text-zinc-600" /><p className="mt-4 font-mono text-[9px] uppercase tracking-[.1em] text-zinc-500">Case {String(index).padStart(2, "0")}</p><p className="mt-1 text-xs text-zinc-600">Vide</p></div></div>; }
function DropRow({ drop }: { drop: Drop }) { const tone = drop.rank === "empty" ? "text-zinc-300" : rankTone[drop.rank]; return <div className="flex items-center gap-3 border border-white/20 bg-black/40 p-3"><div className={`grid h-10 w-10 place-items-center border border-current bg-black text-xl font-black ${tone}`}>{drop.rank === "empty" ? "—" : drop.rank}</div><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p className={`font-bold ${tone}`}>{drop.label}</p><p className="font-mono text-sm font-bold">{drop.rate}%</p></div><div className="mt-2 h-1.5 overflow-hidden bg-white/10"><div className={`h-full bg-current ${tone}`} style={{ width: `${drop.rate}%` }} /></div></div></div>; }
function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className="flex items-center gap-3 border border-white/10 bg-black/35 p-4"><span className="text-fuchsia-200 [&>svg]:h-5 [&>svg]:w-5">{icon}</span><div><p className="text-xl font-bold">{value}</p><p className="mt-1 font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">{label}</p></div></div>; }
function PackOpening({ stage, result, card, onReveal, onSkip, onCollection }: { stage: "logo" | "pack" | "charge" | "burst"; result: Result; card: DisplayCard | null; onReveal: () => void; onSkip: () => void; onCollection: () => void }) { const [pull, setPull] = useState(0); const [fullscreen, setFullscreen] = useState(false); const rank = card ? rankLabel(card.rank) : result === "empty" ? "—" : result === "reward" ? "Unique" : result; const theme = result === "reward" ? "border-amber-200 bg-amber-950/40 text-amber-100 shadow-[0_0_150px_rgba(251,191,36,.95)]" : result === "empty" ? "border-white/30 bg-white/[.04] text-zinc-200" : result === "S" ? "border-fuchsia-200 bg-fuchsia-950/30 text-fuchsia-100 shadow-[0_0_110px_rgba(217,70,239,.75)]" : result === "A" ? "border-orange-200 bg-orange-950/25 text-orange-100 shadow-[0_0_95px_rgba(251,146,60,.6)]" : result === "B" ? "border-amber-100 bg-amber-950/25 text-amber-100 shadow-[0_0_80px_rgba(251,191,36,.5)]" : result === "C" ? "border-emerald-200 bg-emerald-950/20 text-emerald-100 shadow-[0_0_65px_rgba(52,211,153,.4)]" : result === "D" ? "border-sky-200 bg-sky-950/20 text-sky-100 shadow-[0_0_58px_rgba(56,189,248,.35)]" : "border-white/70 bg-white/[.08] text-white shadow-[0_0_48px_rgba(255,255,255,.35)]"; const screenTone = result === "reward" ? "pack-screen-reward" : result === "S" ? "pack-screen-s" : result === "A" ? "pack-screen-a" : result === "B" ? "pack-screen-b" : result === "C" ? "pack-screen-c" : result === "D" ? "pack-screen-d" : result === "E" ? "pack-screen-e" : result === "empty" ? "pack-screen-empty" : "pack-screen-neutral"; const burstClass = result === "reward" ? "db-reveal-reward" : result === "S" ? "db-reveal-s" : result === "A" ? "db-reveal-a" : result === "B" ? "db-reveal-b" : result === "empty" ? "db-reveal-empty" : "db-reveal-standard"; const reveal = () => { setPull(100); onReveal(); }; return <div className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden px-5 pack-screen ${stage === "logo" || stage === "pack" ? "pack-screen-neutral" : screenTone}`} role="dialog" aria-modal="true" aria-label="Ouverture manuelle du pack"><button type="button" onClick={onSkip} className="absolute right-5 top-5 z-20 inline-flex h-10 items-center gap-2 border border-white/35 bg-black/40 px-3 font-mono text-[9px] uppercase tracking-[.14em] text-white transition hover:border-white hover:bg-white hover:text-black" aria-label="Passer l’animation"><SkipForward className="h-3.5 w-3.5" />Passer l’animation</button><div className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:42px_42px]" /><div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,.1),transparent_30%,#050505_78%)]" /><div className="relative w-full max-w-md text-center">{stage === "logo" && <div className="animate-[pulse_900ms_ease-in-out_infinite]"><img src="/manus-storage/luxsword-logo-transparent_de95a242.webp" alt="Luxsword_ Streaming" className="mx-auto h-28 w-28 object-contain drop-shadow-[0_0_42px_rgba(255,255,255,.45)]" /><p className="mt-7 font-mono text-[10px] uppercase tracking-[.34em] text-white">Luxsword_ Streaming</p><p className="mt-3 text-sm text-zinc-400">Prépare ton ouverture.</p></div>}{stage === "pack" && <div><div className="relative mx-auto h-72 w-48 overflow-visible border-2 border-amber-200/70 bg-black shadow-[0_0_44px_rgba(251,191,36,.32)] transition-transform duration-300" style={{ transform: `translateX(${pull * .08}px) rotate(${pull * .015}deg)` }}><img src="/manus-storage/pack-luxsword-dore_0df74efe.webp" alt="Pack Luxsword_ noir et doré" className="block h-full w-full scale-[1.28] object-cover transition-transform duration-300" /><div className="absolute -top-1 left-0 right-0 h-5 overflow-visible border-t-2 border-dashed border-white/70"><div className="absolute -top-14 left-0 z-20 grid h-20 w-16 cursor-ew-resize place-items-center drop-shadow-[0_0_18px_rgba(255,255,255,.95)]" style={{ left: `${pull * 1.55}%`, touchAction: "none" }} onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={event => { if (event.buttons) { const next = Math.max(0, Math.min(100, ((event.clientX - event.currentTarget.parentElement!.getBoundingClientRect().left) / event.currentTarget.parentElement!.getBoundingClientRect().width) * 100)); setPull(next); if (next >= 92) reveal(); } }} onPointerUp={() => { if (pull >= 92) reveal(); }} aria-label="Faire glisser l’épée du logo de gauche à droite"><img src="/manus-storage/luxsword-sword-only_8649767a.png" alt="Épée du logo Luxsword_" draggable="false" className="h-16 w-16 rotate-[60deg] object-contain drop-shadow-[0_0_18px_rgba(255,255,255,.95)]" /></div></div></div><p className="mt-9 font-mono text-[11px] uppercase tracking-[.24em] text-white">{pull >= 92 ? "Ouverture…" : "Fais glisser l’épée de gauche vers la droite"}</p><div className="mx-auto mt-4 h-1.5 w-64 overflow-hidden bg-white/10"><div className="h-full bg-white transition-all" style={{ width: `${pull}%` }} /></div><p className="mt-2 text-xs text-zinc-500">L’épée du logo ouvre le pack</p></div>}{stage === "charge" && <div className={`relative mx-auto grid h-72 w-72 place-items-center ${burstClass}`}><div className="db-energy-ring absolute inset-3 rounded-full border border-white/70" /><div className="db-energy-ring db-energy-ring-delay absolute inset-10 rounded-full border border-white/40" /><div className="db-rays absolute inset-0" /><div className="relative z-10 text-center"><Zap className="mx-auto h-14 w-14 animate-pulse text-white" /><p className="mt-6 font-mono text-[10px] uppercase tracking-[.3em] text-white">{result === "reward" ? "Récompense ultime" : "Énergie détectée"}</p><p className="mt-2 text-sm text-zinc-400">La carte arrive…</p></div></div>}{stage === "burst" && <div className="relative text-center">{card ? <div className={`mx-auto flex h-[52vh] max-h-[520px] w-[min(78vw,360px)] max-w-full items-center justify-center ${burstClass}`}><img src={card.imageUrl} alt={card.name} className="block max-h-full max-w-full object-contain" /></div> : <div className={`mx-auto grid h-44 w-44 place-items-center rounded-full border ${theme} ${burstClass}`}><Package className="h-20 w-20" /></div>}<p className="mt-8 font-mono text-[11px] uppercase tracking-[.28em] text-white">{result === "empty" ? "Pack vide" : result === "reward" ? `Récompense du tome obtenue · Rang ${rank}` : `Rang ${rank} obtenu`}</p><p className="mt-3 text-sm text-zinc-400">{result === "empty" ? "La prochaine ouverture sera peut-être la bonne." : result === "reward" ? "Tu as complété le tome : la récompense surprise est à toi !" : "La carte a été ajoutée à ta collection."}</p>{card && <div className="mt-5 flex flex-wrap justify-center gap-2"><button type="button" onClick={() => setFullscreen(true)} className="inline-flex h-10 items-center gap-2 border border-white/30 px-3 font-mono text-[9px] uppercase tracking-[.12em] text-white hover:border-white"><Maximize2 className="h-3.5 w-3.5" />Plein écran</button><a href={card.imageUrl} download={`${card.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-rang-${card.rank}.png`} className="inline-flex h-10 items-center gap-2 border border-white/30 px-3 font-mono text-[9px] uppercase tracking-[.12em] text-white hover:border-white"><Download className="h-4 w-4" />{card.rank === "unique" ? "Télécharger · Unique" : "Télécharger"}</a></div>}<button type="button" onClick={onCollection} className="mt-8 inline-flex h-12 items-center gap-3 border border-white bg-white px-7 font-mono text-[10px] uppercase tracking-[.16em] text-black transition hover:bg-zinc-200"><Package className="h-4 w-4" />Voir ma collection<ChevronRight className="h-4 w-4" /></button></div>}{fullscreen && card && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-5" role="dialog" aria-modal="true" aria-label="Carte en plein écran"><button type="button" onClick={() => setFullscreen(false)} className="absolute right-5 top-5 grid h-11 w-11 place-items-center border border-white/30 text-white" aria-label="Fermer le plein écran"><X className="h-5 w-5" /></button><div className="flex flex-col items-center"><img src={card.imageUrl} alt={card.name} className="max-h-[78vh] max-w-[92vw] object-contain" /><p className="mt-4 text-center text-sm font-bold text-white">{card.name} · Rang {rankLabel(card.rank)}</p></div><a href={card.imageUrl} download={`${card.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-rang-${card.rank}.png`} className="absolute bottom-6 inline-flex h-11 items-center gap-2 border border-white bg-white px-5 font-mono text-[10px] uppercase tracking-[.14em] text-black"><Download className="h-4 w-4" />{card.rank === "unique" ? "Télécharger l’image · Unique" : "Télécharger l’image"}</a></div>}</div><p className="absolute bottom-6 left-0 right-0 text-center font-mono text-[9px] uppercase tracking-[.16em] text-zinc-600">{stage === "burst" ? "Continue uniquement avec le bouton" : stage === "charge" ? "Prépare-toi à la révélation" : "Épée du logo · gauche → droite"}</p></div>; }
