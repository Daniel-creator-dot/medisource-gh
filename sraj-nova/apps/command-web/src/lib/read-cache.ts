type Entry = { at: number; status: number; data: unknown; message: string | null };

const store = new Map<string, Entry>();
const TTL_MS = 20_000;

function key(cookie: string, path: string) {
  let hash = 2166136261;
  for (let index = 0; index < cookie.length; index += 1) {
    hash ^= cookie.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${hash >>> 0}:${path}`;
}

export function readCached(cookie: string, path: string): Entry | null {
  const hit = store.get(key(cookie, path));
  if (!hit || Date.now() - hit.at > TTL_MS) return null;
  return hit;
}

export function saveCached(cookie: string, path: string, entry: Omit<Entry, "at">) {
  store.set(key(cookie, path), { ...entry, at: Date.now() });
  if (store.size > 200) {
    const oldest = store.keys().next().value;
    if (oldest) store.delete(oldest);
  }
}

export function bustReads() {
  store.clear();
}
