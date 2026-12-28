const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

/**
 * Small per-visitor limit that protects the free AI quota. It lives in memory, so each server
 * instance counts on its own. That is enough for a demo, not for a public launch.
 */
export function allow(key: string, max = 5, now = Date.now()): boolean {
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= max) { hits.set(key, recent); return false; }
  hits.set(key, [...recent, now]);
  return true;
}
