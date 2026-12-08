'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, GraduationCap, Search } from 'lucide-react';
import { universities } from '@/data/universities';

type Props = {
  value: string;
  onChange: (value: string) => void;
  isSwahili?: boolean;
  id?: string;
};

type PickerPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

export function UniversityPicker({
  value,
  onChange,
  isSwahili = false,
  id = 'university-picker',
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<PickerPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = universities.find((item) => item.id === value);
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return universities.filter((item) =>
      !term ||
      [item.name, item.acronym, item.region, item.campus].some((part) =>
        part.toLocaleLowerCase().includes(term),
      ),
    );
  }, [query]);
  const regions = useMemo(
    () => Array.from(new Set(filtered.map((item) => item.region))),
    [filtered],
  );

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const visualViewport = window.visualViewport;
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportTop = visualViewport?.offsetTop ?? 0;
      const viewportHeight = visualViewport?.height ?? window.innerHeight;
      const viewportBottom = viewportTop + viewportHeight;
      const spaceBelow = Math.max(0, viewportBottom - rect.bottom - 12);
      const spaceAbove = Math.max(0, rect.top - viewportTop - 12);
      const placement = spaceBelow >= 260 || spaceBelow >= spaceAbove ? 'below' : 'above';
      const availableSpace = placement === 'below' ? spaceBelow : spaceAbove;
      const maxHeight = Math.max(160, Math.min(420, availableSpace));
      const width = Math.min(
        Math.max(rect.width, Math.min(360, viewportWidth - 24)),
        viewportWidth - 24,
      );
      const left = Math.max(12, Math.min(rect.left, viewportWidth - width - 12));
      const top =
        placement === 'below'
          ? rect.bottom + 8
          : Math.max(viewportTop + 8, rect.top - maxHeight - 8);

      setPosition({ top, left, width, maxHeight });
    };

    updatePosition();

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
        setQuery('');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setQuery('');
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.visualViewport?.addEventListener('resize', updatePosition);
    window.visualViewport?.addEventListener('scroll', updatePosition);
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.visualViewport?.removeEventListener('resize', updatePosition);
      window.visualViewport?.removeEventListener('scroll', updatePosition);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !window.matchMedia('(min-width: 640px)').matches) return;
    searchRef.current?.focus();
  }, [open, position]);

  function togglePicker() {
    if (open) {
      setOpen(false);
      setQuery('');
      return;
    }

    setPosition(null);
    setOpen(true);
  }

  function selectUniversity(universityId: string) {
    onChange(universityId);
    setOpen(false);
    setQuery('');
    triggerRef.current?.focus();
  }

  const menu =
    open && position && typeof document !== 'undefined'
      ? createPortal(
          <div
            aria-label={isSwahili ? 'Chagua chuo chako' : 'Choose your university'}
            className="fixed z-[10000] flex flex-col overflow-hidden rounded-[20px] border border-slate-200 bg-white text-slate-900 shadow-[0_24px_70px_rgba(15,23,42,0.24)] ring-1 ring-slate-950/5"
            id={`${id}-menu`}
            ref={menuRef}
            role="dialog"
            style={{
              top: position.top,
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
            }}
          >
            <div className="shrink-0 border-b border-slate-100 bg-white p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  aria-label={isSwahili ? 'Tafuta chuo au mkoa' : 'Search universities or regions'}
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-500/10"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={isSwahili ? 'Tafuta chuo au mkoa…' : 'Search university or region…'}
                  ref={searchRef}
                  value={query}
                />
              </div>
              <p className="mt-2 px-1 text-[10px] font-extrabold uppercase tracking-[0.15em] text-slate-400">
                {isSwahili ? 'CHAGUA CHUO' : 'SELECT UNIVERSITY'}
                <span className="ml-2 font-semibold tracking-normal text-slate-400">
                  {filtered.length} / {universities.length}
                </span>
              </p>
            </div>

            <div
              aria-label={isSwahili ? 'Vyuo vinavyopatikana' : 'Available universities'}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
              role="listbox"
            >
              {regions.length ? (
                regions.map((region) => (
                  <div className="mb-2 last:mb-0" key={region}>
                    <p className="px-2 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {region}
                    </p>
                    {filtered
                      .filter((item) => item.region === region)
                      .map((item) => {
                        const active = item.id === value;

                        return (
                          <button
                            aria-selected={active}
                            className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 ${
                              active ? 'bg-violet-50' : 'bg-white'
                            }`}
                            key={item.id}
                            onClick={() => selectUniversity(item.id)}
                            role="option"
                            type="button"
                          >
                            <span
                              className={`flex size-9 shrink-0 items-center justify-center rounded-xl text-[10px] font-black ${
                                active
                                  ? 'bg-violet-700 text-white'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {item.acronym.slice(0, 4)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-bold leading-5 text-slate-900">
                                {item.name}
                              </span>
                              <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">
                                {item.campus}
                              </span>
                            </span>
                            {active && <Check className="size-4 shrink-0 text-emerald-600" />}
                          </button>
                        );
                      })}
                  </div>
                ))
              ) : (
                <p className="px-3 py-8 text-center text-xs font-medium text-slate-500">
                  {isSwahili ? 'Hakuna chuo kilichopatikana.' : 'No university found.'}
                </p>
              )}
            </div>

            <div className="hidden shrink-0 border-t border-slate-100 bg-slate-50 px-3 py-2 text-[10px] leading-4 text-slate-500 sm:block">
              {isSwahili
                ? 'Unaweza kubadilisha chuo baadaye kwenye wasifu wako.'
                : 'You can update your university later in your profile.'}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div className="relative w-full">
        <button
          aria-controls={`${id}-menu`}
          aria-expanded={open}
          aria-haspopup="dialog"
          className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-divider bg-white px-3.5 text-left shadow-sm transition hover:border-violet-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-600/10"
          id={id}
          onClick={togglePicker}
          ref={triggerRef}
          type="button"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-800">
            <GraduationCap className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-ink">
              {selected
                ? selected.name
                : isSwahili
                  ? 'Chagua chuo chako'
                  : 'Select your university'}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-slate-500">
              {selected
                ? `${selected.acronym} · ${selected.campus}`
                : isSwahili
                  ? 'Vyuo 12 · Tanzania'
                  : '12 universities · Tanzania'}
            </span>
          </span>
          <ChevronDown
            className={`size-4 shrink-0 text-slate-400 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>
      {menu}
    </>
  );
}
