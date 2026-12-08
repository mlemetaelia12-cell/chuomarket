'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

const SPLASH_DURATION_MS = 1200;

// Keep the opening mark limited to the first app session, never tab navigation.
let hasShownSplashInAppSession = false;
let splashDismissedInAppSession = false;

export function AppSplashScreen() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!hasShownSplashInAppSession) {
      hasShownSplashInAppSession = true;
      setVisible(true);
    }

    // Schedule after Strict Mode's development cleanup as well.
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

      <div className="chuobasket-splash-mark">
        <Image
          alt="Chuobasket"
          className="h-full w-full object-contain"
          height={88}
          priority
          sizes="88px"
          src="/chuobasket-icon.svg"
          width={88}
        />
      </div>

      <div className="chuobasket-splash-brand" aria-label="from BRELLCO">
        <span>from</span>
        <strong>BRELLCO</strong>
      </div>
    </div>
  );
}
