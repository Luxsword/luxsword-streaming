import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallAppPrompt() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!installEvent || dismissed) return null;

  const install = async () => {
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstallEvent(null);
  };

  return (
    <aside className="fixed inset-x-3 bottom-4 z-50 mx-auto flex max-w-md items-center gap-3 border border-white/25 bg-black/95 p-3 text-white shadow-[0_16px_48px_rgba(0,0,0,.55)] backdrop-blur-md" aria-label="Installer Luxsword Streaming">
      <Download className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
      <p className="min-w-0 flex-1 font-mono text-[11px] uppercase leading-5 tracking-[.08em]">Installer Luxsword Streaming sur cet appareil</p>
      <button type="button" onClick={install} className="shrink-0 border border-white bg-white px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[.08em] text-black transition hover:bg-transparent hover:text-white">Installer</button>
      <button type="button" onClick={() => setDismissed(true)} aria-label="Fermer" className="shrink-0 text-zinc-300 transition hover:text-white"><X className="h-4 w-4" /></button>
    </aside>
  );
}
