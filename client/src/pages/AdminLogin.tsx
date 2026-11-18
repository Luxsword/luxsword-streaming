import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, LogIn, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import LoadingLogo from "@/components/LoadingLogo";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";

export default function AdminLogin() {
  const utils = trpc.useUtils();
  const session = trpc.auth.me.useQuery(undefined, { retry: false });
  const logout = trpc.auth.logout.useMutation();
  const [switching, setSwitching] = useState(false);
  const changeAccount = async () => {
    setSwitching(true);
    try {
      await logout.mutateAsync();
      // Remove the preview Bearer fallback before any refetch can restore the previous account.
      try { sessionStorage.removeItem("manus-cookie"); } catch { /* Storage may be disabled. */ }
      utils.auth.me.setData(undefined, null);
      await utils.auth.me.invalidate();
      startLogin();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de changer de compte. Réessaie.");
      setSwitching(false);
    }
  };
  return <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background p-5 text-foreground"><div className="pointer-events-none absolute inset-0 grid-fade" /><section className="relative w-full max-w-md border border-white/15 bg-black/70 p-6 shadow-[0_25px_80px_rgba(0,0,0,.5)] sm:p-8"><Link href="/" className="inline-flex items-center gap-3"><img src="/manus-storage/lx-official-transparent_61ce594e_4f995add.webp" alt="" className="h-10 w-10 object-contain" /><span className="font-mono text-sm">LUXSWORD STREAMING</span></Link><div className="mt-10"><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" />Compte propriétaire uniquement</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em]">Administration</h1><p className="mt-4 text-sm leading-6 text-zinc-400">Seul le compte Manus qui possède ce site peut accéder à l’administration. Les autres comptes Manus et Twitch ne disposent d’aucun accès.</p></div>{session.isLoading ? <LoadingLogo label="Vérification de ton compte Manus…" /> : session.data?.isOwner ? <><p className="mt-7 border border-emerald-200/25 bg-emerald-950/20 p-3 text-sm text-emerald-100">Compte propriétaire reconnu : {session.data.name || "Luxsword"}.</p><Button asChild className="mt-5 w-full gap-2"><Link href="/admin">Entrer dans l’administration<ArrowRight className="h-4 w-4" /></Link></Button></> : session.data ? <><div role="alert" className="mt-7 border border-red-300/30 bg-red-950/20 p-4"><p className="font-semibold text-red-100">Accès refusé pour ce compte</p><p className="mt-2 text-sm leading-6 text-red-100/70">Le compte connecté n’est pas le propriétaire. Reconnecte-toi avec le compte Manus utilisé pour créer ce site.</p></div><Button type="button" onClick={() => void changeAccount()} disabled={switching} className="mt-5 w-full gap-2"><LogIn className="h-4 w-4" />{switching ? "Redirection…" : "Changer de compte Manus"}</Button></> : <Button type="button" onClick={() => startLogin()} className="mt-8 w-full gap-2"><LogIn className="h-4 w-4" />Se connecter avec mon compte Manus</Button>}<p className="mt-5 text-xs leading-5 text-zinc-500">Le code de secours et Face ID seuls ne permettent plus de se connecter.</p><Link href="/" className="mt-6 inline-block text-xs text-zinc-400 underline underline-offset-4 hover:text-white">Retour à l’accueil</Link></section></main>;
}
