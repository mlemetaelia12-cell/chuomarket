'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

// Short brand beat only — visitors must reach the feed without friction.
const SPLASH_DURATION_MS = 700;

// Keep the opening moment to one time per client app session.
let hasShownSplashInAppSession = false;

export function AppSplashScreen() {
  // Render immediately in the server HTML to avoid flashing the old page first.
  const [visible, setVisible] = useState(true);
  const effectStarted = useRef(false);

  useEffect(() => {
    // A genuine later remount should not replay the splash. React Strict Mode
    // replays the effect on the same instance, so the ref distinguishes it.
    if (hasShownSplashInAppSession && !effectStarted.current) {
      setVisible(false);
      return;
    }

    effectStarted.current = true;
    hasShownSplashInAppSession = true;

    const timeout = window.setTimeout(() => setVisible(false), SPLASH_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div aria-label="Opening Chuobasket" aria-live="polite" className="chuobasket-splash" role="status">
      <div aria-hidden="true" className="chuobasket-splash-grid" />
      <div aria-hidden="true" className="chuobasket-splash-glow" />

      <div className="chuobasket-splash-content">
        <div className="chuobasket-splash-mark">
          <Image
            alt="Chuobasket"
            className="h-full w-full object-contain"
            height={512}
            priority
            sizes="(max-width: 640px) 168px, 200px"
            src="/icons/icon-512.png"
            width={512}
          />
        </div>

        <div className="chuobasket-splash-wordmark">
          Chuobasket<span>™</span>
        </div>
        <p className="chuobasket-splash-tagline">
          <span>BUY</span>
          <i aria-hidden="true" />
          <span>SELL</span>
          <i aria-hidden="true" />
          <span>CONNECT</span>
        </p>

        <div aria-label="Loading" className="chuobasket-splash-loader">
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
