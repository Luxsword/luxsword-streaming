import "../collection-modern.css";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  ChevronRight,
  Crown,
  Download,
  Gem,
  Lock,
  LogOut,
  Maximize2,
  Package,
  PackageOpen,
  SkipForward,
  Sparkles,
  Star,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import PublicHeader from "@/components/PublicHeader";
import { trpc } from "@/lib/trpc";
import { siTwitch } from "simple-icons";
import { formatReplayTimestamp } from "@shared/replayProgress";
import LoadingLogo from "@/components/LoadingLogo";
import MissingCardRecommendations from "@/components/MissingCardRecommendations";
import TomeMilestones from "@/components/TomeMilestones";
import { collectionSummary } from "@shared/collectionInsights";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";
import { usePublicTranslation } from "@/hooks/usePublicTranslation";
import packTemplateHtml from "./Ouverture_du_pack_LX.html?raw";
import { packCardRenderingStyles } from "@/lib/packCardRendering";
import {
  findPendingTomeReward,
  getTomeCards,
  getTomeProgress,
  getTomeRewardCard,
  type TomeRewardRank,
} from "@shared/collectionProgress";
import {
  collectionRanks,
  filterCollectionCards,
  type CollectionFilters,
} from "@shared/collectionFilters";

type Rank = "E" | "D" | "C" | "B" | "A" | "S";
type Card = {
  id?: string;
  name: string;
  rank: Rank;
  imageUrl: string;
  imageKey?: string | null;
  position?: number;
  packIds?: string[];
};
type DisplayCard = Omit<Card, "rank"> & { rank: Rank | TomeRewardRank };
type Pack = { id: string; title: string };
type Tome = {
  id: string;
  title: string;
  description?: string;
  slots: number;
  cardKeys: string[];
  cardPositions?: Record<string, number>;
  backgroundImageUrl?: string | null;
  completionReward?: {
    name: string;
    rank: TomeRewardRank;
    imageUrl: string;
    imageKey?: string | null;
  } | null;
};
type Drop = { rank: "empty" | Rank; label: string; rate: number };
type Result = "empty" | Rank | "reward";
type DrawnCard = {
  result: Result;
  card: DisplayCard | null;
  nothingItem: NothingItem | null;
};
type NothingItem = {
  name: string;
  icon: string;
  accent: string;
  description: string;
};

const watchKey = "luxsword:collection:dragon-ball-xenoverse-seconds";
const inventoryKeyPrefix = "luxsword:collection:inventory";
const pendingRewardKeyPrefix = "luxsword:collection:pending-reward";
const cardRegistryKey = "luxsword:collection:card-registry";
const dailyPackLimit = 35;
const packResetHour = 20;

function playMobilePackOpeningAudio(enabled = true) {
  if (!enabled) return;
  if (
    typeof window === "undefined" ||
    !window.matchMedia("(max-width: 768px)").matches
  )
    return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;
    const audio = new AudioContextClass();
    void audio.resume();
    const now = audio.currentTime;
    const rise = audio.createOscillator();
    const riseGain = audio.createGain();
    rise.type = "sawtooth";
    rise.frequency.setValueAtTime(80, now);
    rise.frequency.exponentialRampToValueAtTime(1500, now + 3.2);
    riseGain.gain.setValueAtTime(0.0001, now);
    riseGain.gain.exponentialRampToValueAtTime(0.11, now + 2.4);
    riseGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
    rise.connect(riseGain).connect(audio.destination);
    rise.start(now);
    rise.stop(now + 3.25);
    const sub = audio.createOscillator();
    const subGain = audio.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(40, now);
    sub.frequency.exponentialRampToValueAtTime(300, now + 3.2);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(0.2, now + 2.5);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
    sub.connect(subGain).connect(audio.destination);
    sub.start(now);
    sub.stop(now + 3.25);
    window.setTimeout(() => void audio.close(), 3800);
  } catch {
    // Les navigateurs mobiles peuvent refuser Web Audio ; l’iframe réessaie au toucher.
  }
}

function getLocalDateKey(now = new Date()) {
  if (now.getHours() < packResetHour) now.setDate(now.getDate() - 1);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
const defaultConfig = {
  cards: [
    {
      name: "Spargu · Dragon céleste",
      rank: "B" as Rank,
      imageUrl: "/manus-storage/spargu-b_23e8aabf.png",
      position: 1,
      packIds: ["default"],
    },
    {
      name: "Spargu le héros",
      rank: "S" as Rank,
      imageUrl: "/manus-storage/spargu-hero_65e16c7a.png",
      position: 2,
      packIds: ["default"],
    },
  ],
  drops: [
    { rank: "empty" as const, label: "Aucune carte", rate: 65 },
    { rank: "E" as Rank, label: "Rang E", rate: 12.89 },
    { rank: "D" as Rank, label: "Rang D", rate: 10.31 },
    { rank: "C" as Rank, label: "Rang C", rate: 7.73 },
    { rank: "B" as Rank, label: "Rang B", rate: 2.58 },
    { rank: "A" as Rank, label: "Rang A", rate: 1.03 },
    { rank: "S" as Rank, label: "Rang S", rate: 0.46 },
  ],
  packs: [{ id: "default", title: "Pack principal" }],
  tomes: [
    {
      id: "tome-1",
      title: "Tome 1",
      description: "Première collection",
      slots: 8,
      cardKeys: [] as string[],
      cardPositions: {} as Record<string, number>,
      completionReward: {
        name: "Carte récompense · Tome 1",
        rank: "unique" as const,
        imageUrl: "/manus-storage/tome-1-completion-reward_6b6eaddb.png",
        imageKey: "tome-1-completion-reward",
      },
    },
  ],
};
const rankTone: Record<string, string> = {
  E: "text-zinc-300",
  D: "text-sky-300",
  C: "text-emerald-300",
  B: "text-amber-200",
  A: "text-orange-300",
  S: "text-fuchsia-200",
  unique: "text-amber-200",
};
const rankBorderTone: Record<string, string> = {
  E: "border-zinc-300/80 shadow-[0_0_18px_rgba(212,212,216,.22)]",
  D: "border-sky-300/80 shadow-[0_0_18px_rgba(125,211,252,.28)]",
  C: "border-emerald-300/80 shadow-[0_0_18px_rgba(110,231,183,.26)]",
  B: "border-amber-200/90 shadow-[0_0_18px_rgba(253,230,138,.3)]",
  A: "border-orange-300/90 shadow-[0_0_18px_rgba(253,186,116,.32)]",
  S: "border-fuchsia-200/90 shadow-[0_0_18px_rgba(245,208,254,.38)]",
  unique: "border-amber-200/90 shadow-[0_0_22px_rgba(253,230,138,.38)]",
};
type CardDisplayMode = "authentic" | "rank";
function rankLabel(rank: DisplayCard["rank"]) {
  return rank === "unique" ? "Unique" : rank;
}
function legacyKeyFor(card: Card) {
  return `${card.rank}:${card.imageUrl}`;
}
function cardId(card: Pick<Card, "name" | "rank" | "imageUrl" | "imageKey">) {
  if (card.imageKey)
    return `card-${card.imageKey.replace(/[^a-zA-Z0-9_-]/g, "-").slice(-90)}`;
  const raw = `${card.name}|${card.rank}|${card.imageUrl}`;
  let hash = 2166136261;
  for (let index = 0; index < raw.length; index += 1)
    hash = Math.imul(hash ^ raw.charCodeAt(index), 16777619);
  return `card-${(hash >>> 0).toString(36)}`;
}
function keyFor(card: Card) {
  return card.id ?? cardId(card);
}
function cardMatchesKey(card: Card, rawKey: string) {
  return (
    keyFor(card) === rawKey ||
    legacyKeyFor(card) === rawKey ||
    card.imageKey === rawKey ||
    card.name === rawKey
  );
}
function getInventoryCount(inventory: Record<string, number>, card: Card) {
  return Math.max(
    0,
    ...[keyFor(card), legacyKeyFor(card), card.imageKey, card.name]
      .filter((key): key is string => Boolean(key))
      .map(key => Number(inventory[key] ?? 0))
  );
}
function accountStorageKey(
  prefix: string,
  twitchUserId: string | null | undefined
) {
  return twitchUserId ? `${prefix}:${encodeURIComponent(twitchUserId)}` : null;
}
function readInventory(storageKey: string | null): Record<string, number> {
  if (!storageKey) return {};
  try {
    const value = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}");
    return typeof value === "object" && value ? value : {};
  } catch {
    return {};
  }
}
function normalizeInventory(
  source: Record<string, number>,
  cards: Card[]
): Record<string, number> {
  const result: Record<string, number> = { ...source };
  for (const [rawKey, count] of Object.entries(source)) {
    const card = cards.find(
      item =>
        keyFor(item) === rawKey ||
        legacyKeyFor(item) === rawKey ||
        item.imageKey === rawKey ||
        item.name === rawKey
    );
    if (card) {
      const stableKey = keyFor(card);
      result[stableKey] = Math.max(result[stableKey] ?? 0, Number(count) || 0);
      if (stableKey !== rawKey) delete result[rawKey];
    }
  }
  return result;
}
function roll(
  drops: Drop[],
  cards: Card[],
  packId = "default"
): { result: Result; card: Card | null } {
  const value = Math.random() * 100;
  let cursor = 0;
  const selected = drops.find(drop => {
    cursor += Number(drop.rate);
    return value < cursor;
  });
  if (!selected || selected.rank === "empty")
    return { result: "empty", card: null };
  const options = cards.filter(
    card =>
      card.rank === selected.rank &&
      (card.packIds ?? ["default"]).includes(packId)
  );
  if (!options.length) return { result: "empty", card: null };
  const card = options[Math.floor(Math.random() * options.length)];
  return { result: card.rank, card };
}
function playRevealSound(result: Result, enabled = true) {
  if (!enabled) return;
  if (typeof window === "undefined" || !window.AudioContext) return;
  try {
    const context = new window.AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const frequency =
      result === "reward"
        ? 880
        : result === "S"
          ? 660
          : result === "empty"
            ? 180
            : 420;
    oscillator.type =
      result === "reward" || result === "S" ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      frequency * 1.8,
      context.currentTime + 0.22
    );
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.34);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.36);
    window.setTimeout(() => void context.close(), 500);
  } catch {
    /* Audio is optional and can be blocked by the browser. */
  }
}

export default function CollectionPage() {
  const t = usePublicTranslation();
  const {
    packSoundsEnabled,
    cardDisplayMode,
    confirmPackOpening,
    showCollectionProgress,
    showPackCounter,
    showDuplicates,
    showCollectionStats,
    setPreference,
  } = useUserPreferences();
  const configQuery = trpc.collection.getConfig.useQuery();
  const twitchStatus = trpc.twitch.userStatus.useQuery();
  const twitchUserId = twitchStatus.data?.twitchUserId ?? null;
  const inventoryKey = accountStorageKey(inventoryKeyPrefix, twitchUserId);
  const pendingRewardKey = accountStorageKey(
    pendingRewardKeyPrefix,
    twitchUserId
  );
  const [localDate, setLocalDate] = useState(getLocalDateKey);
  const packStatus = trpc.twitch.packStatus.useQuery(
    { localDate },
    {
      enabled: twitchStatus.data?.connected === true,
      refetchOnWindowFocus: true,
    }
  );
  const claimPack = trpc.twitch.claimPack.useMutation();
  const claimTomeReward = trpc.twitch.claimTomeReward.useMutation();
  const openingRequest = useRef(false);
  const [preparingPack, setPreparingPack] = useState(false);
  const trpcUtils = trpc.useUtils();
  const savedCollection = trpc.twitch.myCollection.useQuery(undefined, {
    enabled: twitchStatus.data?.connected === true && !twitchStatus.isError,
  });
  const syncCollection = trpc.twitch.syncCollection.useMutation();
  const replaysQuery = trpc.replays.listPublished.useQuery();
  const playlistsQuery = trpc.playlists.listPublished.useQuery();
  const rawConfig =
    (configQuery.data as
      | { cards: Card[]; drops: Drop[]; packs?: Pack[]; tomes?: Tome[] }
      | undefined) ?? defaultConfig;
  const config = useMemo(() => {
    const cards = (rawConfig.cards as Card[])
      .map(card => ({ ...card, id: card.id ?? cardId(card) }))
      .sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
    const resolveKey = (rawKey: string) =>
      cards.find(
        card =>
          keyFor(card) === rawKey ||
          legacyKeyFor(card) === rawKey ||
          card.imageKey === rawKey ||
          card.name === rawKey
      )?.id ?? rawKey;
    const fallbackTome = {
      id: "tome-1",
      title: "Tome 1",
      description: "Première collection",
      slots: 8,
      cardKeys: [] as string[],
      completionReward: defaultConfig.tomes[0].completionReward,
    };
    const tomes = rawConfig.tomes?.length
      ? rawConfig.tomes.map(tome => ({
          ...tome,
          cardKeys: Array.from(new Set(tome.cardKeys.map(resolveKey))),
          completionReward:
            getTomeRewardCard(tome) ??
            (tome.id === "tome-1"
              ? defaultConfig.tomes[0].completionReward
              : null),
        }))
      : [fallbackTome];
    return {
      ...rawConfig,
      cards,
      packs: rawConfig.packs?.length
        ? rawConfig.packs
        : [{ id: "default", title: "Pack principal" }],
      tomes,
    };
  }, [rawConfig]);
  const [opening, setOpening] = useState(false);
  const [stage, setStage] = useState<"logo" | "pack" | "charge" | "burst">(
    "logo"
  );
  const [result, setResult] = useState<Result>("empty");
  const [wonCard, setWonCard] = useState<DisplayCard | null>(null);
  const [wonCards, setWonCards] = useState<DrawnCard[]>([]);
  const [nothingItem, setNothingItem] = useState<NothingItem | null>(null);
  const [selectedCard, setSelectedCard] = useState<DisplayCard | null>(null);
  const [completionCelebration, setCompletionCelebration] = useState<{
    tomeTitle: string;
    reward: DisplayCard;
  } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [selectedPack, setSelectedPack] = useState("default");
  const [inventory, setInventory] = useState<Record<string, number>>({});
  const [inventoryReady, setInventoryReady] = useState(false);
  const [inventoryAccountId, setInventoryAccountId] = useState<string | null>(
    null
  );
  const [watchSeconds, setWatchSeconds] = useState(0);
  const dailyPackCount = packStatus.data?.count ?? 0;
  const summary = collectionSummary(config.cards, inventory);
  const totalCards = summary.copies;
  const packsRemaining = Math.max(0, dailyPackLimit - dailyPackCount);
  const emptyRate =
    config.drops.find(drop => drop.rank === "empty")?.rate ?? 65;
  const ranksConfigured = useMemo(
    () => Array.from(new Set(config.cards.map(card => card.rank))),
    [config.cards]
  );
  const playlistGoals = useMemo(
    () =>
      (playlistsQuery.data ?? []).flatMap(playlist => {
        try {
          return (
            playlist.collectionGoalsJson
              ? JSON.parse(playlist.collectionGoalsJson)
              : []
          ) as Array<{ cardKey: string; minutes: number }>;
        } catch {
          return [];
        }
      }),
    [playlistsQuery.data]
  );
  const objectiveKeys = useMemo(
    () =>
      new Set(
        playlistGoals
          .filter(goal => watchSeconds >= goal.minutes * 60)
          .map(goal => goal.cardKey)
      ),
    [playlistGoals, watchSeconds]
  );
  const maxObjectiveSeconds = Math.max(
    1,
    ...playlistGoals.map(goal => goal.minutes * 60)
  );
  useEffect(() => {
    if (twitchUserId) void savedCollection.refetch();
  }, [twitchUserId]);
  useEffect(() => {
    const sync = () => {
      setLocalDate(getLocalDateKey());
      const saved = Number(window.localStorage.getItem(watchKey) ?? 0);
      setWatchSeconds(Number.isFinite(saved) ? Math.max(0, saved) : 0);
      if (!twitchUserId) {
        setInventory({});
        setInventoryReady(false);
        setInventoryAccountId(null);
        return;
      }
      // The server response is authoritative. The old global localStorage key is
      // deliberately never read because it may belong to another Twitch account.
      const current = normalizeInventory(
        (savedCollection.data?.inventory as
          | Record<string, number>
          | undefined) ?? {},
        config.cards
      );
      let registry: Record<string, string> = {};
      try {
        const value = JSON.parse(
          window.localStorage.getItem(cardRegistryKey) ?? "{}"
        );
        if (value && typeof value === "object")
          registry = value as Record<string, string>;
      } catch {
        registry = {};
      }
      let migrated = false;
      config.cards.forEach(card => {
        const stableKey = keyFor(card);
        const oldKey = registry[stableKey] ?? legacyKeyFor(card);
        if (!current[stableKey] && oldKey !== stableKey && current[oldKey]) {
          current[stableKey] = current[oldKey];
          migrated = true;
        }
        registry[stableKey] = legacyKeyFor(card);
      });
      if (migrated && inventoryKey)
        window.localStorage.setItem(inventoryKey, JSON.stringify(current));
      window.localStorage.setItem(cardRegistryKey, JSON.stringify(registry));
      setInventory(current);
      setInventoryAccountId(twitchUserId);
      setInventoryReady(true);
    };
    if (!savedCollection.isLoading && !savedCollection.isFetching) sync();
    const interval = window.setInterval(
      () => setLocalDate(getLocalDateKey()),
      60_000
    );
    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, [
    config.cards,
    inventoryKey,
    savedCollection.data,
    savedCollection.isFetching,
    savedCollection.isLoading,
    twitchUserId,
  ]);
  useEffect(() => {
    if (
      !inventoryReady ||
      inventoryAccountId !== twitchUserId ||
      !twitchStatus.data?.connected ||
      !twitchUserId
    )
      return;
    syncCollection.mutate({ inventory });
  }, [
    inventory,
    inventoryAccountId,
    inventoryReady,
    twitchStatus.data?.connected,
    twitchUserId,
  ]);
  useEffect(() => {
    if (!objectiveKeys.size || !inventoryKey || !twitchUserId) return;
    const current = normalizeInventory(inventory, config.cards);
    let changed = false;
    config.cards.forEach(card => {
      const key = keyFor(card);
      if (objectiveKeys.has(key) && !current[key]) {
        current[key] = 1;
        changed = true;
      }
    });
    if (changed) {
      window.localStorage.setItem(inventoryKey, JSON.stringify(current));
      setInventory(current);
    }
  }, [config.cards, inventory, inventoryKey, objectiveKeys, twitchUserId]);
  const pendingReward = useMemo(
    () =>
      inventoryReady && !configQuery.isLoading
        ? findPendingTomeReward(config.cards, config.tomes, inventory)
        : null,
    [
      config.cards,
      config.tomes,
      inventory,
      inventoryReady,
      configQuery.isLoading,
    ]
  );
  useEffect(() => {
    try {
      if (!pendingReward || !pendingRewardKey) {
        if (pendingRewardKey) window.localStorage.removeItem(pendingRewardKey);
        return;
      }
      const noticeId = pendingReward.reward.id;
      if (window.localStorage.getItem(pendingRewardKey) !== noticeId) {
        window.localStorage.setItem(pendingRewardKey, noticeId);
        toast.success(t("collection.rewardToast"));
      }
    } catch {
      /* Notification storage is optional; it never controls eligibility. */
    }
  }, [pendingReward, pendingRewardKey]);
  useEffect(() => {
    if (!opening) return;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") event.preventDefault();
    };
    document.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", close);
    };
  }, [opening]);
  if (twitchStatus.isLoading)
    return (
      <div className="min-h-screen bg-black text-foreground">
        <LoadingLogo label={t("collection.checking")} fullScreen />
      </div>
    );
  if (twitchStatus.data?.connected !== true || twitchStatus.isError)
    return <TwitchCollectionGate />;
  const openPack = async () => {
    if (confirmPackOpening && !window.confirm(t("collection.confirmOpen")))
      return;
    playMobilePackOpeningAudio(packSoundsEnabled);
    if (
      opening ||
      openingRequest.current ||
      !inventoryReady ||
      configQuery.isLoading ||
      configQuery.isError
    )
      return;
    openingRequest.current = true;
    setPreparingPack(true);
    try {
      // Only this Twitch account's server inventory may enter the sync request.
      const current = normalizeInventory(inventory, config.cards);
      const synced = await syncCollection.mutateAsync({ inventory: current });
      if (!synced.success) throw new Error(t("collection.reconnectOpen"));
      // The server checks the latest inventory, ignoring deleted references, and grants the reward once.
      const rewardClaim = await claimTomeReward.mutateAsync();
      let next = rewardClaim.inventory;
      let drawnCards: DrawnCard[];
      if (rewardClaim.claimed) {
        drawnCards = [
          {
            result: "reward" as Result,
            card: { ...rewardClaim.reward, rank: "unique" },
            nothingItem: null,
          },
        ];
        if (pendingRewardKey) window.localStorage.removeItem(pendingRewardKey);
      } else {
        if (dailyPackCount >= dailyPackLimit) {
          toast.error(t("collection.dailyLimit"));
          return;
        }
        const claim = await claimPack.mutateAsync({ localDate });
        if (!claim.allowed) {
          await packStatus.refetch();
          toast.error(
            claim.reason === "not_connected"
              ? t("collection.reconnect")
              : t("collection.dailyLimit")
          );
          return;
        }
        trpcUtils.twitch.packStatus.setData({ localDate }, cached =>
          cached ? { ...cached, count: claim.count } : cached
        );
        const drawnPack = roll(config.drops, config.cards, selectedPack);
        drawnCards = [{ ...drawnPack, nothingItem: null }];
      }
      for (const drawnCard of drawnCards) {
        if (drawnCard.card && drawnCard.card.rank !== "unique") {
          next = {
            ...next,
            [keyFor(drawnCard.card as Card)]:
              getInventoryCount(next, drawnCard.card as Card) + 1,
          };
        }
      }
      const saved = await syncCollection.mutateAsync({ inventory: next });
      if (!saved.success) throw new Error(t("collection.saveError"));
      next = saved.inventory;
      if (inventoryKey)
        window.localStorage.setItem(inventoryKey, JSON.stringify(next));
      setInventory(next);
      trpcUtils.twitch.myCollection.setData(undefined, { inventory: next });
      setResult(drawnCards[0].result);
      setWonCard(drawnCards[0].card);
      setWonCards(drawnCards);
      setNothingItem(drawnCards[0].nothingItem);
      setStage("logo");
      setOpening(true);
      // Skip can reveal immediately; this timer must never send the user back to the pack.
      window.setTimeout(
        () => setStage(current => (current === "logo" ? "pack" : current)),
        700
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("collection.openError")
      );
    } finally {
      openingRequest.current = false;
      setPreparingPack(false);
    }
  };
  return (
    <div className="collection-page min-h-screen overflow-x-clip bg-black text-foreground">
      {!opening && (
        <>
          <PublicHeader />
          <main
            tabIndex={-1}
            id="contenu"
            className="relative isolate pb-28 pt-10 sm:pt-14"
          >
            <div
              className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-fixed bg-center opacity-30"
              style={{
                backgroundImage:
                  "url(/manus-storage/collection-background_6a8e28f5.webp)",
              }}
            />
            <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,.7),rgba(0,0,0,.93)_38%,#000_80%)]" />
            <div className="container">
              <header className="collection-heading border-b border-white/10 pb-9">
                <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">
                  <Package className="h-3.5 w-3.5" />
                  {t("collection.inventory")}
                </p>
                <h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-6xl">
                  {t("collection.title")}
                </h1>
                <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-300">
                  {t("collection.description")}
                </p>
              </header>
              <div className="collection-account-actions mt-5 flex flex-wrap gap-2">
                <a
                  href="/collection/profil"
                  className="inline-flex items-center gap-2 border border-white/25 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[.12em] text-white transition hover:border-white hover:bg-white hover:text-black"
                >
                  <Crown className="h-3.5 w-3.5" />
                  {t("collection.profile")}
                </a>
                <a
                  href="/api/twitch/logout"
                  className="inline-flex items-center gap-2 border border-[#9146FF]/60 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[.12em] text-violet-200 transition hover:border-[#9146FF] hover:bg-[#9146FF] hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t("collection.changeAccount")}
                </a>
              </div>
              {showCollectionProgress && (
                <section
                  className="collection-overview"
                  aria-label={t("collection.overview")}
                >
                  <div className="collection-overview-main">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="collection-label">
                          {t("collection.uniqueCards")}
                        </p>
                        <p className="collection-overview-value">
                          {summary.owned}
                          <span> / {summary.total}</span>
                        </p>
                      </div>
                      <span className="collection-progress-percent">
                        {Math.round(summary.percent)} %
                      </span>
                    </div>
                    <div
                      className="collection-progress-track"
                      role="progressbar"
                      aria-label={t("collection.globalProgress")}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(summary.percent)}
                      aria-valuetext={`${summary.owned} cartes différentes sur ${summary.total}`}
                    >
                      <div style={{ width: `${summary.percent}%` }} />
                    </div>
                  </div>
                  <div className="collection-overview-cycle">
                    <span className="collection-overview-icon">
                      <PackageOpen className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="collection-label">
                        {t("collection.packsRemaining")}
                      </p>
                      <p className="collection-overview-packs">
                        {packsRemaining}
                        <span> / 35</span>
                      </p>
                      <p className="collection-cycle-note">
                        {t("collection.renewal")}
                      </p>
                    </div>
                  </div>
                </section>
              )}
              {pendingReward && (
                <div className="collection-reward-notice mt-7 flex items-start gap-4 border border-amber-200/50 bg-amber-950/35 p-4 shadow-[0_0_35px_rgba(251,191,36,.16)]">
                  <div className="grid h-10 w-10 shrink-0 place-items-center border border-amber-200/50 bg-amber-200 text-black">
                    <Bell className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-[.16em] text-amber-200">
                      {t("collection.rewardAvailable")}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {t("collection.rewardWaiting")}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-amber-100/70">
                      Ouvre un pack pour recevoir directement la carte de fin du{" "}
                      {pendingReward.tomeTitle}.
                    </p>
                  </div>
                </div>
              )}
              <section className="collection-dashboard mt-9 grid gap-8 lg:grid-cols-[minmax(0,330px)_1fr]">
                <aside className="collection-pack-panel relative self-start overflow-hidden border border-white/15 bg-zinc-950/85 p-6">
                  <div
                    className="pointer-events-none absolute -right-12 -top-10 h-64 w-44 rotate-6"
                    aria-hidden="true"
                  >
                    <div className="absolute -inset-6 bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,.24),transparent_68%)]" />
                    <img
                      src="/manus-storage/pack-template-pack_4aa19b17.webp"
                      alt=""
                      className="relative h-full w-full object-contain opacity-35"
                    />
                  </div>
                  <div className="relative">
                    <p className="font-mono text-[10px] uppercase tracking-[.15em] text-fuchsia-200">
                      {t("collection.packAvailable")}
                    </p>
                    <h2 className="mt-3 text-3xl font-extrabold tracking-[-.06em]">
                      Éveil cosmique
                    </h2>
                    <p className="mt-3 text-sm leading-6 text-zinc-300">
                      Ouvre un pack pour tenter de gagner une image. Les
                      doublons sont autorisés.
                    </p>
                    {config.packs.length > 1 && (
                      <label className="mt-5 block font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">
                        Choisir un pack
                        <select
                          value={selectedPack}
                          onChange={event =>
                            setSelectedPack(event.target.value)
                          }
                          className="mt-2 h-10 w-full border border-white/20 bg-black px-3 text-sm text-white"
                        >
                          {config.packs.map(pack => (
                            <option key={pack.id} value={pack.id}>
                              {pack.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="collection-pack-contents mt-8 flex items-center gap-3 border border-white/15 bg-black/30 p-3">
                      <div className="grid h-10 w-10 place-items-center bg-white text-black">
                        <Sparkles className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">
                          Contenu possible
                        </p>
                        <p className="mt-1 text-sm font-bold">
                          5 cartes par pack · {config.cards.length} carte
                          {config.cards.length > 1 ? "s" : ""} configurée
                          {config.cards.length > 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={openPack}
                      disabled={
                        opening ||
                        preparingPack ||
                        !inventoryReady ||
                        configQuery.isLoading ||
                        configQuery.isError ||
                        (!pendingReward &&
                          (!config.cards.length || packsRemaining === 0))
                      }
                      className="collection-open-button mt-6 flex h-12 w-full items-center justify-center gap-2 bg-white font-mono text-[10px] uppercase tracking-[.14em] text-black transition hover:bg-zinc-200 disabled:opacity-60"
                    >
                      {opening || preparingPack
                        ? "Préparation du pack…"
                        : pendingReward
                          ? "Ouvrir et recevoir la récompense"
                          : packsRemaining === 0
                            ? "Limite quotidienne atteinte"
                            : "Ouvrir un pack"}
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <p className="mt-3 text-center text-[11px] text-zinc-400">
                      {pendingReward
                        ? "Carte récompense garantie · sans utiliser un pack quotidien"
                        : `${emptyRate}% de chance que le pack soit vide · doublons autorisés`}
                    </p>
                    {showPackCounter && (
                      <p
                        aria-live="polite"
                        className={`collection-pack-count mt-3 border border-white/15 bg-black/60 px-3 py-2 text-center font-mono text-[11px] font-bold uppercase tracking-[.12em] ${packsRemaining === 0 ? "text-red-300" : "text-fuchsia-100"}`}
                      >
                        {packsRemaining} pack{packsRemaining > 1 ? "s" : ""}{" "}
                        restant{packsRemaining > 1 ? "s" : ""}
                        <span className="ml-2 font-normal text-zinc-400">
                          / 35 · nouveau cycle à 20 h
                        </span>
                      </p>
                    )}
                  </div>
                </aside>
                <section className="collection-cards-panel min-w-0">
                  <div className="collection-cards-heading mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">
                        Tes cartes
                      </h2>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={() => setShowAll(true)}
                        className="inline-flex min-h-10 w-full items-center justify-center gap-2 border border-white/25 px-3 py-2 font-mono text-[9px] uppercase tracking-[.12em] text-white hover:border-white sm:w-auto"
                      >
                        <PackageOpen className="h-3.5 w-3.5" />
                        Voir toute ta collection
                      </button>
                      <span className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">
                        {totalCards} obtenue{totalCards > 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 items-start justify-items-center gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {config.cards.map(card => (
                      <ImageSlot
                        key={keyFor(card)}
                        card={card}
                        count={getInventoryCount(inventory, card) ?? 0}
                        onOpen={() => setSelectedCard(card)}
                      />
                    ))}
                    {Array.from({
                      length: Math.max(0, 8 - config.cards.length),
                    }).map((_, index) => (
                      <EmptySlot
                        key={index}
                        index={config.cards.length + index + 1}
                      />
                    ))}
                  </div>
                </section>
              </section>
              <section className="collection-odds-panel mt-12 border-t border-white/10 pt-8">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">
                      Taux gérés par l’administration
                    </p>
                    <h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">
                      Chance par ouverture
                    </h2>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">
                    100%
                  </span>
                </div>
                <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {config.drops.map(drop => (
                    <DropRow key={drop.rank} drop={drop} />
                  ))}
                </div>
                <p className="mt-4 flex items-center gap-2 text-xs text-zinc-400">
                  <Zap className="h-3.5 w-3.5" />
                  Le visionnage peut débloquer plusieurs cartes selon les
                  objectifs configurés sur chaque playlist.
                </p>
                <div className="collection-watch-progress mt-6 border border-fuchsia-300/20 bg-fuchsia-950/20 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-[10px] uppercase tracking-[.13em] text-fuchsia-200">
                      Progression alternative
                    </p>
                    <p className="font-mono text-xs text-white">
                      {formatReplayTimestamp(Math.floor(watchSeconds))}
                    </p>
                  </div>
                  <div className="mt-3 h-2 bg-black/50">
                    <div
                      className="h-full bg-fuchsia-200"
                      style={{
                        width: `${Math.min(100, (watchSeconds / maxObjectiveSeconds) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">
                    Objectifs actifs : {playlistGoals.length} objectif
                    {playlistGoals.length > 1 ? "s" : ""} de playlist.
                  </p>
                </div>
              </section>
              {showCollectionStats && (
                <section className="collection-stats mt-8 grid gap-4 sm:grid-cols-3">
                  <Stat
                    icon={<Trophy />}
                    label="Rang maximum"
                    value={ranksConfigured.at(-1) ?? "—"}
                  />
                  <Stat
                    icon={<Star />}
                    label="Cartes obtenues"
                    value={String(totalCards)}
                  />
                  {showDuplicates && (
                    <Stat
                      icon={<Crown />}
                      label="Doublons"
                      value={String(summary.duplicates)}
                    />
                  )}
                </section>
              )}
              {inventoryReady && (
                <MissingCardRecommendations
                  cards={config.cards}
                  drops={config.drops}
                  packs={config.packs}
                  inventory={inventory}
                />
              )}
            </div>
          </main>
        </>
      )}
      <TomeMilestones
        key={twitchUserId ?? "signed-out"}
        cards={config.cards}
        tomes={config.tomes}
        inventory={inventory}
        accountId={twitchUserId}
        ready={
          inventoryReady &&
          inventoryAccountId === twitchUserId &&
          !configQuery.isLoading
        }
        active={!opening && !selectedCard && !showAll && !completionCelebration}
      />
      {!opening && !showAll && !selectedCard && (
        <button
          type="button"
          onClick={openPack}
          disabled={
            preparingPack ||
            !inventoryReady ||
            configQuery.isLoading ||
            configQuery.isError ||
            (!pendingReward && (!config.cards.length || packsRemaining === 0))
          }
          className="collection-mobile-pack fixed inset-x-4 bottom-4 z-40 flex min-h-14 items-center justify-center gap-3 border border-fuchsia-200/60 bg-fuchsia-300 px-5 font-mono text-[11px] font-bold uppercase tracking-[.14em] text-black shadow-[0_0_28px_rgba(232,121,249,.32)] transition active:scale-[.98] disabled:opacity-50 md:hidden"
        >
          <PackageOpen className="h-4 w-4" />
          {pendingReward
            ? "Ouvrir la récompense"
            : showPackCounter
              ? `Ouvrir un pack · ${packsRemaining} restant${packsRemaining > 1 ? "s" : ""}`
              : "Ouvrir un pack"}
        </button>
      )}
      {selectedCard && (
        <CardViewer card={selectedCard} onClose={() => setSelectedCard(null)} />
      )}
      {showAll && (
        <CollectionAlbum
          config={config}
          inventory={inventory}
          onClose={() => setShowAll(false)}
          onOpenCard={setSelectedCard}
        />
      )}
      {opening && (
        <PackOpening
          stage={stage}
          result={result}
          card={wonCard}
          cards={wonCards}
          nothingItem={nothingItem}
          onReveal={() => {
            playRevealSound(result, packSoundsEnabled);
            setStage("charge");
            window.setTimeout(() => setStage("burst"), 1050);
          }}
          onSkip={() => {
            playRevealSound(result, packSoundsEnabled);
            setStage("burst");
          }}
          onCollection={() => setOpening(false)}
        />
      )}
      {completionCelebration && (
        <TomeCompletionCelebration
          tomeTitle={completionCelebration.tomeTitle}
          reward={completionCelebration.reward}
          onClose={() => setCompletionCelebration(null)}
        />
      )}
    </div>
  );
}
function TwitchCollectionGate() {
  return (
    <main
      tabIndex={-1}
      id="contenu"
      className="collection-gate grid min-h-screen place-items-center bg-black px-5 text-white"
    >
      <section className="collection-gate-card w-full border border-violet-400/30 bg-white/[.035] text-white shadow-[0_25px_80px_rgba(0,0,0,.5)]">
        <div className="collection-gate-story">
          <a
            href="/"
            className="collection-gate-brand"
            aria-label="Luxsword Streaming — Accueil"
          >
            <img
              src="/manus-storage/lx-official-transparent_61ce594e.webp"
              alt=""
              width="44"
              height="44"
            />
            <span>
              Luxsword <span>Collection</span>
            </span>
          </a>
          <div>
            <p className="collection-label">Ton prochain chapitre</p>
            <h2>
              Une collection.
              <br /> Tes découvertes.
            </h2>
            <p>
              Ouvre tes packs, retrouve tes cartes authentiques et complète tes
              tomes à ton rythme.
            </p>
          </div>
          <div className="collection-gate-features">
            <span>
              <PackageOpen className="h-4 w-4" /> 35 packs par jour
            </span>
            <span>
              <Star className="h-4 w-4" /> Cartes authentiques
            </span>
            <span>
              <Crown className="h-4 w-4" /> Récompenses de tome
            </span>
          </div>
        </div>
        <div className="collection-gate-login p-7 text-center sm:p-10">
          <div className="collection-twitch-icon mx-auto grid h-14 w-14 place-items-center border border-violet-400/40 bg-[#9146FF] text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-7 w-7 fill-current"
            >
              <path d={siTwitch.path} />
            </svg>
          </div>
          <p className="mt-7 font-mono text-[10px] uppercase tracking-[.2em] text-violet-300">
            Accès Twitch uniquement
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-[-.06em] sm:text-5xl">
            Connecte Twitch pour entrer
          </h1>
          <p className="mt-4 text-sm leading-6 text-zinc-300">
            La collection, les packs et ton inventaire sont accessibles
            uniquement avec ton compte Twitch.
          </p>
          <a
            href="/api/twitch/login"
            className="mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 bg-[#9146FF] px-5 py-3 font-mono text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-[#772CE8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            Se connecter avec Twitch
            <ChevronRight className="h-4 w-4" />
          </a>
          <a
            href="/"
            className="mt-5 inline-block text-xs text-zinc-400 underline underline-offset-4 hover:text-white"
          >
            Retourner à l’accueil
          </a>
          <p className="collection-gate-privacy">
            Ton inventaire reste lié à ton compte Twitch, sur tous tes
            appareils.
          </p>
        </div>
      </section>
    </main>
  );
}
function TomeCompletionCelebration({
  tomeTitle,
  reward,
  onClose,
}: {
  tomeTitle: string;
  reward: DisplayCard;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center overflow-hidden bg-black/95 p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Récompense de tome"
    >
      <div className="tome-celebration-rays pointer-events-none absolute inset-[-30%]" />
      <div className="relative w-full max-w-md text-center">
        <p className="font-mono text-[10px] uppercase tracking-[.3em] text-amber-200">
          Tome complété
        </p>
        <h2 className="mt-3 text-4xl font-extrabold tracking-[-.07em] text-white sm:text-5xl">
          Récompense surprise
        </h2>
        <p className="mt-3 text-sm text-zinc-300">
          {tomeTitle} est terminé. Une nouvelle carte a été ajoutée à ta
          collection.
        </p>
        <div className="db-reveal-reward mx-auto mt-8 w-[min(72vw,300px)]">
          <img
            src={reward.imageUrl}
            alt={reward.name}
            className="mx-auto aspect-[2/3] w-full object-contain shadow-[0_0_90px_rgba(251,191,36,.75)]"
          />
        </div>
        <p className="mt-5 font-bold text-amber-100">
          {reward.name} · Rang {rankLabel(reward.rank)}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-7 inline-flex h-11 items-center justify-center border border-white bg-white px-5 font-mono text-[10px] uppercase tracking-[.14em] text-black hover:bg-zinc-200"
        >
          Continuer
        </button>
      </div>
    </div>
  );
}
export function CollectionAlbum({
  config,
  inventory,
  onClose,
  onOpenCard,
}: {
  config: { cards: Card[]; packs: Pack[]; tomes: Tome[] };
  inventory: Record<string, number>;
  onClose: () => void;
  onOpenCard: (card: DisplayCard) => void;
}) {
  const t = usePublicTranslation();
  const { cardDisplayMode, setPreference } = useUserPreferences();
  const [displayMode, setDisplayMode] =
    useState<CardDisplayMode>(cardDisplayMode);
  const [filters, setFilters] = useState<CollectionFilters>({
    status: "all",
    rank: "all",
    search: "",
  });
  const [tomeId, setTomeId] = useState(config.tomes[0]?.id ?? "");
  const tome = config.tomes.find(item => item.id === tomeId) ?? config.tomes[0];
  const cards = useMemo(() => {
    const cards = getTomeCards(config.cards, tome);
    const rawKeys = cards.map(keyFor);
    if (tome?.id !== "tome-1")
      cards.sort(
        (a, b) =>
          (tome?.cardPositions?.[keyFor(a)] ?? rawKeys.indexOf(keyFor(a))) -
          (tome?.cardPositions?.[keyFor(b)] ?? rawKeys.indexOf(keyFor(b)))
      );
    return cards;
  }, [config.cards, tome]);
  const filteredCards = useMemo(
    () => filterCollectionCards(cards, inventory, filters),
    [cards, inventory, filters]
  );
  const duplicateTotal = useMemo(
    () => cards.reduce((total, card) => total + Math.max(0, (getInventoryCount(inventory, card) ?? 0) - 1), 0),
    [cards, inventory]
  );

  const progress = getTomeProgress(config.cards, tome, inventory);
  const tomeComplete = progress.complete;
  const lockedCount = progress.total - progress.owned;
  const reward = getTomeRewardCard(tome);
  const rewardCount = reward ? Number(inventory[reward.id] ?? 0) : 0;
  const rewardCard = reward && rewardCount > 0 ? reward : null;

  useEffect(() => setDisplayMode(cardDisplayMode), [cardDisplayMode]);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const selectDisplayMode = (mode: CardDisplayMode) => {
    setDisplayMode(mode);
    setPreference("cardDisplayMode", mode);
  };

  return (
    <div
      className="collection-album fixed inset-0 z-[110] isolate overflow-y-auto overscroll-contain bg-zinc-950 text-white [scrollbar-gutter:stable]"
      role="dialog"
      aria-modal="true"
      aria-label="Toute ta collection"
    >
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={
          tome?.backgroundImageUrl
            ? { backgroundImage: `url(${tome.backgroundImageUrl})` }
            : undefined
        }
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(180deg,rgba(9,9,11,.42),rgba(9,9,11,.58))]"
        aria-hidden="true"
      />
      <div className="relative z-10 mx-auto w-full max-w-7xl space-y-5 px-4 py-5 sm:space-y-6 sm:px-8 sm:py-8">
        <header className="collection-album-controls border border-white/15 bg-black/55 p-4 shadow-lg backdrop-blur-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[.16em] text-fuchsia-200">
                Album de collection
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-[-.05em] sm:text-5xl">
                Toute ta collection
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-300">
                Consulte tes tomes et toutes leurs cartes.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid h-11 w-11 shrink-0 place-items-center border border-white/30 bg-black/40 text-white transition hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label="Fermer toute la collection"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav
            className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-5"
            aria-label="Choisir un tome"
          >
            {config.tomes.map(item => (
              <button
                type="button"
                key={item.id}
                onClick={() => setTomeId(item.id)}
                aria-pressed={item.id === tome?.id}
                className={`min-h-10 border px-4 py-2 font-mono text-[10px] uppercase tracking-[.12em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${item.id === tome?.id ? "border-white bg-white text-black" : "border-white/25 bg-black/30 text-white hover:border-white/60"}`}
              >
                {item.title}
              </button>
            ))}
          </nav>
          {tome && (
            <div
              className="mt-5 border-t border-white/10 pt-4"
              aria-label={`Progression du ${tome.title}`}
            >
              {tome.description && (
                <p className="text-sm leading-6 text-zinc-300">
                  {tome.description}
                </p>
              )}
              <p className="mt-2 font-mono text-[10px] uppercase leading-5 tracking-[.12em] text-amber-200">
                {progress.owned} carte{progress.owned > 1 ? "s" : ""} obtenue
                {progress.owned > 1 ? "s" : ""} sur {progress.total} ·{" "}
                {lockedCount} verrouillée{lockedCount > 1 ? "s" : ""}
              </p>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-label={`Progression du ${tome.title}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress.percent)}
                aria-valuetext={`${progress.owned} cartes obtenues sur ${progress.total}`}
              >
                <div
                  className="h-full bg-amber-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <div
                className="mt-4 flex flex-wrap items-center gap-2"
                aria-label="Style d’affichage des cartes"
              >
                <span className="font-mono text-[9px] uppercase tracking-[.12em] text-zinc-400">
                  Affichage
                </span>
                <button
                  type="button"
                  onClick={() => selectDisplayMode("authentic")}
                  aria-pressed={displayMode === "authentic"}
                  className={`min-h-9 border px-3 py-2 font-mono text-[9px] uppercase tracking-[.1em] transition ${displayMode === "authentic" ? "border-white bg-white text-black" : "border-white/25 bg-black/30 text-white hover:border-white/60"}`}
                >
                  Cartes authentiques
                </button>
                <button
                  type="button"
                  onClick={() => selectDisplayMode("rank")}
                  aria-pressed={displayMode === "rank"}
                  className={`min-h-9 border px-3 py-2 font-mono text-[9px] uppercase tracking-[.1em] transition ${displayMode === "rank" ? "border-white bg-white text-black" : "border-white/25 bg-black/30 text-white hover:border-white/60"}`}
                >
                  Afficher par rang
                </button>
              </div>
              <div
                className="mt-4 border-t border-white/10 pt-4"
                aria-label="Filtres de toute la collection"
              >
                <p className="font-mono text-[9px] uppercase tracking-[.12em] text-zinc-400">
                  Filtrer dans toute la collection
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
                  <input
                    value={filters.search ?? ""}
                    onChange={event =>
                      setFilters(current => ({
                        ...current,
                        search: event.target.value,
                      }))
                    }
                    placeholder="Rechercher une carte…"
                    aria-label="Rechercher une carte dans toute la collection"
                    className="h-10 min-w-0 border border-white/20 bg-black/40 px-3 text-sm text-white placeholder:text-zinc-500"
                  />
                  <select
                    value={filters.status ?? "all"}
                    onChange={event =>
                      setFilters(current => ({
                        ...current,
                        status: event.target
                          .value as CollectionFilters["status"],
                      }))
                    }
                    aria-label="Filtrer par statut"
                    className="h-10 border border-white/20 bg-black px-3 text-xs text-white"
                  >
                    <option value="all">Toutes</option>
                    <option value="obtained">Obtenues</option>
                    <option value="locked">Verrouillées</option>
                    <option value="duplicates">
                      {t("collection.duplicates")} ({duplicateTotal})
                    </option>
                  </select>
                  <select
                    value={filters.rank ?? "all"}
                    onChange={event =>
                      setFilters(current => ({
                        ...current,
                        rank: event.target.value,
                      }))
                    }
                    aria-label="Filtrer par rang"
                    className="h-10 border border-white/20 bg-black px-3 text-xs text-white"
                  >
                    <option value="all">Tous les rangs</option>
                    {collectionRanks.map(rank => (
                      <option key={rank} value={rank}>
                        {rank === "unique" ? "Unique" : `Rang ${rank}`}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setFilters({ status: "all", rank: "all", search: "" })
                    }
                    className="h-10 border border-white/20 px-3 font-mono text-[9px] uppercase tracking-[.1em] text-white transition hover:border-white hover:bg-white hover:text-black"
                  >
                    Réinitialiser
                  </button>
                </div>
                <p className="mt-2 font-mono text-[9px] uppercase tracking-[.1em] text-zinc-500">
                  {filteredCards.length} carte
                  {filteredCards.length > 1 ? "s" : ""} affichée
                  {filteredCards.length > 1 ? "s" : ""}
                </p>
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[.1em] text-fuchsia-200/80">
                  {duplicateTotal} doublon{duplicateTotal > 1 ? "s" : ""} dans ce tome
                </p>
              </div>
              {reward && !rewardCard && (
                <p className="mt-3 text-xs leading-5 text-amber-100/80">
                  {tomeComplete
                    ? `${t("collection.rewardAvailable")} : ouvre un pack pour découvrir la carte. Elle apparaîtra ensuite en première position.`
                    : "Récompense verrouillée : termine ce tome pour découvrir ta surprise."}
                </p>
              )}
            </div>
          )}
        </header>
        <section
          className="collection-album-sheet border border-white/10 bg-black/20 p-3 sm:p-5"
          aria-label={`Cartes du ${tome?.title ?? "tome"}`}
        >
          {filteredCards.length > 0 || rewardCard ? (
            <div className="grid grid-cols-2 items-start justify-items-center gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5">
              {rewardCard && (
                <ImageSlot
                  key={rewardCard.id}
                  card={rewardCard}
                  count={rewardCount}
                  displayMode={displayMode}
                  onOpen={() => onOpenCard(rewardCard)}
                />
              )}
              {filteredCards.map(card => (
                <ImageSlot
                  key={keyFor(card)}
                  card={card}
                  count={getInventoryCount(inventory, card) ?? 0}
                  displayMode={displayMode}
                  onOpen={() => onOpenCard(card)}
                />
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-white/20 bg-black/55 px-5 py-12 text-center">
              <Package className="mx-auto h-6 w-6 text-zinc-400" />
              <p className="mt-4 text-sm font-semibold text-white">
                Aucune carte ne correspond à ces filtres.
              </p>
              <button
                type="button"
                onClick={() =>
                  setFilters({ status: "all", rank: "all", search: "" })
                }
                className="mt-4 border border-white/25 px-4 py-2 font-mono text-[9px] uppercase tracking-[.1em] text-white hover:border-white hover:bg-white hover:text-black"
              >
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function ImageSlot({
  card,
  count,
  displayMode,
  onOpen,
}: {
  card: DisplayCard;
  count: number;
  displayMode?: CardDisplayMode;
  onOpen: () => void;
}) {
  const t = usePublicTranslation();
  const activeDisplayMode = displayMode ?? "authentic";
  if (!count)
    return (
      <div className="group relative grid aspect-[2/3] w-full max-w-[220px] place-items-center overflow-hidden rounded-xl border border-dashed border-white/30 bg-[radial-gradient(circle_at_50%_30%,rgba(139,92,246,.18),transparent_48%),rgba(0,0,0,.72)] p-3 text-center transition hover:border-violet-200/60 hover:bg-[radial-gradient(circle_at_50%_30%,rgba(139,92,246,.28),transparent_52%),rgba(0,0,0,.78)] sm:p-4">
        <div className="relative z-10 min-w-0">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-white/35 bg-black/60 shadow-[0_0_22px_rgba(139,92,246,.2)] sm:h-14 sm:w-14">
            <Lock className="h-5 w-5 text-violet-100 sm:h-6 sm:w-6" />
          </div>
          <p className="mt-3 font-mono text-[9px] font-bold uppercase leading-4 tracking-[.08em] text-white sm:mt-4 sm:text-[10px] sm:tracking-[.1em]">
            Carte à débloquer
          </p>
          <p
            className="mt-2 line-clamp-2 break-words text-xs font-semibold leading-4 text-zinc-200 sm:text-sm"
            title={card.name}
          >
            {card.name}
          </p>
          <p
            className={`mx-auto mt-3 inline-flex rounded-full border border-white/30 bg-black/65 px-2.5 py-1 font-sans text-[11px] font-black uppercase tracking-[.1em] shadow-[0_0_14px_rgba(255,255,255,.08)] sm:text-xs ${rankTone[card.rank]}`}
          >
            Rang {rankLabel(card.rank)}
          </p>
          <p className="mt-3 text-[10px] leading-4 text-zinc-400 sm:text-xs">
            Ouvre un pack pour tenter de l’obtenir
          </p>
        </div>
      </div>
    );
  if (activeDisplayMode === "authentic")
    return (
      <div className="w-full max-w-[220px]">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Ouvrir ${card.name}, ${count} exemplaires, ${Math.max(0, count - 1)} doublons`}
          className="group relative aspect-[2/3] w-full max-w-[220px] overflow-hidden bg-transparent p-0 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <img
            src={card.imageUrl}
            alt={card.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain"
          />
          {count > 1 && (
            <span className="absolute bottom-2 left-2 border border-fuchsia-200/60 bg-black/80 px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[.08em] text-fuchsia-100 shadow-[0_0_14px_rgba(232,121,249,.2)]">
              {count - 1} doublon{count - 1 > 1 ? "s" : ""}
            </span>
          )}
        </button>
      </div>
    );
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Ouvrir ${card.name}, rang ${rankLabel(card.rank)}, ${count} exemplaire${count > 1 ? "s" : ""}`}
      className={`group relative flex aspect-[2/3] w-full max-w-[220px] flex-col overflow-hidden bg-black/70 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${activeDisplayMode === "rank" ? rankBorderTone[card.rank] : "border border-white/25 hover:border-white/60"}`}
    >
      <div className="flex min-h-0 flex-1 items-center justify-center p-2">
        <img
          src={card.imageUrl}
          alt={card.name}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
        />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-black/75 px-2 py-2 sm:px-3">
        {activeDisplayMode === "rank" ? (
          <span
            className={`font-mono text-[9px] uppercase tracking-[.1em] ${rankTone[card.rank]}`}
          >
            Rang {rankLabel(card.rank)}
          </span>
        ) : (
          <span className="font-mono text-[9px] uppercase tracking-[.1em] text-zinc-400">
            Authentique
          </span>
        )}
        {count > 1 && (
          <span className="font-mono text-[9px] font-bold uppercase tracking-[.08em] text-fuchsia-100">
            {count - 1} doublon{count - 1 > 1 ? "s" : ""}
          </span>
        )}
      </div>
      <span className="absolute right-2 top-2 inline-flex items-center gap-1 border border-white/50 bg-black/70 px-2 py-1 font-mono text-[8px] uppercase tracking-[.1em] text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
        <Maximize2 className="h-3 w-3" />
        Ouvrir
      </span>
    </button>
  );
}
function CardViewer({
  card,
  onClose,
}: {
  card: DisplayCard;
  onClose: () => void;
}) {
  const fileName = `${card.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-rang-${card.rank}.png`;
  const downloadCard = async () => {
    try {
      const response = await fetch(card.imageUrl, { mode: "cors" });
      if (!response.ok) throw new Error("Image indisponible");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      const link = document.createElement("a");
      link.href = card.imageUrl;
      link.download = fileName;
      link.rel = "noreferrer";
      link.click();
    }
  };
  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Carte ${card.name} en plein écran`}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-5 top-5 grid h-11 w-11 place-items-center border border-white/30 text-white hover:border-white"
        aria-label="Fermer le plein écran"
      >
        <X className="h-5 w-5" />
      </button>
      <div className="flex max-h-[92vh] max-w-[92vw] flex-col items-center">
        <img
          src={card.imageUrl}
          alt={card.name}
          className="max-h-[78vh] max-w-full object-contain"
        />
        <p className="mt-4 text-center text-sm font-bold text-white">
          {card.name} · Rang {rankLabel(card.rank)}
        </p>
        <button
          type="button"
          onClick={() => void downloadCard()}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-fuchsia-200/70 bg-gradient-to-r from-fuchsia-200 to-violet-200 px-5 font-sans text-[11px] font-extrabold uppercase tracking-[.08em] text-black shadow-[0_0_24px_rgba(232,121,249,.2)] transition hover:scale-[1.02] hover:from-white hover:to-fuchsia-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-[.98]"
          aria-label={`Télécharger l’image de ${card.name}`}
        >
          <Download className="h-4 w-4" />
          {card.rank === "unique"
            ? "Télécharger la carte Unique"
            : "Télécharger la carte"}
        </button>
      </div>
    </div>
  );
}
function EmptySlot({ index }: { index: number }) {
  return (
    <div className="grid aspect-[2/3] w-full max-w-[220px] place-items-center border border-dashed border-white/20 bg-black/35 p-4 text-center">
      <div>
        <Package className="mx-auto h-5 w-5 text-zinc-600" />
        <p className="mt-4 font-mono text-[9px] uppercase tracking-[.1em] text-zinc-500">
          Case {String(index).padStart(2, "0")}
        </p>
        <p className="mt-1 text-xs text-zinc-600">Vide</p>
      </div>
    </div>
  );
}
function DropRow({ drop }: { drop: Drop }) {
  const tone = drop.rank === "empty" ? "text-zinc-300" : rankTone[drop.rank];
  return (
    <div className="collection-drop-row flex items-center gap-3 border border-white/20 bg-black/40 p-3">
      <div
        className={`grid h-10 w-10 place-items-center border border-current bg-black text-xl font-black ${tone}`}
      >
        {drop.rank === "empty" ? "—" : drop.rank}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={`font-bold ${tone}`}>{drop.label}</p>
          <p className="font-mono text-sm font-bold">{drop.rate}%</p>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden bg-white/10">
          <div
            className={`h-full bg-current ${tone}`}
            style={{ width: `${drop.rate}%` }}
          />
        </div>
      </div>
    </div>
  );
}
function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="collection-stat flex items-center gap-3 border border-white/10 bg-black/35 p-4">
      <span className="text-fuchsia-200 [&>svg]:h-5 [&>svg]:w-5">{icon}</span>
      <div>
        <p className="text-xl font-bold">{value}</p>
        <p className="mt-1 font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground">
          {label}
        </p>
      </div>
    </div>
  );
}
export function PackOpening({
  stage,
  result,
  card,
  cards,
  nothingItem,
  onReveal,
  onSkip,
  onCollection,
}: {
  stage: "logo" | "pack" | "charge" | "burst";
  result: Result;
  card: DisplayCard | null;
  cards?: DrawnCard[];
  nothingItem: NothingItem | null;
  onReveal: () => void;
  onSkip: () => void;
  onCollection: () => void;
}) {
  const [pull, setPull] = useState(0);
  const revealScheduled = useRef(false);
  const dragStartX = useRef<number | null>(null);
  const packFrame = useRef<HTMLIFrameElement>(null);
  const [packTemplateReady, setPackTemplateReady] = useState(false);
  const [packRevealed, setPackRevealed] = useState(false);
  const [collectionButtonPosition, setCollectionButtonPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const [flippedCards, setFlippedCards] = useState<Set<number>>(new Set());
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);
  const revealCards = cards?.length
    ? cards
    : [{ result, card, nothingItem } satisfies DrawnCard];
  const rank = card
    ? rankLabel(card.rank)
    : result === "reward"
      ? "Unique"
      : result;
  const itemStyle = nothingItem
    ? {
        borderColor: nothingItem.accent,
        boxShadow: `0 0 70px ${nothingItem.accent}88`,
      }
    : undefined;
  const screenTone =
    result === "reward"
      ? "pack-screen-reward"
      : result === "S"
        ? "pack-screen-s"
        : result === "A"
          ? "pack-screen-a"
          : result === "B"
            ? "pack-screen-b"
            : result === "C"
              ? "pack-screen-c"
              : result === "D"
                ? "pack-screen-d"
                : result === "E"
                  ? "pack-screen-e"
                  : "pack-screen-empty";
  const burstClass =
    result === "reward"
      ? "db-reveal-reward"
      : result === "S"
        ? "db-reveal-s"
        : result === "A"
          ? "db-reveal-a"
          : result === "B"
            ? "db-reveal-b"
            : result === "empty"
              ? "db-reveal-empty"
              : "db-reveal-standard";
  const reveal = () => {
    if (revealScheduled.current) return;
    revealScheduled.current = true;
    setPull(100);
    // Keep the exact pack visible while its top piece performs the template animation.
    window.setTimeout(onReveal, 1400);
  };
  const showResult = stage === "burst";
  const flipAll = () =>
    setFlippedCards(new Set(revealCards.map((_, index) => index)));
  const toggleCard = (index: number) => {
    if (!flippedCards.has(index)) {
      setFlippedCards(previous => new Set(previous).add(index));
      return;
    }
    setZoomIndex(index);
  };
  const exactPackHtml = useMemo(() => {
    const payload = JSON.stringify(
      revealCards.map(entry => ({
        name: entry.card?.name ?? entry.nothingItem?.name ?? "Rien",
        image: entry.card?.imageUrl ?? "",
        icon: entry.nothingItem?.icon ?? "—",
        rank: entry.result,
      }))
    );
    return `${packTemplateHtml}<style>${packCardRenderingStyles}</style><style>html,body{overflow:hidden!important;width:100vw!important;height:100vh!important}body{gap:0!important}.stage{width:100vw!important;height:100vh!important;max-width:none!important}.front{padding:0!important;background:#050309!important;justify-content:center!important}.front img{width:100%!important;height:100%!important;object-fit:contain!important}.front i{font-size:clamp(42px,10vw,72px)}.front b{display:none!important}.btns{position:fixed!important;left:50%!important;bottom:24px!important;z-index:100!important;transform:translateX(-50%)!important}@media(max-width:600px){:root{--pw:min(62vw,250px)}}@media(min-width:601px){:root{--pw:min(32vw,390px)}}</style><script>(()=>{const d=${payload};const s=document.getElementById('stage');function r(){const cards=document.getElementById('cards'),first=cards&&cards.querySelector('.card');if(!cards||!first)return;while(cards.querySelectorAll('.card').length<d.length)cards.appendChild(first.cloneNode(true));cards.querySelectorAll('.card').forEach((c,i)=>{const x=d[i]||d[0],f=c.querySelector('.front');if(!f||!x)return;const rk=String(x.rank||'empty').toLowerCase(),tone={empty:['#6b7280','#1a1d22'],e:['#9aa3ad','#262b31'],d:['#5ad1ff','#0d3a52'],c:['#4ade80','#0f4a26'],b:['#ffd24a','#5a4308'],a:['#ff7a2f','#6b2200'],s:['#ff4df0','#3a0a52'],reward:['#ffd24a','#5a4308']}[rk]||['#6b7280','#1a1d22'];c.className='card '+(x.rank&&x.rank!=='empty'&&x.rank!=='reward'?'r-'+rk:'');c.style.setProperty('--c',tone[0]);c.style.setProperty('--c2',tone[1]);c.style.setProperty('--x','calc(var(--cw) * '+((i-(d.length-1)/2)*0.72).toFixed(2)+')');c.style.setProperty('--y',Math.abs(i-(d.length-1)/2)*9+'px');c.style.setProperty('--r',(i-(d.length-1)/2)*8+'deg');if(x.image){f.innerHTML='<s></s><img src="'+x.image+'" alt="">'}else{f.innerHTML='<s></s><i style="font-size:17px;font-weight:700;line-height:1.25;filter:none;color:#9ca3af">Aucune<br>carte</i><span></span>'}})}new MutationObserver(()=>{if(s&&s.classList.contains('fan')){const q=cs.firstChild?.getBoundingClientRect();parent.postMessage({type:'pack-template-ready',left:q?q.left+q.width/2:innerWidth/2,top:q?q.bottom+16:innerHeight-72},'*')}}).observe(s,{attributes:true,attributeFilter:['class']});document.addEventListener('pointerdown',()=>{try{A()}catch(e){}},{once:true,passive:true});parent.postMessage({type:'pack-template-loaded'},'*');setTimeout(r,0)})()</script>`;
  }, [revealCards]);
  useEffect(() => {
    setPackTemplateReady(false);
    setPackRevealed(false);
    setCollectionButtonPosition(null);
  }, [exactPackHtml]);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== packFrame.current?.contentWindow) return;
      if (event.data?.type === "pack-template-ready") {
        setPackTemplateReady(true);
        if (
          typeof event.data.left === "number" &&
          typeof event.data.top === "number"
        )
          setCollectionButtonPosition({
            left: event.data.left,
            top: event.data.top,
          });
      }
      if (event.data?.type === "pack-template-revealed") {
        setPackRevealed(true);
        setPackTemplateReady(true);
        if (
          typeof event.data.left === "number" &&
          typeof event.data.top === "number"
        ) {
          setCollectionButtonPosition({
            left: event.data.left,
            top: event.data.top,
          });
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden px-5 pack-screen ${stage === "logo" || stage === "pack" ? "pack-screen-neutral" : screenTone}`}
      role="dialog"
      aria-modal="true"
      aria-label="Ouverture manuelle du pack"
    >
      {stage !== "pack" && (
        <button
          type="button"
          onClick={onSkip}
          className="absolute right-5 top-5 z-30 inline-flex h-10 items-center gap-2 border border-white/35 bg-black/40 px-3 font-mono text-[9px] uppercase tracking-[.14em] text-white transition hover:border-white hover:bg-white hover:text-black"
          aria-label="Passer l’animation"
        >
          <SkipForward className="h-3.5 w-3.5" />
          Passer l’animation · Skip ⏭
        </button>
      )}
      <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:42px_42px]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,.1),transparent_30%,#050505_78%)]" />
      <div className="relative w-full max-w-md text-center">
        {stage === "logo" && (
          <div className="animate-[pulse_900ms_ease-in-out_infinite]">
            <img
              src="/manus-storage/lx-official-transparent_61ce594e.webp"
              alt="Luxsword Streaming"
              className="mx-auto h-28 w-28 object-contain drop-shadow-[0_0_42px_rgba(255,255,255,.45)]"
            />
            <p className="mt-7 font-mono text-[10px] uppercase tracking-[.34em] text-white">
              Luxsword Streaming
            </p>
            <p className="mt-3 text-sm text-zinc-400">Prépare ton ouverture.</p>
          </div>
        )}
        {stage === "pack" && (
          <div className="absolute inset-0 w-full">
            <iframe
              ref={packFrame}
              title="Ouverture du pack LX"
              srcDoc={exactPackHtml}
              className="fixed inset-0 z-[101] block h-screen w-screen max-w-none border-0 bg-transparent"
              allow="autoplay"
              sandbox="allow-scripts"
            />
            {packRevealed && (
              <button
                type="button"
                onClick={onCollection}
                className="collection-view-button fixed z-[200] inline-flex -translate-x-1/2 items-center gap-2 rounded-full border px-5 py-3 font-mono text-[10px] uppercase tracking-[.14em]"
                style={{
                  left: collectionButtonPosition?.left ?? "50%",
                  top:
                    collectionButtonPosition?.top ??
                    "calc(50% + min(30vw, 240px))",
                }}
              >
                Voir ma collection
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        {stage === "charge" && (
          <div
            className={`relative mx-auto grid h-72 w-72 place-items-center ${burstClass}`}
          >
            <div className="db-energy-ring absolute inset-3 rounded-full border border-white/70" />
            <div className="db-energy-ring db-energy-ring-delay absolute inset-10 rounded-full border border-white/40" />
            <div className="db-rays absolute inset-0" />
            <div className="relative z-10 text-center">
              <Zap className="mx-auto h-14 w-14 animate-pulse text-white" />
              <p className="mt-6 font-mono text-[10px] uppercase tracking-[.3em] text-white">
                {result === "reward"
                  ? "Récompense ultime"
                  : result === "empty"
                    ? "Aucune carte"
                    : "Carte obtenue"}
              </p>
              <p className="mt-2 text-sm text-zinc-400">Le reveal arrive…</p>
            </div>
          </div>
        )}
        {showResult && (
          <div className="relative text-center">
            <div className={`template-cards ${burstClass}`}>
              {revealCards.map((entry, index) => {
                const revealed = flippedCards.has(index);
                const entryCard = entry.card;
                const entryNothing = entry.nothingItem;
                const tone = entryCard?.rank ?? entry.result;
                return (
                  <button
                    type="button"
                    key={`${entryCard?.id ?? entryNothing?.name ?? "empty"}-${index}`}
                    className={`template-card ${revealed ? "flipped" : ""} ${entry.result === "S" ? "legendary" : entry.result === "A" ? "epic" : ""}`}
                    style={{
                      ["--x" as string]: `calc(var(--card-width) * ${((index - 2) * 0.62).toFixed(2)})`,
                      ["--y" as string]: `${Math.abs(index - 2) * 9}px`,
                      ["--r" as string]: `${(index - 2) * 8}deg`,
                      ["--c" as string]:
                        entryNothing?.accent ?? rankTone[tone] ?? "#5ad1ff",
                    }}
                    onClick={() => toggleCard(index)}
                    aria-label={`${revealed ? "Agrandir" : "Retourner"} la carte ${index + 1}`}
                  >
                    <span className="template-card-inner">
                      <span className="template-card-face template-card-back">
                        <b>LX</b>
                        <span>CARTE {index + 1}</span>
                      </span>
                      <span className="template-card-face template-card-front">
                        {entryCard ? (
                          <img src={entryCard.imageUrl} alt={entryCard.name} />
                        ) : (
                          <span
                            className="nothing-item-icon"
                            style={{ color: entryNothing?.accent }}
                          >
                            {entryNothing?.icon ?? "—"}
                          </span>
                        )}
                        <strong>
                          {entryCard?.name ?? entryNothing?.name ?? "Rien"}
                        </strong>
                        <small>
                          {entry.result === "empty"
                            ? "Rien · non collectionnable"
                            : `Rang ${entryCard ? rankLabel(entryCard.rank) : entry.result === "reward" ? "Unique" : entry.result}`}
                        </small>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-8 font-mono text-[11px] uppercase tracking-[.28em] text-white">
              {flippedCards.size === revealCards.length
                ? "Toutes les cartes sont révélées"
                : "Touche une carte pour la retourner, puis encore pour l’agrandir"}
            </p>
            <p className="mt-3 text-sm text-zinc-400">
              {revealCards.filter(entry => entry.card).length} carte
              {revealCards.filter(entry => entry.card).length > 1
                ? "s"
                : ""}{" "}
              ajoutée
              {revealCards.filter(entry => entry.card).length > 1 ? "s" : ""} ·
              les objets Rien restent visuels uniquement.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {flippedCards.size < revealCards.length && (
                <button
                  type="button"
                  onClick={flipAll}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-violet-600 px-4 font-mono text-[9px] uppercase tracking-[.12em] text-white shadow-[0_0_18px_rgba(0,229,255,.35)]"
                >
                  Tout révéler
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setZoomIndex(
                    revealCards.findIndex(entry => entry.card) >= 0
                      ? revealCards.findIndex(entry => entry.card)
                      : 0
                  )
                }
                className="inline-flex h-10 items-center gap-2 border border-white/30 px-3 font-mono text-[9px] uppercase tracking-[.12em] text-white hover:border-white"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Voir une carte
              </button>
            </div>
            <button
              type="button"
              onClick={onCollection}
              className="mt-8 inline-flex h-12 items-center gap-3 border border-white bg-white px-7 font-mono text-[10px] uppercase tracking-[.16em] text-black transition hover:bg-zinc-200"
            >
              <Package className="h-4 w-4" />
              Voir ma collection
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
        {zoomIndex !== null && revealCards[zoomIndex] && (
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Carte en plein écran"
          >
            <button
              type="button"
              onClick={() => setZoomIndex(null)}
              className="absolute right-5 top-5 grid h-11 w-11 place-items-center border border-white/30 text-white"
              aria-label="Fermer le plein écran"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="flex flex-col items-center">
              {revealCards[zoomIndex].card ? (
                <img
                  src={revealCards[zoomIndex].card.imageUrl}
                  alt={revealCards[zoomIndex].card.name}
                  className="max-h-[78vh] max-w-[92vw] object-contain"
                />
              ) : (
                <div
                  className="nothing-item-card"
                  style={{
                    borderColor: revealCards[zoomIndex].nothingItem?.accent,
                  }}
                >
                  <span
                    className="nothing-item-icon"
                    style={{
                      color: revealCards[zoomIndex].nothingItem?.accent,
                    }}
                  >
                    {revealCards[zoomIndex].nothingItem?.icon ?? "—"}
                  </span>
                  <strong>
                    {revealCards[zoomIndex].nothingItem?.name ?? "Rien"}
                  </strong>
                  <small>Non collectionnable</small>
                </div>
              )}
              <p className="mt-4 text-center text-sm font-bold text-white">
                {revealCards[zoomIndex].card?.name ??
                  revealCards[zoomIndex].nothingItem?.name ??
                  "Rien"}
              </p>
            </div>
            {revealCards[zoomIndex].card && (
              <a
                href={revealCards[zoomIndex].card.imageUrl}
                download={`${revealCards[zoomIndex].card.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-rang-${revealCards[zoomIndex].card.rank}.png`}
                className="absolute bottom-6 inline-flex h-11 items-center gap-2 border border-white bg-white px-5 font-mono text-[10px] uppercase tracking-[.14em] text-black"
              >
                <Download className="h-4 w-4" />
                Télécharger l’image
              </a>
            )}
          </div>
        )}
      </div>
      <p className="absolute bottom-6 left-0 right-0 text-center font-mono text-[9px] uppercase tracking-[.16em] text-zinc-600">
        {stage === "burst"
          ? "Continue uniquement avec le bouton"
          : stage === "charge"
            ? "Prépare-toi à la révélation"
            : "Pack LX · découpe gauche → droite"}
      </p>
    </div>
  );
}
