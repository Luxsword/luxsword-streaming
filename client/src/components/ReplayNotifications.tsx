import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { trpc } from "@/lib/trpc";

const ENABLED_KEY = "luxsword-replay-notifications";
const LATEST_KEY = "luxsword-latest-notified-replay";

function isSupported() {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
}

export function ReplayNotificationMonitor() {
  const replaysQuery = trpc.replays.listPublished.useQuery(undefined, {
    enabled: isSupported(),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!isSupported() || Notification.permission !== "granted") return;
    if (window.localStorage.getItem(ENABLED_KEY) !== "1") return;
    const newest = replaysQuery.data?.[0];
    if (!newest) return;
    const newestId = String(newest.id);
    const previousId = window.localStorage.getItem(LATEST_KEY);
    if (!previousId) {
      window.localStorage.setItem(LATEST_KEY, newestId);
      return;
    }
    if (previousId === newestId) return;
    window.localStorage.setItem(LATEST_KEY, newestId);
    navigator.serviceWorker.ready.then(registration => {
      registration.showNotification("Nouvelle rediffusion", {
        body: newest.title,
        icon: "/manus-storage/luxsword-pwa-icon-black-192_8b8da779.png",
        badge: "/manus-storage/luxsword-pwa-icon-black-192_8b8da779.png",
        tag: `replay-${newestId}`,
        data: { url: `/watch/${newest.slug}` },
      });
    }).catch(() => undefined);
  }, [replaysQuery.data]);

  return null;
}

export function ReplayNotificationSettings() {
  const [enabled, setEnabled] = useState(() => typeof window !== "undefined" && window.localStorage.getItem(ENABLED_KEY) === "1" && Notification.permission === "granted");
  const [busy, setBusy] = useState(false);
  const supported = isSupported();

  const enable = async () => {
    if (!supported) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        window.localStorage.setItem(ENABLED_KEY, "1");
        window.dispatchEvent(new Event("luxsword-notifications-changed"));
        setEnabled(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const disable = () => {
    window.localStorage.removeItem(ENABLED_KEY);
    window.dispatchEvent(new Event("luxsword-notifications-changed"));
    setEnabled(false);
  };

  if (!supported) return <p className="text-sm text-zinc-400">Les notifications ne sont pas disponibles dans ce navigateur.</p>;
  if (Notification.permission === "denied") return <p className="text-sm text-zinc-400">Les notifications sont bloquées. Autorise-les dans les réglages du navigateur pour les activer.</p>;
  return enabled ? (
    <button type="button" onClick={disable} className="inline-flex items-center gap-2 border border-white/35 px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] text-white transition hover:border-white hover:bg-white hover:text-black"><BellOff className="h-4 w-4" />Désactiver les notifications</button>
  ) : (
    <button type="button" onClick={enable} disabled={busy} className="inline-flex items-center gap-2 bg-white px-4 py-3 font-mono text-[10px] uppercase tracking-[.12em] text-black transition hover:bg-zinc-200 disabled:opacity-60"><Bell className="h-4 w-4" />{busy ? "Activation…" : "Activer les notifications"}</button>
  );
}
