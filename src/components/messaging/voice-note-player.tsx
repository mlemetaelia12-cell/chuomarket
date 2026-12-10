'use client';

import { useRef, useState } from 'react';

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
  const minutes = Math.floor((durationMs ?? 0) / 60000);
  const seconds = Math.floor(((durationMs ?? 0) % 60000) / 1000).toString().padStart(2, '0');

  function changeSpeed(value: string) {
    setSpeed(value);
    if (audioRef.current) audioRef.current.playbackRate = Number(value);
  }

  return (
    <div className="min-w-[220px] max-w-full">
      <audio
        aria-label={locale === 'sw' ? 'Sikiliza voice note' : 'Play voice note'}
        className="h-10 w-full"
        controls
        preload="none"
        ref={audioRef}
        src={src}
      />
      <div className="mt-1 flex items-center justify-between gap-3 text-[9px] text-slate-500">
        <span>{locale === 'sw' ? 'Voice note' : 'Voice note'} · {minutes}:{seconds}</span>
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
    </div>
  );
}
