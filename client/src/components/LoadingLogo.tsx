type LoadingLogoProps = {
  label?: string;
  fullScreen?: boolean;
};

export default function LoadingLogo({ label = "Chargement…", fullScreen = false }: LoadingLogoProps) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${fullScreen ? "min-h-[calc(100vh-74px)]" : "py-14"}`} role="status" aria-live="polite">
      <img
        src="/manus-storage/lx-official-transparent_61ce594e_4f995add.webp"
        alt="Luxsword Streaming"
        className="loading-logo-motion h-20 w-20 object-contain sm:h-24 sm:w-24"
      />
      <p className="mt-5 font-mono text-[10px] uppercase tracking-[.22em] text-zinc-400">{label}</p>
    </div>
  );
}
