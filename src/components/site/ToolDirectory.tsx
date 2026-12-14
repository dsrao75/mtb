import { useMemo, useState } from 'react';
import { CATEGORIES, CATEGORY_ORDER, TOOLS, toolPath, type CategoryId } from '@/config/tools';

/** Searches the static registry, including synonyms (Lean V1.3 §08: no server search). */
export function matchTools(query: string, cat: CategoryId | 'all' = 'all') {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return TOOLS.filter((t) => {
    if (cat !== 'all' && t.category !== cat) return false;
    const hay = [t.name, t.task, t.description, CATEGORIES[t.category].label, ...t.keywords].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export default function ToolDirectory({ initialCategory, compact = false }: { initialCategory?: CategoryId; compact?: boolean }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<CategoryId | 'all'>(initialCategory ?? 'all');
  const results = useMemo(() => matchTools(query, cat), [query, cat]);
  const chips: (CategoryId | 'all')[] = ['all', ...CATEGORY_ORDER];

  if (compact) {
    // Homepage: search box with up to six matches; Enter opens the first match.
    const top = query.trim() ? results.slice(0, 6) : [];
    return (
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (top[0]) window.location.href = toolPath(top[0]); }}>
        <label htmlFor="home-search" className="sr-only">Search for a material calculator</label>
        <input id="home-search" type="search" className="field-input h-14 text-base" placeholder="Search for a material calculator… e.g. paint, gravel, thinset" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        <div aria-live="polite">
          {query.trim() && (top.length === 0
            ? <p className="mt-2 text-sm text-slate-200">No calculator matches “{query}”. <a href="/tools/" className="text-white underline">See all calculators</a>.</p>
            : <ul className="mt-2 overflow-hidden rounded-[10px] bg-white text-ink shadow-lg">
                {top.map((t) => (
                  <li key={t.id} className="border-b border-slate-100 last:border-0">
                    <a href={toolPath(t)} className="flex min-h-[44px] items-center justify-between gap-3 px-4 py-2 no-underline hover:bg-slate-50">
                      <span className="font-medium text-navy-900">{t.name}</span>
                      <span className="text-xs text-slate-500">{CATEGORIES[t.category].label}</span>
                    </a>
                  </li>
                ))}
              </ul>)}
        </div>
      </form>
    );
  }

  return (
    <div>
      <div className="card p-4 sm:p-5">
        <label htmlFor="tool-search" className="mb-1 block text-sm font-medium text-navy-900">Search calculators</label>
        <input id="tool-search" type="search" className="field-input" placeholder="e.g. paint, sheetrock, thinset, shortage, quotes" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-medium text-navy-900">Filter by category</legend>
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => {
              const on = cat === c;
              return (
                <button key={c} type="button" aria-pressed={on} onClick={() => setCat(c)}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-medium ${on ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-navy-700'}`}>
                  {on && <span aria-hidden="true">✓ </span>}{c === 'all' ? 'All calculators' : CATEGORIES[c].label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <p className="mt-6 text-sm text-slate-600" aria-live="polite">{results.length} {results.length === 1 ? 'calculator' : 'calculators'}{cat !== 'all' ? ` in ${CATEGORIES[cat].label}` : ''}{query ? ` matching “${query}”` : ''}</p>
      {results.length === 0 ? (
        <div className="card mt-3 p-8 text-center">
          <p className="text-lg font-semibold text-navy-900">No calculators match</p>
          <p className="mt-1 text-slate-600">Try another word, or clear the filters.</p>
          <button type="button" className="btn btn-primary mt-4" onClick={() => { setQuery(''); setCat('all'); }}>Clear filters</button>
        </div>
      ) : (
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((t) => (
            <li key={t.id}>
              <a href={toolPath(t)} className="card group flex h-full flex-col p-5 no-underline transition-shadow hover:border-slate-300 hover:shadow-[0_8px_24px_-12px_rgba(20,43,58,0.25)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-teal-700">{CATEGORIES[t.category].label}</span>
                  <span className="text-xs text-slate-500">{t.id}</span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-navy-900">{t.name}</h3>
                <p className="mt-1 flex-1 text-sm text-slate-600">{t.task}</p>
                <span className="mt-4 text-sm font-semibold text-teal-700">Open <span aria-hidden="true">→</span></span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
