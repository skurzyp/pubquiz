import { useEffect, useRef, useState } from "react";
import type { CategoryKind, Media } from "@/lib/types";
import { Icon } from "./Icon";
import type { Strings } from "./strings";
import styles from "./media.module.css";

type AudioMedia = Extract<Media, { provider: "itunes" }>;
type VideoMedia = Extract<Media, { provider: "youtube" }>;

/** The clip of an interactive question, or a note for the host when there is none. Never shows what it is. */
export function Clip({ media, kind, t }: { media: Media | null; kind: CategoryKind; t: Strings }) {
  if (!media) return <HostNote text={t.hostClip.none} kind={kind} />;
  return media.provider === "itunes" ? <AudioClip media={media} t={t} /> : <VideoClip media={media} t={t} />;
}

function HostNote({ text, detail, kind }: { text: string; detail?: string; kind: CategoryKind }) {
  return (
    <p className={styles.note}>
      <Icon name={kind === "film" ? "film" : "music"} />
      <span>
        {detail} {text}
      </span>
    </p>
  );
}

function Progress({ ratio }: { ratio: number }) {
  return (
    <span className={styles.track}>
      <span className={styles.bar} style={{ transform: `scaleX(${Math.min(1, Math.max(0, ratio))})` }} />
    </span>
  );
}

export function AudioClip({ media, t, compact }: { media: AudioMedia; t: Strings; compact?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [ratio, setRatio] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = audio.current;
    if (element?.error) setFailed(true);
    return () => element?.pause();
  }, []);

  if (failed) return compact ? null : <HostNote text={t.hostClip.itunes} detail={t.clipFailed} kind="music" />;

  const start = () => void audio.current?.play().catch(() => undefined);
  const toggle = () => (playing ? audio.current?.pause() : start());
  const replay = () => {
    audio.current!.currentTime = 0;
    start();
  };

  return (
    <div className={compact ? styles.compact : styles.audio} data-noadvance>
      <audio
        ref={audio}
        src={media.audioUrl}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setFailed(true)}
        onTimeUpdate={(e) => setRatio(e.currentTarget.currentTime / e.currentTarget.duration || 0)}
      />
      <button type="button" className={styles.play} onClick={toggle} aria-label={playing ? t.pause : t.play} data-clip data-playing={playing}>
        <Icon name={playing ? "pause" : "play"} />
      </button>
      {!compact && (
        <>
          <Progress ratio={ratio} />
          <button type="button" className={styles.replay} onClick={replay} aria-label={t.replay}>
            <Icon name="replay" />
          </button>
        </>
      )}
    </div>
  );
}

interface Player {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  unloadModule(name: string): void;
  destroy(): void;
}
interface YouTubeApi {
  Player: new (
    frame: HTMLIFrameElement,
    options: { host: string; events: { onReady(): void; onStateChange(e: { data: number }): void; onError(): void } },
  ) => Player;
}
declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const HOST = "https://www.youtube-nocookie.com";
let api: Promise<YouTubeApi> | null = null;

function loadApi(): Promise<YouTubeApi> {
  api ??= new Promise<YouTubeApi>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = null;
      script.remove();
      reject(new Error("YouTube API unavailable"));
    };
    document.head.append(script);
  });
  return api;
}

const PLAYING = 1;
const BUFFERING = 3;

function VideoClip({ media, t }: { media: VideoMedia; t: Strings }) {
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<Player>(null);
  const finished = useRef(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [showing, setShowing] = useState(false);
  const [ratio, setRatio] = useState(0);
  const [failed, setFailed] = useState(false);
  const { videoId, startSec, endSec } = media;

  useEffect(() => {
    let gone = false;
    const frame = document.createElement("iframe");
    const query = new URLSearchParams({
      enablejsapi: "1", start: String(startSec), end: String(endSec), controls: "0", disablekb: "1",
      fs: "0", rel: "0", iv_load_policy: "3", playsinline: "1", origin: window.location.origin,
    });
    frame.src = `${HOST}/embed/${videoId}?${query}`;
    frame.allow = "autoplay; encrypted-media";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    // The player writes the video's name into the title attribute, which would give the answer away.
    const scrub = new MutationObserver(() => frame.title && frame.removeAttribute("title"));
    scrub.observe(frame, { attributeFilter: ["title"] });
    holder.current!.append(frame);

    const timeout = setTimeout(() => setFailed(true), 12_000);
    loadApi().then(
      (YT) => {
        if (gone) return;
        player.current = new YT.Player(frame, {
          host: HOST,
          events: {
            onReady: () => {
              clearTimeout(timeout);
              setReady(true);
            },
            onStateChange: ({ data }) => {
              setPlaying(data === PLAYING || data === BUFFERING);
              if (data === PLAYING) player.current?.unloadModule("captions");
              else if (data !== BUFFERING) setShowing(false);
            },
            onError: () => setFailed(true),
          },
        });
      },
      () => !gone && setFailed(true),
    );

    return () => {
      gone = true;
      clearTimeout(timeout);
      scrub.disconnect();
      player.current?.destroy();
      player.current = null;
      frame.remove();
    };
  }, [videoId, startSec, endSec]);

  useEffect(() => {
    if (!playing) return;
    // The cover stays on a moment longer, over the spinner and the opening overlay.
    const reveal = setTimeout(() => setShowing(true), 600);
    const tick = setInterval(() => {
      const at = player.current?.getCurrentTime() ?? startSec;
      setRatio((at - startSec) / (endSec - startSec));
      if (at >= endSec - 0.3) {
        finished.current = true;
        setShowing(false);
        player.current?.pauseVideo();
      }
    }, 100);
    return () => {
      clearTimeout(reveal);
      clearInterval(tick);
    };
  }, [playing, startSec, endSec]);

  if (failed) return <HostNote text={t.hostClip.youtube} detail={t.clipFailed} kind="film" />;

  const replay = () => {
    finished.current = false;
    player.current?.seekTo(startSec, true);
    player.current?.playVideo();
  };
  const toggle = () => {
    if (playing) player.current?.pauseVideo();
    else if (finished.current || ratio <= 0) replay();
    else player.current?.playVideo();
  };

  return (
    <div className={styles.video} data-noadvance>
      <div className={styles.screenArea}>
        <div className={styles.screen}>
          <div className={styles.holder} ref={holder} />
          <button
            type="button"
            className={playing && showing ? styles.shield : styles.cover}
            onClick={toggle}
            disabled={!ready}
            aria-label={playing ? t.pause : t.play}
            data-clip
            data-playing={playing}
          >
            {!(playing && showing) && <Icon name={playing ? "film" : "play"} />}
          </button>
        </div>
      </div>
      <div className={styles.under}>
        <Progress ratio={ratio} />
        <button type="button" className={styles.replay} onClick={replay} disabled={!ready} aria-label={t.replay}>
          <Icon name="replay" />
        </button>
      </div>
    </div>
  );
}
