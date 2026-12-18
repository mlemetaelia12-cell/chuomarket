'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';

const waveformHeights = [28, 42, 34, 62, 48, 76, 54, 38, 68, 86, 52, 36, 72, 45, 60, 82, 40, 58, 74, 34, 64, 48, 78, 42, 56, 70, 32, 60];

function formatTime(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export function VoiceNotePlayer({
  src,
  durationMs,
  locale,
}: {
  src: string;
  durationMs: number | null;
  locale: string;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [speed, setSpeed] = useState('1');
  const speedRef = useRef('1');
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [actualDuration, setActualDuration] = useState(durationMs ? durationMs / 1000 : 0);
  const [error, setError] = useState(false);
  const duration = actualDuration || (durationMs ?? 0) / 1000;
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setActualDuration(durationMs ? durationMs / 1000 : 0);
    setError(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = Number(speedRef.current);
    }
  }, [src, durationMs]);

  async function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;
    setError(false);
    if (audio.paused) {
      try {
        if (audio.error) audio.load();
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
        setError(true);
      }
    } else {
      audio.pause();
      setPlaying(false);
    }
  }

  function changeSpeed(value: string) {
    speedRef.current = value;
    setSpeed(value);
    if (audioRef.current) audioRef.current.playbackRate = Number(value);
  }

  function seek(value: string) {
    const next = Number(value);
    if (!Number.isFinite(next) || !audioRef.current) return;
    audioRef.current.currentTime = next;
    setCurrentTime(next);
  }

  return (
    <div className="w-[min(280px,68vw)] max-w-full">
      <audio
        className="sr-only"
        preload="metadata"
        ref={audioRef}
        src={src}
        onLoadedMetadata={(event) => {
          if (Number.isFinite(event.currentTarget.duration)) setActualDuration(event.currentTarget.duration);
          setError(false);
        }}
        onDurationChange={(event) => {
          if (Number.isFinite(event.currentTarget.duration)) setActualDuration(event.currentTarget.duration);
        }}
        onCanPlay={() => setError(false)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onEnded={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
        onError={() => { setPlaying(false); setError(true); }}
      />
      <div className="flex items-center gap-2.5">
        <button
          aria-label={playing ? (locale === 'sw' ? 'Sitisha voice note' : 'Pause voice note') : (locale === 'sw' ? 'Cheza voice note' : 'Play voice note')}
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#102d5b] text-white transition hover:bg-[#183d73]"
          onClick={() => void togglePlayback()}
          type="button"
        >
          {playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="ml-0.5 size-4" fill="currentColor" />}
        </button>
        <div className="min-w-0 flex-1">
          <div aria-hidden="true" className="flex h-8 items-center gap-[2px]">
            {waveformHeights.map((height, index) => (
              <span
                className={'min-w-[2px] flex-1 rounded-full ' + (index / waveformHeights.length * 100 <= progress ? 'bg-[#d94b86]' : 'bg-slate-300')}
                key={index}
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
          <input
            aria-label={locale === 'sw' ? 'Nafasi ya voice note' : 'Voice note position'}
            className="mt-1 block h-1 w-full cursor-pointer accent-[#d94b86]"
            max={Math.max(1, duration)}
            min={0}
            onChange={(event) => seek(event.target.value)}
            step="0.1"
            type="range"
            value={Math.min(currentTime, Math.max(1, duration))}
          />
        </div>
        <Volume2 className="size-4 shrink-0 text-slate-400" />
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 pl-11 text-[9px] text-slate-500">
        <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
        <label className="flex items-center gap-1">
          <span className="sr-only">{locale === 'sw' ? 'Kasi ya sauti' : 'Playback speed'}</span>
          <select
            aria-label={locale === 'sw' ? 'Kasi ya sauti' : 'Playback speed'}
            className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-slate-600"
            onChange={(event) => changeSpeed(event.target.value)}
            value={speed}
          >
            <option value="1">1×</option>
            <option value="1.5">1.5×</option>
            <option value="2">2×</option>
          </select>
        </label>
      </div>
      {error && <p aria-live="polite" className="mt-1 text-[10px] text-rose-600">{locale === 'sw' ? 'Voice note haikuweza kupakiwa. Bonyeza play kujaribu tena.' : 'Voice note could not load. Press play to retry.'}</p>}
    </div>
  );
}
