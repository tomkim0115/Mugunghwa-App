const favKey = (storeId: string) => `mugunghwa:fav:${storeId}`;
const lastKey = (storeId: string) => `mugunghwa:last-order:${storeId}`;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadFavorites(storeId: string): string[] {
  const list = readJson<string[]>(favKey(storeId), []);
  return Array.isArray(list) ? list.filter((id) => typeof id === "string") : [];
}

export function saveFavorites(storeId: string, ids: string[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(favKey(storeId), JSON.stringify([...new Set(ids)]));
}

export function toggleFavorite(storeId: string, itemId: string): string[] {
  const current = loadFavorites(storeId);
  const next = current.includes(itemId)
    ? current.filter((id) => id !== itemId)
    : [...current, itemId];
  saveFavorites(storeId, next);
  return next;
}

export type LastOrderLines = Record<string, { qty: number; note: string }>;

export function loadLastOrder(storeId: string): LastOrderLines {
  const data = readJson<LastOrderLines>(lastKey(storeId), {});
  return data && typeof data === "object" ? data : {};
}

export function saveLastOrder(storeId: string, lines: LastOrderLines) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(lastKey(storeId), JSON.stringify(lines));
}
