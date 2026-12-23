import { useEffect, useRef, useState } from 'react';
import { BASE } from '../router';
import './film.css';

export interface FilmFile { src: string; poster: string; length: string; title: string }
const file = (name: string, length: string, title: string): FilmFile => ({ src: `${BASE}/video/${name}.mp4`, poster: `${BASE}/video/${name}.jpg`, length, title });
export const ASK_FILM = file('say-the-rule', '0:52', 'Say the rule. The form follows.');
/** The program on the reader's computer comes without this one: who sees the page there has already started it. */
export const CHATGPT_FILM = file('your-own-chatgpt', '1:53', 'Say the rule, then ask your own ChatGPT.');

/** A video that is only fetched when somebody presses play. Its captions are part of the picture. */
export function useFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const play = () => {
    const v = video.current!;
    setOn(true);
    v.focus({ preventScroll: true });
    v.play().catch(() => {}); // the controls are there, whatever happens
  };
  // on Home it grows while it plays, so bring it into view after that
  useEffect(() => {
    if (on) video.current!.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [on]);
  // at the end the picture with the play button comes back
  const end = () => { video.current!.load(); setOn(false); };
  return { video, on, play, end };
}

export function Film({ film, file }: { film: ReturnType<typeof useFilm>; file: FilmFile }) {
  const { video, on, play, end } = film;
  return (
    <figure className="film">
      <div className="film-screen">
        <video ref={video} src={file.src} poster={file.poster} width={1280} height={720} preload="none" playsInline controls={on} tabIndex={on ? 0 : -1} aria-label={`Video: ${file.title}`} onEnded={end} />
        {!on && (
          <button type="button" className="film-play" onClick={play} aria-label={`Play the video, ${file.length}`}>
            <span className="film-disc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg></span>
            <span className="film-time" aria-hidden="true">{file.length}</span>
          </button>
        )}
      </div>
      <figcaption>{file.title} Voice: elevenlabs.io</figcaption>
    </figure>
  );
}
