import { useEffect, useRef } from "react";

type YouTubePlayerInstance = {
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  playVideo: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
};

type YouTubeNamespace = {
  Player: new (element: HTMLElement, options: Record<string, unknown>) => YouTubePlayerInstance;
  PlayerState: { ENDED: number; PLAYING: number };
};

type YouTubeWindow = Window & { YT?: YouTubeNamespace; onYouTubeIframeAPIReady?: () => void };

let youtubeApiPromise: Promise<YouTubeNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YouTubeNamespace> {
  const youtubeWindow = window as YouTubeWindow;
  if (youtubeWindow.YT?.Player) return Promise.resolve(youtubeWindow.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise(resolve => {
    const previousCallback = youtubeWindow.onYouTubeIframeAPIReady;
    youtubeWindow.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      if (youtubeWindow.YT) resolve(youtubeWindow.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return youtubeApiPromise;
}

export default function YouTubeReplayPlayer({ videoId, startAt, onPositionChange, onComplete, onReady }: { videoId: string; startAt: number | null; onPositionChange: (seconds: number, duration?: number) => void; onComplete: () => void; onReady?: () => void }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const startAtRef = useRef(startAt);
  const callbacksRef = useRef({ onPositionChange, onComplete });

  startAtRef.current = startAt;
  callbacksRef.current = { onPositionChange, onComplete };

  useEffect(() => {
    let player: YouTubePlayerInstance | null = null;
    let intervalId: number | null = null;
    let disposed = false;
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

    void loadYouTubeIframeApi().then(YT => {
      if (disposed || !mountRef.current) return;
      player = new YT.Player(mountRef.current, {
        width: "100%",
        height: "100%",
        videoId,
        host: "https://www.youtube-nocookie.com",
        playerVars: { playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: () => {
            playerRef.current = player;
            onReady?.();
            startTimer();
            if (startAtRef.current && player) {
              player.seekTo(startAtRef.current, true);
              player.playVideo();
            }
          },
          onStateChange: (event: { data: number }) => {
            if (!player) return;
            if (event.data === YT.PlayerState.PLAYING) {
              startTimer();
              return;
            }
            reportPosition();
            if (event.data === YT.PlayerState.ENDED) callbacksRef.current.onComplete();
          },
        },
      });
    });

    return () => {
      disposed = true;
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

  return <div className="aspect-video w-full bg-black" aria-label="Lecteur vidéo YouTube"><div ref={mountRef} className="h-full w-full" /></div>;
}
