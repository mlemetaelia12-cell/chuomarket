'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronDown, GraduationCap, Search } from 'lucide-react';
import { universities } from '@/data/universities';

type Props = {
  value: string;
  onChange: (value: string) => void;
  isSwahili?: boolean;
  id?: string;
};

export function UniversityPicker({ value, onChange, isSwahili = false, id = 'university-picker' }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = universities.find((item) => item.id === value);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return universities.filter((item) =>
      !term || [item.name, item.acronym, item.region, item.campus].some((part) => part.toLowerCase().includes(term)),
    );
  }, [query]);
  const regions = Array.from(new Set(filtered.map((item) => item.region)));

  return (
    <div className={`relative ${open ? "z-[100]" : "z-0"}`}>
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-divider bg-white px-3.5 text-left shadow-sm transition hover:border-violet-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-600/10"
        id={id}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-800">
          <GraduationCap className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-ink">
            {selected ? selected.name : isSwahili ? 'Chagua chuo chako' : 'Select your university'}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-slate-500">
            {selected ? `${selected.acronym} · ${selected.campus}` : isSwahili ? 'Vyuo 12 · Tanzania' : '12 universities · Tanzania'}
          </span>
        </span>
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-[110] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 opacity-100 shadow-2xl shadow-slate-900/20 [backdrop-filter:none]">
          <div className="border-b border-divider bg-slate-50/80 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                autoFocus
                className="min-h-10 w-full rounded-xl border border-divider bg-white pl-9 pr-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10"
                onChange={(event) => setQuery(event.target.value)}
                placeholder={isSwahili ? 'Tafuta chuo au mkoa…' : 'Search university or region…'}
                value={query}
              />
            </div>
            <p className="mt-2 px-1 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
              {isSwahili ? 'CHAGUA CHUO' : 'SELECT CAMPUS'}
            </p>
          </div>
          <div className="max-h-64 overflow-y-auto p-2" role="listbox">
            {regions.length ? regions.map((region) => (
              <div className="mb-2 last:mb-0" key={region}>
                <p className="px-2 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">{region}</p>
                {filtered.filter((item) => item.region === region).map((item) => {
                  const active = item.id === value;
                  return (
                    <button
                      aria-selected={active}
                      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-slate-900 transition hover:bg-slate-50 ${active ? 'bg-violet-50' : 'bg-white'}`}
                      key={item.id}
                      onClick={() => { onChange(item.id); setOpen(false); setQuery(''); }}
                      role="option"
                      type="button"
                    >
                      <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-black ${active ? 'bg-violet-700 text-white' : 'bg-slate-100 text-slate-600'}`}>{item.acronym.slice(0, 4)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-ink">{item.name}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-slate-500">{item.campus}</span>
                      </span>
                      {active && <Check className="size-4 shrink-0 text-emerald-600" />}
                    </button>
                  );
                })}
              </div>
            )) : (
              <p className="px-3 py-7 text-center text-xs text-slate-500">{isSwahili ? 'Hakuna chuo kilichopatikana.' : 'No university found.'}</p>
            )}
          </div>
          <div className="border-t border-divider px-3 py-2 text-[10px] text-slate-400">
            {isSwahili ? 'Unaweza kubadilisha chuo baadaye kwenye wasifu wako.' : 'You can update your university later in your profile.'}
          </div>
        </div>
      )}
    </div>
  );
}
