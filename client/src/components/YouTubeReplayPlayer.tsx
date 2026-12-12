import { useEffect, useRef, useState } from "react";
import { loadYouTubeIframeApi, type YouTubePlayerInstance } from "@/lib/youtubeApi";

type Props = {
  videoId: string;
  startAt: number | null;
  onPositionChange: (seconds: number, duration?: number) => void;
  onComplete: () => void;
  onReady?: () => void;
  onUnavailable?: () => void;
};

export default function YouTubeReplayPlayer({ videoId, startAt, onPositionChange, onComplete, onReady, onUnavailable }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const startAtRef = useRef(startAt);
  const callbacksRef = useRef({ onPositionChange, onComplete, onReady, onUnavailable });
  const [unavailable, setUnavailable] = useState(false);

  startAtRef.current = startAt;
  callbacksRef.current = { onPositionChange, onComplete, onReady, onUnavailable };

  useEffect(() => {
    let player: YouTubePlayerInstance | null = null;
    let intervalId: number | null = null;
    let disposed = false;
    let readyTimer: number | null = null;
    setUnavailable(false);
    const reportPosition = () => {
      if (player) callbacksRef.current.onPositionChange(player.getCurrentTime(), player.getDuration());
    };
    const clearTimer = () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      intervalId = null;
    };
    const startTimer = () => {
      if (intervalId !== null) return;
      intervalId = window.setInterval(reportPosition, 3000);
    };
    const clearReadyTimer = () => {
      if (readyTimer !== null) window.clearTimeout(readyTimer);
      readyTimer = null;
    };
    const showUnavailable = () => {
      if (disposed) return;
      clearReadyTimer();
      clearTimer();
      setUnavailable(true);
      callbacksRef.current.onUnavailable?.();
    };

    void loadYouTubeIframeApi().then(YT => {
      if (disposed || !mountRef.current) return;
      readyTimer = window.setTimeout(showUnavailable, 15_000);
      player = new YT.Player(mountRef.current, {
        width: "100%", height: "100%", videoId,
        host: "https://www.youtube-nocookie.com",
        playerVars: { playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: () => {
            if (disposed) return;
            clearReadyTimer();
            setUnavailable(false);
            playerRef.current = player;
            callbacksRef.current.onReady?.();
            startTimer();
            if (startAtRef.current && player) {
              player.seekTo(startAtRef.current, true);
              player.playVideo();
            }
          },
          onError: showUnavailable,
          onStateChange: (event: { data: number }) => {
            if (!player || disposed) return;
            if (event.data === YT.PlayerState.PLAYING) { startTimer(); return; }
            reportPosition();
            if (event.data === YT.PlayerState.ENDED) callbacksRef.current.onComplete();
          },
        },
      });
    }).catch(showUnavailable);

    return () => {
      disposed = true;
      clearReadyTimer();
      clearTimer();
      reportPosition();
      player?.destroy();
      playerRef.current = null;
    };
  }, [videoId]);

  useEffect(() => {
    if (!startAt || !playerRef.current) return;
    playerRef.current.seekTo(startAt, true);
    playerRef.current.playVideo();
  }, [startAt]);

  return <div className="relative aspect-video w-full overflow-hidden bg-black" aria-label="Lecteur vidéo YouTube">
    <div className="absolute inset-0"><div ref={mountRef} className="h-full w-full" /></div>
    {unavailable && <div role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-zinc-950 p-4 text-center">
      <p className="max-w-md text-sm text-zinc-200">Le lecteur intégré est bloqué ou indisponible. Tu peux regarder cette rediffusion directement sur YouTube.</p>
      <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-md bg-white px-4 py-3 text-sm font-bold text-black">Ouvrir sur YouTube</a>
    </div>}
  </div>;
}
