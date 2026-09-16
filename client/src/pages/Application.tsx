import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Download, MonitorDown, Share2, Smartphone } from "lucide-react";
import { Link } from "wouter";
import PublicHeader from "@/components/PublicHeader";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function Application() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const installOnPc = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main className="container pb-20 pt-10 sm:pt-16">
        <Link href="/" className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.15em] text-muted-foreground transition hover:text-white"><ArrowLeft className="h-4 w-4" />Retour à l’accueil</Link>
        <section className="mt-10 max-w-4xl border-y border-white/15 py-10 sm:py-14">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground"><Download className="h-3.5 w-3.5 text-white" />Application officielle</p>
          <h1 className="mt-4 max-w-3xl text-5xl font-extrabold leading-[.92] tracking-[-.075em] sm:text-7xl">Luxsword_<br /><span className="text-zinc-500">partout avec toi.</span></h1>
          <p className="mt-7 max-w-2xl text-base leading-7 text-zinc-300">Installe Luxsword_ Streaming sur ton ordinateur ou ton téléphone. L’application reste reliée au site en temps réel : les nouvelles rediffusions, annonces et playlists apparaissent sans créer une deuxième bibliothèque.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {installPrompt ? <button type="button" onClick={installOnPc} className="inline-flex items-center gap-2 bg-white px-5 py-3 font-mono text-[10px] uppercase tracking-[.14em] text-black transition hover:bg-zinc-200"><Download className="h-4 w-4" />Installer sur cet ordinateur</button> : installed ? <span className="inline-flex items-center gap-2 border border-white/30 px-5 py-3 font-mono text-[10px] uppercase tracking-[.14em] text-white"><Check className="h-4 w-4" />Application installée</span> : <a href="#installation" className="inline-flex items-center gap-2 bg-white px-5 py-3 font-mono text-[10px] uppercase tracking-[.14em] text-black transition hover:bg-zinc-200">Voir comment installer<ArrowUpRight className="h-4 w-4" /></a>}
            <Link href="/rediffusions" className="inline-flex items-center gap-2 border border-white/25 px-5 py-3 font-mono text-[10px] uppercase tracking-[.14em] text-white transition hover:border-white hover:bg-white hover:text-black">Voir les rediffusions<ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </section>

        <section id="installation" className="grid gap-4 py-10 sm:grid-cols-2 sm:py-14">
          <article className="border border-white/15 bg-white/[.035] p-6 sm:p-8">
            <MonitorDown className="h-7 w-7 text-white" />
            <p className="mt-8 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Ordinateur</p>
            <h2 className="mt-2 text-2xl font-bold tracking-[-.045em]">Une application toujours à jour</h2>
            <p className="mt-4 text-sm leading-6 text-zinc-400">Sur Chrome ou Edge, ouvre le menu du navigateur puis choisis « Installer Luxsword_ Streaming » ou utilise l’icône d’installation dans la barre d’adresse. L’application s’ouvrira dans sa propre fenêtre et restera connectée au site en temps réel.</p>
          </article>
          <article className="border border-white/15 bg-white/[.035] p-6 sm:p-8">
            <Smartphone className="h-7 w-7 text-white" />
            <p className="mt-8 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">iPhone et téléphone</p>
            <h2 className="mt-2 text-2xl font-bold tracking-[-.045em]">Ajouter à l’écran d’accueil</h2>
            <p className="mt-4 text-sm leading-6 text-zinc-400">Depuis Safari, ouvre le site, touche le bouton Partager, sélectionne « Sur l’écran d’accueil », puis confirme avec « Ajouter ». L’icône Luxsword_ Streaming apparaîtra comme une application, sans Expo Go.</p>
            <div className="mt-5 inline-flex items-center gap-2 border border-white/15 px-3 py-2 font-mono text-[9px] uppercase tracking-[.12em] text-zinc-300"><Share2 className="h-3.5 w-3.5" />Partager puis ajouter</div>
          </article>
        </section>

        <section className="border border-white/15 bg-black p-6 sm:p-8">
          <p className="font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground">Synchronisé avec le site</p>
          <div className="mt-4 grid gap-4 text-sm text-zinc-300 sm:grid-cols-3">
            <div className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-white" /><span>Rediffusions publiées au même endroit</span></div>
            <div className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-white" /><span>Annonces et playlists actualisées</span></div>
            <div className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-white" /><span>Recherche, chaînes et navigation conservées</span></div>
          </div>
        </section>
      </main>
    </div>
  );
}
