import { Bell, Bot, Check, Gauge, Globe2, Image, RotateCcw, Settings, Sparkles, Volume2, X } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { useUserPreferences, type Language } from "@/contexts/UserPreferencesContext";

function SettingRow({ checked, label, description, icon, onChange }: { checked: boolean; label: string; description: string; icon: ReactNode; onChange: (value: boolean) => void }) {
  return <label className="public-settings-row"><span className="public-settings-row-icon">{icon}</span><span className="min-w-0 flex-1"><span className="public-settings-label">{label}</span><span className="public-settings-description">{description}</span></span><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} className="sr-only" /><span className={`public-settings-switch ${checked ? "is-on" : ""}`} aria-hidden="true"><span>{checked && <Check className="h-3 w-3" />}</span></span></label>;
}

const copy = {
  fr: { title: "Paramètres", intro: "Ces réglages sont enregistrés sur cet appareil uniquement.", main: "Paramètres", advanced: "Paramètres avancés", ai: "Assistant IA", aiDesc: "Afficher le bouton d’aide Luxsword.", notify: "Notifications du site", sounds: "Sons des packs", data: "Économie de données", auto: "Lecture automatique", cards: "Affichage des cartes", motion: "Réduire les animations", reset: "Réinitialiser les paramètres", language: "Langue", live: "Lives Twitch", replays: "Nouvelles rediffusions", packs: "Renouvellement des packs", rewards: "Récompenses", close: "Fermer les paramètres" },
  en: { title: "Settings", intro: "These settings are saved on this device only.", main: "Settings", advanced: "Advanced settings", ai: "AI assistant", aiDesc: "Show the Luxsword help button.", notify: "Site notifications", sounds: "Pack sounds", data: "Data saver", auto: "Autoplay", cards: "Card display", motion: "Reduce animations", reset: "Reset settings", language: "Language", live: "Twitch live", replays: "New replays", packs: "Pack renewal", rewards: "Rewards", close: "Close settings" },
  es: { title: "Ajustes", intro: "Estos ajustes se guardan solo en este dispositivo.", main: "Ajustes", advanced: "Ajustes avanzados", ai: "Asistente IA", aiDesc: "Mostrar el botón de ayuda Luxsword.", notify: "Notificaciones del sitio", sounds: "Sonidos de los packs", data: "Ahorro de datos", auto: "Reproducción automática", cards: "Mostrar cartas", motion: "Reducir animaciones", reset: "Restablecer ajustes", language: "Idioma", live: "Directos de Twitch", replays: "Nuevas repeticiones", packs: "Renovación de packs", rewards: "Recompensas", close: "Cerrar ajustes" },
} as const;

export default function PublicUserSettings({ inHeader = false }: { inHeader?: boolean }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"main" | "advanced">("main");
  const p = useUserPreferences();
  const t = copy[p.language];
  const setNotification = (key: keyof typeof p.notifications, value: boolean) => p.setPreference("notifications", { ...p.notifications, [key]: value });
  return <div className={`public-settings ${inHeader ? "public-settings-in-header" : ""}`} aria-live="polite">
    {open && <section className="public-settings-panel" aria-label={t.title}>
      <div className="public-settings-header"><div className="flex items-center gap-3"><span className="public-settings-avatar"><Settings className="h-4 w-4" /></span><div><p className="public-ai-eyebrow">PERSONNALISATION</p><h2>{t.title}</h2></div></div><button type="button" className="public-settings-close" onClick={() => setOpen(false)} aria-label={t.close}><X className="h-4 w-4" /></button></div>
      <div className="public-settings-tabs" role="tablist" aria-label={t.title}>
        <button type="button" role="tab" aria-selected={tab === "main"} className={tab === "main" ? "is-active" : ""} onClick={() => setTab("main")}>{t.main}</button>
        <button type="button" role="tab" aria-selected={tab === "advanced"} className={tab === "advanced" ? "is-active" : ""} onClick={() => setTab("advanced")}>{t.advanced}</button>
      </div>
      <div className="public-settings-body">
        <p className="public-settings-intro">{t.intro}</p>
        {tab === "main" ? <>
          <SettingRow checked={p.aiEnabled} label={t.ai} description={t.aiDesc} icon={<Bot className="h-4 w-4" />} onChange={v => p.setPreference("aiEnabled", v)} />
          <div className="public-settings-select-row"><Globe2 className="h-4 w-4" /><span>{t.language}</span><select value={p.language} onChange={e => p.setPreference("language", e.target.value as Language)}><option value="fr">Français</option><option value="en">English</option><option value="es">Español</option></select></div>
        </> : <>
          <SettingRow checked={p.siteNotificationsEnabled} label={t.notify} description="Active ou désactive les alertes sans bloquer le site." icon={<Bell className="h-4 w-4" />} onChange={v => p.setPreference("siteNotificationsEnabled", v)} />
          {p.siteNotificationsEnabled && <div className="public-settings-suboptions">{([["live", t.live], ["replays", t.replays], ["packs", t.packs], ["rewards", t.rewards]] as const).map(([key, label]) => <SettingRow key={key} checked={p.notifications[key]} label={label} description="Recevoir cette catégorie de notification." icon={<Bell className="h-3.5 w-3.5" />} onChange={v => setNotification(key, v)} />)}</div>}
          <SettingRow checked={p.packSoundsEnabled} label={t.sounds} description="Jouer les sons de l’ouverture et de la révélation." icon={<Volume2 className="h-4 w-4" />} onChange={v => p.setPreference("packSoundsEnabled", v)} />
          <SettingRow checked={p.dataSaver} label={t.data} description="Réduire les médias lourds et les aperçus vidéo." icon={<Gauge className="h-4 w-4" />} onChange={v => p.setPreference("dataSaver", v)} />
          <SettingRow checked={p.autoplay} label={t.auto} description="Autoriser la lecture automatique sans forcer le son." icon={<Sparkles className="h-4 w-4" />} onChange={v => p.setPreference("autoplay", v)} />
          <div className="public-settings-select-row"><Image className="h-4 w-4" /><span>{t.cards}</span><select value={p.cardDisplayMode} onChange={e => p.setPreference("cardDisplayMode", e.target.value as "authentic" | "rank")}><option value="authentic">Authentiques</option><option value="rank">Avec le rang</option></select></div>
          <SettingRow checked={p.reducedMotion} label={t.motion} description="Limiter les transitions et mouvements décoratifs." icon={<Sparkles className="h-4 w-4" />} onChange={v => p.setPreference("reducedMotion", v)} />
          <button type="button" className="public-settings-reset" onClick={p.resetPreferences}><RotateCcw className="h-4 w-4" />{t.reset}</button>
        </>}
      </div>
    </section>}
    <button type="button" className="public-settings-trigger" onClick={() => setOpen(current => !current)} aria-expanded={open} aria-label={open ? t.close : t.title}>{open ? <X className="h-5 w-5" /> : <Settings className="h-5 w-5" />}</button>
  </div>;
}
