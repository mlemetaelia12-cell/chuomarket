'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
const SPLASH_KEY = 'chuobasket-splash-shown';
const SPLASH_DURATION_MS = 3200;
export function AppSplashScreen() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    try { if (window.sessionStorage.getItem(SPLASH_KEY) === 'true') { setVisible(false); return; } } catch {}
    const timeout = window.setTimeout(() => {
      try { window.sessionStorage.setItem(SPLASH_KEY, 'true'); } catch {}
      setVisible(false);
    }, SPLASH_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, []);
  if (!visible) return null;
  return (
    <div aria-label="Loading Chuobasket" aria-live="polite" className="fixed inset-0 z-[9999] overflow-hidden bg-[#061A4D]" role="status">
      <Image alt="Chuobasket — student life in Tanzania" className="object-cover" fill priority sizes="100vw" src="/chuobasket-splash.svg" unoptimized />
      <div aria-label="Loading" className="absolute bottom-[10%] left-1/2 flex -translate-x-1/2 items-center gap-3">
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot" />
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot [animation-delay:180ms]" />
        <span className="size-3 rounded-full bg-white animate-chuobasket-dot [animation-delay:360ms]" />
      </div>
    </div>
  );
}
