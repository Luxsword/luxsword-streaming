import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useTwitchLive } from "@/components/TwitchLiveNow";
import { addSeenLive } from "@shared/twitchLive";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";

const replaySnapshotKey = "luxsword:notifications:replays";
const cycleSnapshotKey = "luxsword:notifications:pack-cycle";

function packCycleKey(now = new Date()) {
  const date = new Date(now);
  if (date.getHours() < 20) date.setDate(date.getDate() - 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function notify(title: string, body: string) {
  toast(title, { description: body });
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try { new Notification(title, { body, icon: "/manus-storage/lx-official-transparent_61ce594e.webp" }); }
    catch { /* The site toast still works when native notifications are unsupported. */ }
  }
}

export default function SiteNotifications() {
  const { siteNotificationsEnabled } = useUserPreferences();
  const replaysQuery = trpc.replays.listPublished.useQuery(undefined, { refetchInterval: 60_000 });
  const firstRun = useRef(true);
  const liveQuery = useTwitchLive();
  const sessionSeen = useRef(new Set<string>());

  useEffect(() => {
    const stream = liveQuery.data?.stream;
    if (!stream || sessionSeen.current.has(stream.streamId)) return;
    sessionSeen.current.add(stream.streamId);
    let isNew = true;
    try {
      const key = "luxsword:notifications:twitch-lives";
      const seen = addSeenLive(localStorage.getItem(key), stream.streamId);
      localStorage.setItem(key, seen.value);
      isNew = seen.isNew;
    } catch { /* In-memory deduplication remains available without storage. */ }
    if (!isNew) return;
    if (!siteNotificationsEnabled) return;
    toast("Luxsword est en live sur Twitch", {
      description: stream.title,
      action: { label: "Voir le live", onClick: () => { window.open(stream.url, "_blank", "noopener,noreferrer"); } },
      duration: 8_000,
    });
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        const notification = new Notification("Luxsword est en live sur Twitch", {
          body: stream.title, tag: `twitch-live-${stream.streamId}`,
          icon: "/manus-storage/lx-official-transparent_61ce594e.webp",
        });
        notification.onclick = () => { window.open(stream.url, "_blank", "noopener,noreferrer"); notification.close(); };
      } catch { /* Some mobile browsers only support service-worker notifications. */ }
    }
  }, [liveQuery.data, siteNotificationsEnabled]);

  useEffect(() => {
    const replays = replaysQuery.data ?? [];
    if (!replays.length) return;
    const latest = replays.slice(0, 5).map(item => item.id).join(",");
    const previous = window.localStorage.getItem(replaySnapshotKey);
    window.localStorage.setItem(replaySnapshotKey, latest);
    if (siteNotificationsEnabled && !firstRun.current && previous && latest !== previous) {
      const newest = replays[0];
      if (newest) notify("Nouvelle rediffusion publiée", newest.title);
    }
    firstRun.current = false;
  }, [replaysQuery.data, siteNotificationsEnabled]);

  useEffect(() => {
    const current = packCycleKey();
    const previous = window.localStorage.getItem(cycleSnapshotKey);
    window.localStorage.setItem(cycleSnapshotKey, current);
    if (siteNotificationsEnabled && previous && previous !== current) {
      notify("Packs renouvelés", "Tes 50 ouvertures quotidiennes sont disponibles pour le nouveau cycle.");
    }
    const timer = window.setInterval(() => {
      const next = packCycleKey();
      const saved = window.localStorage.getItem(cycleSnapshotKey);
      if (saved !== next) {
        window.localStorage.setItem(cycleSnapshotKey, next);
        if (siteNotificationsEnabled) notify("Packs renouvelés", "Tes 50 ouvertures quotidiennes sont disponibles.");
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [siteNotificationsEnabled]);

  return null;
}
