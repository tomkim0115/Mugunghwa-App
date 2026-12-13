export type Who =
  | { kind: "owner" }
  | { kind: "invoice" }
  | { kind: "manager"; storeId: string; fromOwner?: boolean };

const KEY = "mugunghwa-who";

export function loadWho(): Who | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Who;
    if (value?.kind === "owner") return { kind: "owner" };
    if (value?.kind === "invoice") return { kind: "invoice" };
    if (value?.kind === "manager" && typeof value.storeId === "string") {
      return value.fromOwner
        ? { kind: "manager", storeId: value.storeId, fromOwner: true }
        : { kind: "manager", storeId: value.storeId };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveWho(who: Who | null) {
  if (!who) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify(who));
}
