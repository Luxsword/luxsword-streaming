import { FormEvent, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { KeyRound, Loader2, Radio, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";

export default function AdminLogin() {
  const [, setLocation] = useLocation();
  const { user, loading } = useAuth();
  const utils = trpc.useUtils();
  const login = trpc.auth.loginWithCode.useMutation();
  const [code, setCode] = useState("");

  useEffect(() => {
    if (user?.role === "admin") setLocation("/admin");
  }, [setLocation, user?.role]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await login.mutateAsync({ code });
      await utils.auth.me.invalidate();
      setLocation("/admin");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Code d’accès incorrect.");
      setCode("");
    }
  };

  return <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background p-5 text-foreground"><div className="pointer-events-none absolute inset-0 grid-fade" /><section className="relative w-full max-w-md border border-white/15 bg-black/70 p-6 shadow-[0_25px_80px_rgba(0,0,0,.5)] sm:p-8"><div className="flex items-center justify-between"><a href="/" className="font-mono text-sm tracking-[-.05em]">LUXSWORD_ STREAMING</a><Radio className="h-4 w-4 text-white" /></div><div className="mt-12"><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-white" />Espace protégé</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em]">Administration</h1><p className="mt-4 text-sm leading-6 text-zinc-400">Entrez votre code d’accès personnel pour gérer les rediffusions, playlists et annonces.</p></div><form onSubmit={submit} className="mt-8 space-y-4"><div className="space-y-2"><Label htmlFor="admin-code">Code d’accès</Label><div className="relative"><KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input id="admin-code" type="password" autoComplete="current-password" required value={code} onChange={event => setCode(event.target.value)} className="pl-10" placeholder="Votre code secret" /></div></div><Button type="submit" className="w-full gap-2" disabled={login.isPending || loading}>{login.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}Ouvrir l’administration</Button></form><div className="my-6 h-px bg-white/10" /><button type="button" onClick={() => startLogin()} className="w-full font-mono text-[10px] uppercase tracking-[.13em] text-muted-foreground transition hover:text-white">Se connecter avec Manus</button></section></main>;
}
