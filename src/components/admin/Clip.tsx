"use client";

import { useState, type KeyboardEvent } from "react";
import type { Media } from "@/lib/types";
import { api } from "./api";
import { Field } from "./Field";
import { useStrings } from "./Language";
import { useAction } from "./useAction";
import styles from "./clip.module.css";
import ui from "./ui.module.css";

export function ClipPlayer({ media }: { media: Media }) {
  return media.provider === "itunes" ? (
    <figure className={styles.clip}>
      <figcaption>{media.artist}, “{media.trackTitle}”</figcaption>
      <audio controls preload="none" src={media.audioUrl} />
    </figure>
  ) : (
    <YouTube key={`${media.videoId}-${media.startSec}-${media.endSec}`} media={media} />
  );
}

// Loaded on request only: video titles and stills would give answers away to anyone glancing at the screen.
function YouTube({ media }: { media: Extract<Media, { provider: "youtube" }> }) {
  const t = useStrings().clip;
  const [shown, setShown] = useState(false);
  return (
    <figure className={styles.clip}>
      <figcaption>{t.from(media.startSec, media.endSec, media.title)}</figcaption>
      {shown ? (
        <iframe
          className={styles.video}
          src={`https://www.youtube-nocookie.com/embed/${media.videoId}?start=${media.startSec}&end=${media.endSec}&rel=0`}
          title={media.title}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button type="button" className={ui.button} onClick={() => setShown(true)}>{t.load}</button>
      )}
    </figure>
  );
}

/** Picks a clip. Nothing is kept until the question itself is saved. */
export function ClipEditor({ media, answer, language, onChange }: {
  media: Media | null;
  answer: string;
  language: string;
  onChange: (media: Media | null) => void;
}) {
  const strings = useStrings();
  const t = strings.clip;
  const [guessArtist, ...rest] = answer.split(/\s[–—-]\s/);
  const [source, setSource] = useState<"itunes" | "youtube">(media?.provider ?? "itunes");
  const [artist, setArtist] = useState(media?.provider === "itunes" ? media.artist : rest.length ? guessArtist : "");
  const [title, setTitle] = useState(media?.provider === "itunes" ? media.trackTitle : rest.join(" - "));
  const [url, setUrl] = useState(media?.provider === "youtube" ? `https://www.youtube.com/watch?v=${media.videoId}` : "");
  const [start, setStart] = useState(media?.provider === "youtube" ? String(media.startSec) : "0");
  const [end, setEnd] = useState(media?.provider === "youtube" ? String(media.endSec) : "30");
  const [problem, setProblem] = useState<keyof typeof t.problems | null>(null);
  const action = useAction();

  function find() {
    const [startSec, endSec] = [Number(start), Number(end)];
    let wrong: typeof problem = null;
    if (source === "itunes" && !(artist.trim() && title.trim())) wrong = "song";
    if (source === "youtube") {
      if (!url.trim()) wrong = "url";
      else if (!(Number.isInteger(startSec) && Number.isInteger(endSec) && startSec >= 0 && endSec > startSec))
        wrong = "seconds";
    }
    setProblem(wrong);
    if (wrong) return;
    void action.run(async () => {
      const body = source === "itunes" ? { provider: source, artist: artist.trim(), title: title.trim(), language } : { provider: source, url: url.trim(), startSec, endSec };
      onChange((await api<{ media: Media }>("/api/media", "POST", body)).media);
    });
  }

  const error = problem ? t.problems[problem] : action.error && strings.message(action.error);

  const enter = (event: KeyboardEvent) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    find();
  };

  return (
    <fieldset className={styles.editor}>
      <legend className={ui.label}>{t.legend}</legend>
      {media ? (
        <>
          <ClipPlayer media={media} />
          <div><button type="button" className={ui.quiet} onClick={() => onChange(null)}>{t.remove}</button></div>
        </>
      ) : (
        <p className={ui.muted}>{t.none}</p>
      )}
      <div className={ui.row}>
        <button type="button" className={ui.button} aria-pressed={source === "itunes"} onClick={() => setSource("itunes")}>{t.song}</button>
        <button type="button" className={ui.button} aria-pressed={source === "youtube"} onClick={() => setSource("youtube")}>{t.youtube}</button>
      </div>
      {source === "itunes" ? (
        <div className={styles.fields}>
          <Field label={t.artist} value={artist} onValue={setArtist} onKeyDown={enter} />
          <Field label={t.track} value={title} onValue={setTitle} onKeyDown={enter} />
        </div>
      ) : (
        <div className={styles.fields}>
          <div className={styles.wide}><Field label={t.youtube} type="url" value={url} onValue={setUrl} onKeyDown={enter} /></div>
          <Field label={t.start} type="number" min={0} value={start} onValue={setStart} onKeyDown={enter} />
          <Field label={t.end} type="number" min={1} value={end} onValue={setEnd} onKeyDown={enter} />
        </div>
      )}
      {error && <p className={ui.fieldError} role="alert">{error}</p>}
      <div>
        <button type="button" className={ui.button} disabled={action.pending} onClick={find}>
          {action.pending ? t.looking : source === "itunes" ? t.findSong : t.useVideo}
        </button>
      </div>
      <p className={ui.hint}>{t.keepHint}</p>
    </fieldset>
  );
}
