import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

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
    new Notification(title, { body, icon: "/manus-storage/lx-official-transparent_61ce594e.webp" });
  }
}

export default function SiteNotifications() {
  const replaysQuery = trpc.replays.listPublished.useQuery(undefined, { refetchInterval: 60_000 });
  const firstRun = useRef(true);

  useEffect(() => {
    const replays = replaysQuery.data ?? [];
    if (!replays.length) return;
    const latest = replays.slice(0, 5).map(item => item.id).join(",");
    const previous = window.localStorage.getItem(replaySnapshotKey);
    window.localStorage.setItem(replaySnapshotKey, latest);
    if (!firstRun.current && previous && latest !== previous) {
      const newest = replays[0];
      if (newest) notify("Nouvelle rediffusion publiée", newest.title);
    }
    firstRun.current = false;
  }, [replaysQuery.data]);

  useEffect(() => {
    const current = packCycleKey();
    const previous = window.localStorage.getItem(cycleSnapshotKey);
    window.localStorage.setItem(cycleSnapshotKey, current);
    if (previous && previous !== current) {
      notify("Packs renouvelés", "Tes 50 ouvertures quotidiennes sont disponibles pour le nouveau cycle.");
    }
    const timer = window.setInterval(() => {
      const next = packCycleKey();
      const saved = window.localStorage.getItem(cycleSnapshotKey);
      if (saved !== next) {
        window.localStorage.setItem(cycleSnapshotKey, next);
        notify("Packs renouvelés", "Tes 50 ouvertures quotidiennes sont disponibles.");
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return null;
}
