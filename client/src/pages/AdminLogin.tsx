import { FormEvent, useCallback, useEffect, useState } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { KeyRound, Loader2, Radio, ScanFace, ShieldCheck } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";

export default function AdminLogin() {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const login = trpc.auth.loginWithCode.useMutation();
  const { mutateAsync: clearCodeSession, isPending: isClearingCodeSession } = trpc.auth.logoutCode.useMutation();
  const { refetch: refetchCurrentUser } = trpc.auth.me.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const passkeyStatus = trpc.auth.passkeyStatus.useQuery();
  const registrationOptions = trpc.auth.passkeyRegistrationOptions.useQuery(undefined, { enabled: false });
  const registrationVerify = trpc.auth.passkeyRegistrationVerify.useMutation();
  const authenticationOptions = trpc.auth.passkeyAuthenticationOptions.useQuery(undefined, { enabled: false });
  const authenticationVerify = trpc.auth.passkeyAuthenticationVerify.useMutation();
  const [code, setCode] = useState("");
  const [isSessionReset, setIsSessionReset] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isCodeAuthenticated, setIsCodeAuthenticated] = useState(false);
  const [isPasskeyBusy, setIsPasskeyBusy] = useState(false);
  const [passkeyLabel, setPasskeyLabel] = useState("Mon appareil");

  const resetCodeSession = useCallback(async () => {
    setIsSessionReset(false);
    setResetError(null);
    setCode("");
    setIsCodeAuthenticated(false);
    try {
      await clearCodeSession();
      const refreshedUser = await refetchCurrentUser();
      if (refreshedUser.data?.loginMethod === "admin-code") throw new Error("La session par code est encore active.");
      await utils.auth.me.invalidate();
      setIsSessionReset(true);
    } catch {
      setResetError("La session n’a pas pu être verrouillée. Vérifiez votre connexion puis réessayez avant de saisir le code.");
    }
  }, [clearCodeSession, refetchCurrentUser, utils.auth.me]);

  useEffect(() => { void resetCodeSession(); }, [resetCodeSession]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isSessionReset) return;
    try {
      await login.mutateAsync({ code });
      await utils.auth.me.invalidate();
      setIsCodeAuthenticated(true);
      setCode("");
      toast.success("Code accepté. Tu peux maintenant enregistrer Face ID ou une empreinte.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Code d’accès incorrect.");
      setCode("");
    }
  };

  const registerPasskey = async () => {
    setIsPasskeyBusy(true);
    try {
      const result = await registrationOptions.refetch();
      if (!result.data) throw new Error("Impossible de préparer la passkey.");
      const response = await startRegistration({ optionsJSON: result.data });
      await registrationVerify.mutateAsync({ response, label: passkeyLabel });
      await passkeyStatus.refetch();
      toast.success("Passkey enregistrée. Face ID ou la sécurité de ton appareil pourra maintenant ouvrir l’administration.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "L’enregistrement biométrique a été annulé.");
    } finally {
      setIsPasskeyBusy(false);
    }
  };

  const loginWithPasskey = async () => {
    setIsPasskeyBusy(true);
    try {
      const result = await authenticationOptions.refetch();
      if (!result.data) throw new Error("Aucune passkey disponible.");
      const response = await startAuthentication({ optionsJSON: result.data });
      await authenticationVerify.mutateAsync({ response });
      await utils.auth.me.invalidate();
      setLocation("/admin");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La vérification Face ID a été annulée.");
    } finally {
      setIsPasskeyBusy(false);
    }
  };

  return <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background p-5 text-foreground"><div className="pointer-events-none absolute inset-0 grid-fade" /><section className="relative w-full max-w-md border border-white/15 bg-black/70 p-6 shadow-[0_25px_80px_rgba(0,0,0,.5)] sm:p-8"><div className="flex items-center justify-between"><a href="/" className="font-mono text-sm tracking-[-.05em]">LUXSWORD_ STREAMING</a><Radio className="h-4 w-4 text-white" /></div><div className="mt-12"><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-white" />Espace protégé</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em]">Administration</h1><p className="mt-4 text-sm leading-6 text-zinc-400">Utilise Face ID, ton empreinte, Windows Hello ou le code de secours.</p></div>{passkeyStatus.data?.registered && <Button type="button" onClick={() => void loginWithPasskey()} disabled={isPasskeyBusy} className="mt-8 w-full gap-2"><ScanFace className="h-4 w-4" />{isPasskeyBusy ? "Vérification…" : "Utiliser Face ID / empreinte"}</Button>}<form onSubmit={submit} className="mt-6 space-y-4"><div className="space-y-2"><Label htmlFor="admin-code">Code de secours</Label><div className="relative"><KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input id="admin-code" type="password" autoComplete="current-password" required disabled={!isSessionReset || isCodeAuthenticated} value={code} onChange={event => setCode(event.target.value)} className="pl-10" placeholder="Votre code secret" /></div></div>{resetError ? <div role="alert" className="border border-red-300/35 bg-red-300/10 p-3"><p className="text-xs leading-5 text-red-100">{resetError}</p><button type="button" onClick={() => void resetCodeSession()} disabled={isClearingCodeSession} className="mt-2 font-mono text-[10px] uppercase tracking-[.12em] text-white underline underline-offset-4 disabled:opacity-50">{isClearingCodeSession ? "Vérification…" : "Réessayer"}</button></div> : <p className="text-xs leading-5 text-muted-foreground">{isCodeAuthenticated ? "Code accepté. Enregistre une passkey ou ouvre l’administration." : isSessionReset ? "Le code est redemandé à chaque ouverture de cette page." : "Verrouillage de la session en cours…"}</p>}<Button type="submit" className="w-full gap-2" disabled={login.isPending || !isSessionReset || isCodeAuthenticated}>{login.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}Ouvrir avec le code</Button></form>{isCodeAuthenticated && <div className="mt-5 grid gap-2"><div className="space-y-2"><Label htmlFor="passkey-label">Nom de cet appareil</Label><Input id="passkey-label" value={passkeyLabel} maxLength={120} onChange={event => setPasskeyLabel(event.target.value)} placeholder="iPhone de Luxsword_" /></div><Button type="button" variant="outline" onClick={() => void registerPasskey()} disabled={isPasskeyBusy || !passkeyLabel.trim()} className="w-full gap-2"><ScanFace className="h-4 w-4" />{isPasskeyBusy ? "Préparation…" : passkeyStatus.data?.registered ? "Ajouter cet appareil" : "Configurer Face ID / empreinte"}</Button><Button type="button" onClick={() => setLocation("/admin")} className="w-full">Continuer vers l’administration</Button></div>}<div className="my-6 h-px bg-white/10" /><button type="button" onClick={() => startLogin()} className="w-full font-mono text-[10px] uppercase tracking-[.13em] text-muted-foreground transition hover:text-white">Se connecter avec Manus</button></section></main>;
}
