type LoadingLogoProps = {
  label?: string;
  fullScreen?: boolean;
};

export default function LoadingLogo({ label = "Chargement…", fullScreen = false }: LoadingLogoProps) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${fullScreen ? "min-h-[calc(100vh-74px)]" : "py-14"}`} role="status" aria-live="polite">
      <img
        src="/manus-storage/lx-cosmic-logo-transparent_b48c5ddf.png"
        alt="Luxsword_ Streaming"
        className="h-20 w-20 animate-[pulse_1.4s_ease-in-out_infinite] object-contain drop-shadow-[0_0_28px_rgba(255,255,255,.42)] sm:h-24 sm:w-24"
      />
      <p className="mt-5 font-mono text-[10px] uppercase tracking-[.22em] text-zinc-400">{label}</p>
    </div>
  );
}
