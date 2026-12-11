'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocale } from 'next-intl';
import { Clock3, Monitor, Moon, Sun } from 'lucide-react';

import { useAppearance, type AppearanceMode } from '@/components/appearance/appearance-provider';

type MenuPosition = { top: number; left: number };

export function AppearanceControl({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const { preferences, setMode, setSchedule } = useAppearance();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [position, setPosition] = useState<MenuPosition>({ top: 12, left: 12 });
  const triggerRef = useRef<HTMLButtonElement>(null);

  const choices: Array<{ mode: AppearanceMode; label: string; Icon: typeof Sun }> = [
    { mode: 'light', label: sw ? 'Mwanga' : 'Light', Icon: Sun },
    { mode: 'dark', label: sw ? 'Giza' : 'Dark', Icon: Moon },
    { mode: 'system', label: sw ? 'Mfumo' : 'System', Icon: Monitor },
    { mode: 'auto', label: 'Auto', Icon: Clock3 },
  ];

  const updateMenuPosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(224, Math.max(180, window.innerWidth - 24));
    const estimatedHeight = preferences.mode === 'auto' ? 190 : 76;
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    const top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - estimatedHeight - 12));
    setPosition({ top, left });
  }, [preferences.mode]);

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    updateMenuPosition();
    setOpen(true);
  }

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const reposition = () => updateMenuPosition();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [open, updateMenuPosition]);

  const menu = open && mounted ? createPortal(
    <>
      <button
        aria-label={sw ? 'Funga mipangilio ya mwonekano' : 'Close appearance settings'}
        className="fixed inset-0 z-[9998] cursor-default"
        onClick={() => setOpen(false)}
        type="button"
      />
      <section
        aria-label={sw ? 'Mipangilio ya mwonekano' : 'Appearance settings'}
        aria-modal="false"
        className="fixed z-[9999] w-[min(224px,calc(100vw-24px))] rounded-xl border border-divider bg-white p-2 text-ink shadow-2xl"
        role="dialog"
        style={{ top: position.top, left: position.left }}
      >
        <div className="grid grid-cols-2 gap-1">
          {choices.map(({ mode, label, Icon }) => (
            <button
              aria-pressed={preferences.mode === mode}
              className={'flex min-h-9 min-w-0 items-center gap-1.5 rounded-lg border px-2 text-left text-[10px] font-bold transition ' + (preferences.mode === mode ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-divider bg-canvas text-ink-muted hover:bg-slate-100')}
              key={mode}
              onClick={() => {
                setMode(mode);
                if (mode !== 'auto') setOpen(false);
              }}
              type="button"
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {preferences.mode === 'auto' && (
          <div className="mt-2 rounded-lg border border-divider bg-canvas p-2">
            <p className="text-[10px] font-extrabold text-ink">{sw ? 'Ratiba ya giza' : 'Dark theme schedule'}</p>
            <label className="mt-2 flex items-center justify-between gap-2 text-[9px] font-semibold text-ink-muted">
              <span>{sw ? 'Washa giza' : 'Dark on'}</span>
              <input aria-label={sw ? 'Muda wa kuwasha giza' : 'Dark theme start time'} className="w-[92px] rounded-md border border-divider bg-white px-1.5 py-1 text-[10px] text-slate-800" onChange={(event) => setSchedule('darkStart', event.target.value)} type="time" value={preferences.darkStart} />
            </label>
            <label className="mt-1.5 flex items-center justify-between gap-2 text-[9px] font-semibold text-ink-muted">
              <span>{sw ? 'Rudisha mwanga' : 'Light on'}</span>
              <input aria-label={sw ? 'Muda wa kurudisha mwanga' : 'Light theme start time'} className="w-[92px] rounded-md border border-divider bg-white px-1.5 py-1 text-[10px] text-slate-800" onChange={(event) => setSchedule('lightStart', event.target.value)} type="time" value={preferences.lightStart} />
            </label>
            <p className="mt-1.5 text-[9px] leading-3 text-ink-muted">{sw ? 'Hufuata saa za kifaa chako.' : 'Follows your device time.'}</p>
          </div>
        )}
      </section>
    </>,
    document.body,
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={sw ? 'Badili mwonekano wa ChuoBasket' : 'Change ChuoBasket appearance'}
        className={compact
          ? 'flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50'
          : 'flex size-10 items-center justify-center rounded-xl border border-divider bg-white text-ink-muted shadow-sm transition hover:bg-canvas hover:text-ink'}
        onClick={toggleMenu}
        title={sw ? 'Mwonekano' : 'Appearance'}
        type="button"
      >
        {preferences.mode === 'dark' ? <Moon className="size-4" /> : preferences.mode === 'system' ? <Monitor className="size-4" /> : preferences.mode === 'auto' ? <Clock3 className="size-4" /> : <Sun className="size-4" />}
      </button>
      {menu}
    </>
  );
}
