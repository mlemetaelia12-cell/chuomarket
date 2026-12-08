'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

const SPLASH_DURATION_MS = 2600;
// Module-level flags survive client-side route changes without browser storage.
let hasShownSplashInAppSession = false;
let splashDismissedInAppSession = false;

export function AppSplashScreen() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!hasShownSplashInAppSession) {
      hasShownSplashInAppSession = true;
      setVisible(true);
    }

    // Re-schedule after React Strict Mode's effect cleanup; never reopen
    // the overlay on a soft navigation within this app session.
    if (splashDismissedInAppSession) return;

    const timeout = window.setTimeout(() => {
      splashDismissedInAppSession = true;
      setVisible(false);
    }, SPLASH_DURATION_MS);

    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-label="Loading Chuobasket"
      aria-live="polite"
      className="fixed inset-0 z-[9999] overflow-hidden bg-[#11152E]"
      role="status"
    >
      <div className="absolute inset-0 flex items-center justify-center px-2 py-10 sm:px-4">
        <Image
          alt="Chuobasket cinematic student splash screen"
          className="object-contain"
          fill
          priority
          sizes="100vw"
          src="/chuo-market-splash-screen.jpg"
          unoptimized
        />
      </div>

      <div
        aria-label="Loading"
        className="absolute bottom-[5.3%] left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#11152E]/90 px-4 py-2"
      >
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot" />
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot [animation-delay:180ms]" />
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot [animation-delay:360ms]" />
      </div>
    </div>
  );
}
