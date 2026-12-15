import { ArrowRight, Bot, Check, Globe2, Settings, X } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { useUserPreferences, type Language } from "@/contexts/UserPreferencesContext";

export default function PublicUserSettings({ inHeader = false }: { inHeader?: boolean }) {
  const [open, setOpen] = useState(false);
  const p = useUserPreferences();
  const labels = p.language === "en" ? { title: "Settings", intro: "Quick settings", ai: "AI assistant", aiDesc: "Show the Luxsword help button.", language: "Language", advanced: "Advanced settings", advancedDesc: "Open all site preferences.", close: "Close settings" } : p.language === "es" ? { title: "Ajustes", intro: "Ajustes rápidos", ai: "Asistente IA", aiDesc: "Mostrar el botón de ayuda Luxsword.", language: "Idioma", advanced: "Ajustes avanzados", advancedDesc: "Abrir todas las preferencias del sitio.", close: "Cerrar ajustes" } : { title: "Paramètres", intro: "Accès rapides", ai: "Assistant IA", aiDesc: "Afficher le bouton d’aide Luxsword.", language: "Langue", advanced: "Paramètres avancés", advancedDesc: "Ouvrir toutes les préférences du site.", close: "Fermer les paramètres" };
  return <div className={`public-settings ${inHeader ? "public-settings-in-header" : ""}`} aria-live="polite">
    {open && <section className="public-settings-panel" aria-label={labels.title}>
      <div className="public-settings-header"><div className="flex items-center gap-3"><span className="public-settings-avatar"><Settings className="h-4 w-4" /></span><div><p className="public-ai-eyebrow">PERSONNALISATION</p><h2>{labels.title}</h2></div></div><button type="button" className="public-settings-close" onClick={() => setOpen(false)} aria-label={labels.close}><X className="h-4 w-4" /></button></div>
      <div className="public-settings-body"><p className="public-settings-intro">{labels.intro}</p>
        <label className="public-settings-row"><span className="public-settings-row-icon"><Bot className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="public-settings-label">{labels.ai}</span><span className="public-settings-description">{labels.aiDesc}</span></span><input type="checkbox" checked={p.aiEnabled} onChange={e => p.setPreference("aiEnabled", e.target.checked)} className="sr-only" /><span className={`public-settings-switch ${p.aiEnabled ? "is-on" : ""}`} aria-hidden="true"><span>{p.aiEnabled && <Check className="h-3 w-3" />}</span></span></label>
        <div className="public-settings-choice-block"><div className="public-settings-choice-title"><Globe2 className="h-4 w-4" /><span>{labels.language}</span></div><div className="public-settings-choice-options" role="radiogroup" aria-label={labels.language}>{([['fr', 'Français'], ['en', 'English'], ['es', 'Español']] as const).map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={p.language === value} className={p.language === value ? "is-selected" : ""} onClick={() => p.setPreference("language", value as Language)}>{label}</button>)}</div></div>
        <Link href="/parametres-avances" onClick={() => setOpen(false)} className="public-settings-advanced-link"><span><span className="public-settings-label">{labels.advanced}</span><span className="public-settings-description">{labels.advancedDesc}</span></span><ArrowRight className="h-4 w-4" /></Link>
      </div>
    </section>}
    <button type="button" className="public-settings-trigger" onClick={() => setOpen(current => !current)} aria-expanded={open} aria-label={open ? labels.close : labels.title}>{open ? <X className="h-5 w-5" /> : <Settings className="h-5 w-5" />}</button>
  </div>;
}
