'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import { Clock3, Monitor, Moon, Sun } from 'lucide-react';

import { useAppearance, type AppearanceMode } from '@/components/appearance/appearance-provider';

export function AppearanceControl({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const sw = locale === 'sw';
  const { preferences, setMode, setSchedule } = useAppearance();
  const [open, setOpen] = useState(false);

  const choices: Array<{ mode: AppearanceMode; label: string; Icon: typeof Sun }> = [
    { mode: 'light', label: sw ? 'Mwanga' : 'Light', Icon: Sun },
    { mode: 'dark', label: sw ? 'Giza' : 'Dark', Icon: Moon },
    { mode: 'system', label: sw ? 'Mfumo wa kifaa' : 'System', Icon: Monitor },
    { mode: 'auto', label: sw ? 'Ratiba ya muda' : 'Auto schedule', Icon: Clock3 },
  ];

  const selectedChoice = choices.find(({ mode }) => mode === preferences.mode) ?? choices[0];
  const SelectedIcon = selectedChoice.Icon;

  return (
    <div className="relative">
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={sw ? 'Badili mwonekano wa ChuoBasket' : 'Change ChuoBasket appearance'}
        className={compact
          ? 'flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50'
          : 'flex size-10 items-center justify-center rounded-xl border border-divider bg-white text-ink-muted shadow-sm transition hover:bg-canvas hover:text-ink'}
        onClick={() => setOpen((value) => !value)}
        title={sw ? 'Mwonekano' : 'Appearance'}
        type="button"
      >
        {preferences.mode === 'dark' ? <Moon className="size-4" /> : preferences.mode === 'system' ? <Monitor className="size-4" /> : preferences.mode === 'auto' ? <Clock3 className="size-4" /> : <Sun className="size-4" />}
      </button>

      {open && (
        <>
          <button aria-label={sw ? 'Funga mipangilio ya mwonekano' : 'Close appearance settings'} className="fixed inset-0 z-[70] cursor-default" onClick={() => setOpen(false)} type="button" />
          <section aria-label={sw ? 'Mipangilio ya mwonekano' : 'Appearance settings'} aria-modal="false" className="absolute right-0 top-full z-[71] mt-2 w-[min(310px,calc(100vw-24px))] rounded-2xl border border-divider bg-white p-3 text-ink shadow-2xl" role="dialog">
            <div className="px-1 pb-2">
              <p className="text-xs font-black text-ink">{sw ? 'Mwonekano wa app' : 'App appearance'}</p>
              <p className="mt-1 text-[10px] leading-4 text-ink-muted">{sw ? 'Chagua mwonekano unaotumika kwenye kifaa hiki.' : 'Choose how ChuoBasket looks on this device.'}</p>
            </div>

            <div className="md:hidden">
              <label className="sr-only" htmlFor="appearance-theme-select">{sw ? 'Chagua theme' : 'Choose theme'}</label>
              <div className="flex min-h-11 items-center gap-2 rounded-xl border border-brand-500 bg-brand-50 px-3 text-brand-900">
                <SelectedIcon className="size-4 shrink-0" />
                <select
                  className="min-w-0 flex-1 appearance-none bg-transparent py-2 text-xs font-bold text-brand-900 outline-none"
                  id="appearance-theme-select"
                  onChange={(event) => setMode(event.target.value as AppearanceMode)}
                  value={preferences.mode}
                >
                  {choices.map(({ mode, label }) => (
                    <option key={mode} value={mode}>{label}</option>
                  ))}
                </select>
                <span aria-hidden="true" className="text-xs">▾</span>
              </div>
            </div>

            <div className="hidden grid-cols-2 gap-1.5 md:grid">
              {choices.map(({ mode, label, Icon }) => (
                <button aria-pressed={preferences.mode === mode} className={'flex min-h-10 items-center gap-2 rounded-xl border px-2.5 text-left text-[11px] font-bold transition ' + (preferences.mode === mode ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-divider bg-canvas text-ink-muted hover:bg-slate-100')} key={mode} onClick={() => setMode(mode)} type="button">
                  <Icon className="size-4 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            {preferences.mode === 'auto' && (
              <div className="mt-3 rounded-xl border border-divider bg-canvas p-3">
                <p className="text-[10px] font-extrabold text-ink">{sw ? 'Ratiba ya giza' : 'Dark theme schedule'}</p>
                <label className="mt-2 flex items-center justify-between gap-2 text-[10px] font-semibold text-ink-muted">
                  <span>{sw ? 'Washa giza saa' : 'Turn dark on'}</span>
                  <input aria-label={sw ? 'Muda wa kuwasha giza' : 'Dark theme start time'} className="rounded-lg border border-divider bg-white px-2 py-1.5 text-xs text-slate-800" onChange={(event) => setSchedule('darkStart', event.target.value)} type="time" value={preferences.darkStart} />
                </label>
                <label className="mt-2 flex items-center justify-between gap-2 text-[10px] font-semibold text-ink-muted">
                  <span>{sw ? 'Rudisha mwanga saa' : 'Return to light'}</span>
                  <input aria-label={sw ? 'Muda wa kurudisha mwanga' : 'Light theme start time'} className="rounded-lg border border-divider bg-white px-2 py-1.5 text-xs text-slate-800" onChange={(event) => setSchedule('lightStart', event.target.value)} type="time" value={preferences.lightStart} />
                </label>
                <p className="mt-2 text-[9px] leading-4 text-ink-muted">{sw ? 'Ratiba hutumia saa za kifaa chako na hubadilika yenyewe.' : 'The schedule follows your device time and switches automatically.'}</p>
              </div>
            )}
            <button className="mt-2 min-h-9 w-full rounded-xl px-3 text-[10px] font-bold text-ink-muted transition hover:bg-canvas" onClick={() => setOpen(false)} type="button">{sw ? 'Imeisha' : 'Done'}</button>
          </section>
        </>
      )}
    </div>
  );
}
