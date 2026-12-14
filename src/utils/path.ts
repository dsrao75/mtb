/** Minimal immutable get/set by dot path ("rooms.0.length"), used by tool form state. */
export function getIn(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, k) => (acc == null ? undefined : (acc as Record<string, unknown>)[k]), obj);
}

export function setIn<T>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.');
  const key = head!;
  if (Array.isArray(obj)) {
    const copy = obj.slice();
    const i = Number(key);
    copy[i] = rest.length ? setIn(copy[i], rest.join('.'), value) : value;
    return copy as T;
  }
  const o = (obj ?? {}) as Record<string, unknown>;
  return { ...o, [key]: rest.length ? setIn(o[key], rest.join('.'), value) : value } as T;
}

/** Expand wildcard paths ("rooms.*.length") against current state. */
export function expandPaths(obj: unknown, pattern: string): string[] {
  const parts = pattern.split('.');
  const walk = (node: unknown, idx: number, prefix: string[]): string[] => {
    if (idx === parts.length) return [prefix.join('.')];
    const p = parts[idx]!;
    if (p === '*') {
      if (!Array.isArray(node)) return [];
      return node.flatMap((child, i) => walk(child, idx + 1, [...prefix, String(i)]));
    }
    if (node == null || typeof node !== 'object') return [];
    return walk((node as Record<string, unknown>)[p], idx + 1, [...prefix, p]);
  };
  return walk(obj, 0, []);
}

let counter = 0;
/** Stable-enough local id for list rows (not security sensitive). */
export const uid = (prefix = 'id'): string =>
  `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
