import { useEffect, useRef, useState, type ReactNode } from 'react';
import { localKey } from '../local/chatgpt';
import { BASE } from '../router';
import './film.css';

export interface FilmFile { src: string; poster: string; length: string; title: string }
const file = (name: string, length: string, title: string): FilmFile => ({ src: `${BASE}/video/${name}.mp4`, poster: `${BASE}/video/${name}.jpg`, length, title });
export const ASK_FILM = file('say-the-rule', '0:52', 'Say the rule. The form follows.');
/** The program on the reader's computer comes without this one: who sees the page there has already started it. */
export const CHATGPT_FILM = file('your-own-chatgpt', '1:53', 'Say the rule, then ask your own ChatGPT.');
/** The first one on Home: what the guide has. */
export const TOUR_FILM = file('whole-guide', '0:55', 'Everything for your Form.js forms.');
// one short film for one page; these are not in that program either
export const LOGIC_FILM = file('why-locked', '0:49', 'Why is this field locked?');
export const FEEL_FILM = file('first-feel-rule', '0:47', 'Your first FEEL rule.');
export const COMPONENTS_FILM = file('your-own-components', '1:00', 'Not another text box.');
export const CHECK_FILM = file('find-mistakes', '0:47', 'Find what is wrong with your form.');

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

/** `bare`: far away in the carousel, so its picture is not fetched yet. */
export function Film({ film, file, bare }: { film: ReturnType<typeof useFilm>; file: FilmFile; bare?: boolean }) {
  const { video, on, play, end } = film;
  return (
    <figure className="film">
      <div className="film-screen">
        <video ref={video} src={file.src} poster={bare ? undefined : file.poster} width={1280} height={720} preload="none" playsInline controls={on} tabIndex={on ? 0 : -1} aria-label={`Video: ${file.title}`} onEnded={end} />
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

/** The start of a page with its short film beside it. While the film plays it takes the whole width. */
export function WithFilm({ file, children }: { file: FilmFile; children: ReactNode }) {
  const film = useFilm();
  if (localKey()) return <>{children}</>;
  return (
    <div className={film.on ? 'with-film playing' : 'with-film'} data-testid="page-film" data-length={file.length}>
      <div>{children}</div>
      <Film film={film} file={file} />
    </div>
  );
}
