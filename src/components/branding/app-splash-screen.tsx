'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

const SPLASH_DURATION_MS = 3200;

export function AppSplashScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timeout = window.setTimeout(() => setVisible(false), SPLASH_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-label="Loading Chuobasket"
      aria-live="polite"
      className="fixed inset-0 z-[9999] overflow-hidden bg-[#061A4D]"
      role="status"
    >
      <Image
        alt="Chuobasket — cinematic student life in Tanzania"
        className="object-cover"
        fill
        priority
        sizes="100vw"
        src="/chuo-market-splash-screen.jpg"
        unoptimized
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061A4D]/95 via-[#061A4D]/35 to-transparent px-6 pb-[7%] pt-24 text-center">
        <p className="text-3xl font-black tracking-tight text-white drop-shadow-lg">Chuobasket</p>
        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.28em] text-white/75">Your campus. Your marketplace.</p>
      </div>
      <div aria-label="Loading" className="absolute bottom-[3%] left-1/2 flex -translate-x-1/2 items-center gap-3">
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot" />
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot [animation-delay:180ms]" />
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot [animation-delay:360ms]" />
      </div>
    </div>
  );
}
