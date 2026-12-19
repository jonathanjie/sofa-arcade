import type { RefObject } from "react";
import { STORY_DECKS } from "../../shared/puzzleData";
import { movements, type Movement, type MusicCue } from "../lib/soundtrack";

interface Props {
  controls: RefObject<HTMLDialogElement | null>;
  close: () => void;
  cue: MusicCue;
  preview: Movement | null;
  select?: (next: Movement | null) => void;
  musicMuted: boolean;
  toggleMusicMute: () => void;
  sfxMuted: boolean;
  toggleSfxMute: () => void;
  volume: number;
  setVolume: (value: number) => void;
}

// The sleeve shows details of the plates without their story captions.
const covers: Record<Movement, { image: string; note: string }> = {
  warroom: { image: STORY_DECKS.INTRO[0].image, note: "A flute calls over lute and bowed strings." },
  ledgers: { image: STORY_DECKS.TWIST_REVEAL[1].image, note: "Each finding adds a part to the tune." },
  twist: { image: STORY_DECKS.TWIST_REVEAL[0].image, note: "The lute echoes the turns of a brass dial." },
  escape: { image: STORY_DECKS.MAGI_SAVED[0].image, note: "The frame drum sets a marching pace." },
  crossing: { image: STORY_DECKS.ESCAPE_VICTORY[0].image, note: "A flute carries the tune across the wadi." },
  dawn: { image: STORY_DECKS.ESCAPE_VICTORY[1].image, note: "The opening tune returns in D major." }
};

export function SoundFolio({
  controls, close, cue, preview, select, musicMuted, toggleMusicMute, sfxMuted, toggleSfxMute, volume, setVolume
}: Props) {
  const available = !musicMuted && volume > 0;
  const selected = select ? preview : cue;
  const track = movements.find(item => item.cue === selected);
  const cover = track?.cue ?? "warroom";
  const volumePercent = Math.round(volume * 100);
  const hint = musicMuted ? "Turn on music to listen." : !volume ? "Raise the volume to listen."
    : track ? covers[track.cue].note : "Movements change on the downbeat.";

  return (
    <dialog ref={controls} aria-label="Chamber Acoustics"
      className={select ? "sound-folio sound-album" : "sound-folio"}
      onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {select && (
        <div className="sound-cover">
          <h2>Thread <i>of</i> Light</h2>
          <div className="aspect-video overflow-hidden">
            <img key={cover} src={covers[cover].image} alt="" data-plate={cover} className="h-full w-full object-cover" />
          </div>
          <p role="status">{hint}</p>
        </div>
      )}
      <div className="sound-page folio-sheet">
        <div className="flex items-center justify-between border-b-2 border-current">
          <h3 className="font-display text-base font-bold tracking-wider">{select ? "Movements" : "Thread of Light"}</h3>
          <button type="button" className="min-h-11 px-2 text-lg italic hover:underline" onClick={close}>Close</button>
        </div>
        {select ? (
          <ol aria-label="Thread of Light">
            {movements.map(({ cue: movement, title, scene }, index) => {
              const active = movement === preview;
              return (
                <li key={movement}>
                  <button type="button" className="sound-track" aria-label={`${active ? "Stop" : "Play"} ${title}`}
                    aria-current={active} disabled={!available} onClick={() => select(active ? null : movement)}>
                    <span className="font-mono text-sm">{String(index + 1).padStart(2, "0")}</span>
                    <span>{title}</span>
                    <em>{scene}</em>
                    <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" width="16" height="16">
                      <path d={active ? "M2 2h12v12H2z" : "M3 1l12 7-12 7z"} />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <div role="status" className="mt-5">
            <p className="text-3xl">{track?.title ?? "Paused"}</p>
            {track && <p className="text-lg text-[#813321] italic">{track.scene}</p>}
          </div>
        )}
      </div>
      <div className="sound-mix">
        <button type="button" aria-label="Music score" aria-pressed={!musicMuted} onClick={toggleMusicMute}>Music</button>
        <button type="button" aria-label="Desk effects" aria-pressed={!sfxMuted} onClick={toggleSfxMute}>Desk effects</button>
        <label>
          Volume
          <input aria-label="Audio volume" type="range" min={0} max={100} value={volumePercent}
            onChange={event => setVolume(event.target.valueAsNumber / 100)} />
          <span className="w-[4ch] text-right font-mono text-sm">{volumePercent}%</span>
        </label>
      </div>
    </dialog>
  );
}
