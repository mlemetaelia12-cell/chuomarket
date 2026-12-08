'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

const SPLASH_DURATION_MS = 2400;

export function AppSplashScreen() {
  // Render the splash with the initial HTML so the page never flashes first.
  const [visible, setVisible] = useState(true);

  useEffect(() => {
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
            height={112}
            priority
            sizes="112px"
            src="/chuobasket-icon.svg"
            width={112}
          />
        </div>

        <h1 className="chuobasket-splash-wordmark">
          Chuobasket<span>™</span>
        </h1>
        <p className="chuobasket-splash-tagline">
          <span>BUY</span>
          <i aria-hidden="true" />
          <span>SELL</span>
          <i aria-hidden="true" />
          <span>CONNECT</span>
        </p>

        <div aria-label="Loading" className="chuobasket-splash-progress">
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
