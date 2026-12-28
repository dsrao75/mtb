import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Issue } from '@/engines/common';
import type { ToolId } from '@/config/tools';
import { expandPaths, getIn, setIn } from '@/utils/path';
import { convertAreaText, convertLengthText, AREA_OF, type LengthUnit, type UnitSystem } from '@/utils/units';
import { convertMeasureText, type MeasureKind, type MeasureSystem } from '@/utils/measures';
import { readPrefs, writePrefs } from '@/storage/prefs';
import { indexedDbStore } from '@/storage/store';

export { AREA_OF, type UnitSystem };

export interface UnitPaths {
  /** Paths whose values are areas in the tool's unit system (wildcards allowed). */
  area?: string[];
  /** Paths whose values are lengths in the tool's unit system. */
  length?: string[];
}

export interface ToolFormOptions<S> {
  toolId: ToolId;
  initial: () => S;
  example: () => S;
  unitPaths?: UnitPaths;
  /** Imperial/metric tools: path pattern → measure kind (converted on a system switch). */
  measurePaths?: Record<string, MeasureKind>;
}

/** Entries replaced by Reset or Fill example, kept in memory until the form is edited again. */
interface Undo<S> { action: 'reset' | 'example'; state: S; touched: Set<string>; revealAll: boolean; loadedFrom: LoadedFrom | null }

/** Same entries, ignoring generated row ids. */
const sameEntries = (a: unknown, b: unknown) => {
  const text = (v: unknown) => JSON.stringify(v, (k, x) => (k === 'id' ? undefined : x));
  return text(a) === text(b);
};

export interface LoadedFrom { projectId: string; projectName: string; scenarioId: string }

/**
 * Keep only values whose shape matches the tool's template. Imported/stored
 * inputs are treated strictly as data (V1.2 §10).
 */
/** Item templates for lists that start empty (so saved rows can still be restored). */
const ITEM_TEMPLATES: Record<string, () => unknown> = {
  exclusions: () => ({ id: '', label: '', length: '', width: '' }),
  doors: () => ({ id: '', value: '' }),
};

export function sanitizeInputs<T>(template: T, loaded: unknown, key = ''): T {
  if (Array.isArray(template)) {
    if (!Array.isArray(loaded)) return template;
    const item = template.length ? template[0] : ITEM_TEMPLATES[key]?.();
    if (item === undefined) return template;
    const out = loaded.slice(0, 50).map((v) => sanitizeInputs(item, v));
    return (out.length || template.length === 0 ? out : template) as T;
  }
  if (template && typeof template === 'object') {
    if (!loaded || typeof loaded !== 'object' || Array.isArray(loaded)) return template;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(template as Record<string, unknown>)) out[k] = sanitizeInputs(v, (loaded as Record<string, unknown>)[k], k);
    return out as T;
  }
  if (typeof template === 'string') return (typeof loaded === 'string' ? loaded.slice(0, 2000) : template) as T;
  if (typeof template === 'boolean') return (typeof loaded === 'boolean' ? loaded : template) as T;
  return template;
}

export function convertUnitPaths<S>(state: S, paths: UnitPaths, from: UnitSystem, to: UnitSystem): S {
  let next = state;
  for (const pattern of paths.area ?? []) {
    for (const p of expandPaths(next, pattern)) next = setIn(next, p, convertAreaText(String(getIn(next, p) ?? ''), AREA_OF[from], AREA_OF[to]));
  }
  for (const pattern of paths.length ?? []) {
    for (const p of expandPaths(next, pattern)) next = setIn(next, p, convertLengthText(String(getIn(next, p) ?? ''), from as LengthUnit, to as LengthUnit));
  }
  return next;
}

export function convertMeasurePaths<S>(state: S, paths: Record<string, MeasureKind>, from: MeasureSystem, to: MeasureSystem): S {
  let next = state;
  for (const [pattern, kind] of Object.entries(paths)) {
    for (const p of expandPaths(next, pattern)) next = setIn(next, p, convertMeasureText(String(getIn(next, p) ?? ''), kind, from, to));
  }
  return next;
}

export function useToolForm<S extends object>(opts: ToolFormOptions<S>) {
  const [state, setState] = useState<S>(opts.initial);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [revealAll, setRevealAll] = useState(false);
  const [loadedFrom, setLoadedFrom] = useState<LoadedFrom | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo<S> | null>(null);
  const optsRef = useRef(opts);
  const latest = useRef({ state, touched, revealAll, loadedFrom });
  useEffect(() => { latest.current = { state, touched, revealAll, loadedFrom }; });

  const set = useCallback((path: string, value: unknown) => { setUndo(null); setState((s) => setIn(s, path, value)); }, []);
  const update = useCallback((fn: (s: S) => S) => { setUndo(null); setState(fn); }, []);
  const touch = useCallback((path: string) => setTouched((t) => (t.has(path) ? t : new Set(t).add(path))), []);

  const changeUnit = useCallback((next: UnitSystem) => {
    setUndo(null);
    setState((s) => {
      const from = (s as { unit?: UnitSystem }).unit;
      if (!from || from === next) return s;
      const converted = convertUnitPaths(s, optsRef.current.unitPaths ?? {}, from, next);
      return { ...converted, unit: next };
    });
    writePrefs({ unitSystem: next });
  }, []);

  const changeSystem = useCallback((next: MeasureSystem) => {
    setUndo(null);
    setState((s) => {
      const from = (s as { system?: MeasureSystem }).system;
      if (!from || from === next) return s;
      return { ...convertMeasurePaths(s, optsRef.current.measurePaths ?? {}, from, next), system: next };
    });
    writePrefs({ unitSystem: next === 'metric' ? 'm' : 'ft' });
  }, []);

  const blank = () => applyPrefs(optsRef.current.initial(), readPrefs(), optsRef.current.unitPaths, optsRef.current.measurePaths);
  /** Remember the visitor's own entries before they are replaced. A blank form or the example keeps the earlier copy, so a second tap on Reset loses nothing. */
  const keepForUndo = (action: Undo<S>['action']) => {
    const now = latest.current;
    if (!sameEntries(now.state, blank()) && !sameEntries(now.state, optsRef.current.example())) setUndo({ action, ...now });
  };

  const reset = useCallback(() => {
    keepForUndo('reset');
    setState(blank());
    setTouched(new Set());
    setRevealAll(false);
    setLoadedFrom(null);
  }, []);

  const undoLast = useCallback(() => {
    if (!undo) return;
    setState(undo.state);
    setTouched(undo.touched);
    setRevealAll(undo.revealAll);
    setLoadedFrom(undo.loadedFrom);
    setUndo(null);
  }, [undo]);

  const fillExample = useCallback(() => {
    keepForUndo('example');
    setState(optsRef.current.example());
    setRevealAll(true);
  }, []);

  const loadInputs = useCallback((inputs: unknown) => {
    setUndo(null);
    setState(sanitizeInputs(optsRef.current.initial(), inputs));
    setRevealAll(true);
  }, []);

  // On mount: apply stored preferences, then load a saved scenario if one was requested.
  useEffect(() => {
    const prefs = readPrefs();
    setState((s) => applyPrefs(s, prefs, optsRef.current.unitPaths, optsRef.current.measurePaths));
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get('project');
    const scenarioId = params.get('scenario');
    if (!projectId || !scenarioId) return;
    indexedDbStore.get(projectId).then((p) => {
      const sc = p?.scenarios.find((x) => x.id === scenarioId && x.toolId === optsRef.current.toolId);
      if (!p || !sc) { setLoadError('That saved scenario was not found in this browser.'); return; }
      loadInputs(sc.inputs);
      setLoadedFrom({ projectId: p.id, projectName: p.name, scenarioId: sc.id });
    }).catch(() => setLoadError('Saved projects could not be opened: browser storage is unavailable.'));
  }, [loadInputs]);

  const visibleIssues = useCallback(
    (issues: Issue[]) => issues.filter((i) => i.code !== 'required' || revealAll || touched.has(i.path)),
    [revealAll, touched],
  );

  return useMemo(() => ({
    toolId: opts.toolId, state, set, update, touch, changeUnit, changeSystem, reset, fillExample, loadInputs,
    undo: undo?.action ?? null, undoLast, visibleIssues, revealAll, setRevealAll, loadedFrom, setLoadedFrom, loadError,
  }), [opts.toolId, state, set, update, touch, changeUnit, changeSystem, reset, fillExample, loadInputs, undo, undoLast, visibleIssues, revealAll, loadedFrom, loadError]);
}

export type ToolForm<S extends object> = ReturnType<typeof useToolForm<S>>;

function applyPrefs<S extends object>(s: S, prefs: ReturnType<typeof readPrefs>, unitPaths?: UnitPaths, measurePaths?: Record<string, MeasureKind>): S {
  let next = s as S & { currency?: string; unit?: string; system?: MeasureSystem };
  const sys = next.system;
  const wanted: MeasureSystem = prefs.unitSystem === 'm' ? 'metric' : 'imperial';
  if ((sys === 'imperial' || sys === 'metric') && sys !== wanted) {
    next = { ...convertMeasurePaths(next, measurePaths ?? {}, sys, wanted), system: wanted };
  }
  if ('currency' in next) next = { ...next, currency: prefs.currency };
  const u = next.unit;
  if ((u === 'ft' || u === 'm' || u === 'yd') && u !== prefs.unitSystem) {
    next = { ...convertUnitPaths(next, unitPaths ?? {}, u, prefs.unitSystem), unit: prefs.unitSystem };
  }
  return next;
}

/** Labels of required fields that are still blank — shown in the empty state. */
export function missingLabels(issues: Issue[]): string[] {
  return [...new Set(issues.filter((i) => i.code === 'required').map((i) => i.message.replace(/(^|: )[Ee]nter /, '$1').replace(/\.$/, '')))];
}
