'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

const SPLASH_DURATION_MS = 1500;

// Show the opening brand moment once per app session, never on tab navigation.
let hasShownSplashInAppSession = false;
let splashDismissedInAppSession = false;

export function AppSplashScreen() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!hasShownSplashInAppSession) {
      hasShownSplashInAppSession = true;
      setVisible(true);
    }

    if (splashDismissedInAppSession) return;

    const timeout = window.setTimeout(() => {
      splashDismissedInAppSession = true;
      setVisible(false);
    }, SPLASH_DURATION_MS);

    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div aria-label="Opening Chuobasket" aria-live="polite" className="chuobasket-splash" role="status">
      <div aria-hidden="true" className="chuobasket-splash-glow" />

      <div className="chuobasket-splash-content">
        <div className="chuobasket-splash-mark">
          <Image
            alt="Chuobasket™ — Nunua, Uza, Unganika"
            className="h-full w-full object-contain"
            height={512}
            priority
            sizes="(max-width: 640px) 176px, 208px"
            src="/icons/icon-512.png"
            width={512}
          />
        </div>

        <div aria-hidden="true" className="chuobasket-splash-loader">
          <span />
          <span />
          <span />
        </div>
      </div>

      <div className="chuobasket-splash-brand" aria-label="from BRELLCO">
        <span>from</span>
        <strong>BRELLCO</strong>
      </div>
    </div>
  );
}
