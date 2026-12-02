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
      <div className="absolute inset-0 md:left-1/2 md:top-1/2 md:h-[85vh] md:w-[min(560px,70vw)] md:-translate-x-1/2 md:-translate-y-1/2">
        <Image
          alt="Chuobasket cinematic student splash screen"
          className="object-cover md:object-contain"
          fill
          priority
          sizes="(max-width: 767px) 100vw, 560px"
          src="/chuo-market-splash-screen.jpg"
          unoptimized
        />
      </div>

      <div
        aria-label="Loading"
        className="absolute bottom-[5.3%] left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#061A4D] px-4 py-2"
      >
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot" />
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot [animation-delay:180ms]" />
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot [animation-delay:360ms]" />
      </div>
    </div>
  );
}
