const memoryStore = new Map<string, string>();

function hasBrowserStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = hasBrowserStorage() ? window.localStorage.getItem(key) : memoryStore.get(key) ?? null;
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  const serialized = JSON.stringify(value);
  if (hasBrowserStorage()) {
    window.localStorage.setItem(key, serialized);
  } else {
    memoryStore.set(key, serialized);
  }
}

export function removeStorage(key: string): void {
  if (hasBrowserStorage()) {
    window.localStorage.removeItem(key);
  } else {
    memoryStore.delete(key);
  }
}

export function clearMemoryStorageForTests(): void {
  memoryStore.clear();
}
