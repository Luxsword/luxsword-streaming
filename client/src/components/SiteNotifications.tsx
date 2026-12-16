import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useTwitchLive } from "@/components/TwitchLiveNow";
import { addSeenLive } from "@shared/twitchLive";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";
import { usePublicTranslation } from "@/hooks/usePublicTranslation";

const replaySnapshotKey = "luxsword:notifications:replays";
const cycleSnapshotKey = "luxsword:notifications:pack-cycle";

function packCycleKey(now = new Date()) {
  const date = new Date(now);
  if (date.getHours() < 20) date.setDate(date.getDate() - 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isInDoNotDisturb(start: string, end: string, now = new Date()) {
  const current = now.getHours() * 60 + now.getMinutes();
  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);
  const from = (startHour || 0) * 60 + (startMinute || 0);
  const to = (endHour || 0) * 60 + (endMinute || 0);
  return from === to ? false : from < to ? current >= from && current < to : current >= from || current < to;
}

function playNotificationSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.04, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.18);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.2);
    window.setTimeout(() => void context.close(), 300);
  } catch { /* Le son est facultatif et peut être bloqué par le navigateur. */ }
}

function notify(title: string, body: string, sound: boolean) {
  toast(title, { description: body });
  if (sound) playNotificationSound();
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try { new Notification(title, { body, icon: "/manus-storage/lx-official-transparent_61ce594e.webp" }); }
    catch { /* The site toast still works when native notifications are unsupported. */ }
  }
}

export default function SiteNotifications() {
  const t = usePublicTranslation();
  const { siteNotificationsEnabled, notifications, notificationSounds, doNotDisturb, doNotDisturbStart, doNotDisturbEnd } = useUserPreferences();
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
    if (!siteNotificationsEnabled || !notifications.live || (doNotDisturb && isInDoNotDisturb(doNotDisturbStart, doNotDisturbEnd))) return;
    toast(t("public.liveNow"), {
      description: stream.title,
      action: { label: t("public.watchLive"), onClick: () => { window.open(stream.url, "_blank", "noopener,noreferrer"); } },
      duration: 8_000,
    });
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        const notification = new Notification(t("public.liveNow"), {
          body: stream.title, tag: `twitch-live-${stream.streamId}`,
          icon: "/manus-storage/lx-official-transparent_61ce594e.webp",
        });
        notification.onclick = () => { window.open(stream.url, "_blank", "noopener,noreferrer"); notification.close(); };
      } catch { /* Some mobile browsers only support service-worker notifications. */ }
    }
  }, [doNotDisturb, doNotDisturbEnd, doNotDisturbStart, liveQuery.data, notificationSounds, notifications.live, siteNotificationsEnabled]);

  useEffect(() => {
    const replays = replaysQuery.data ?? [];
    if (!replays.length) return;
    const latest = replays.slice(0, 5).map(item => item.id).join(",");
    const previous = window.localStorage.getItem(replaySnapshotKey);
    window.localStorage.setItem(replaySnapshotKey, latest);
    if (siteNotificationsEnabled && notifications.replays && !firstRun.current && previous && latest !== previous && !(doNotDisturb && isInDoNotDisturb(doNotDisturbStart, doNotDisturbEnd))) {
      const newest = replays[0];
      if (newest) notify(t("public.newReplay"), newest.title, notificationSounds);
    }
    firstRun.current = false;
  }, [doNotDisturb, doNotDisturbEnd, doNotDisturbStart, notificationSounds, notifications.replays, replaysQuery.data, siteNotificationsEnabled]);

  useEffect(() => {
    const current = packCycleKey();
    const previous = window.localStorage.getItem(cycleSnapshotKey);
    window.localStorage.setItem(cycleSnapshotKey, current);
    if (siteNotificationsEnabled && notifications.packs && previous && previous !== current && !(doNotDisturb && isInDoNotDisturb(doNotDisturbStart, doNotDisturbEnd))) {
      notify(t("public.packsRenewed"), "Tes 50 ouvertures quotidiennes sont disponibles pour le nouveau cycle.", notificationSounds);
    }
    const timer = window.setInterval(() => {
      const next = packCycleKey();
      const saved = window.localStorage.getItem(cycleSnapshotKey);
      if (saved !== next) {
        window.localStorage.setItem(cycleSnapshotKey, next);
        if (siteNotificationsEnabled && notifications.packs && !(doNotDisturb && isInDoNotDisturb(doNotDisturbStart, doNotDisturbEnd))) notify(t("public.packsRenewed"), t("public.packsAvailable"), notificationSounds);
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [doNotDisturb, doNotDisturbEnd, doNotDisturbStart, notificationSounds, notifications.packs, siteNotificationsEnabled]);

  return null;
}
