const memoryStore = new Map<string, string>();
let forceWriteFailureMessage: string | null = null;

export interface StorageWriteResult {
  ok: boolean;
  error?: string;
}

const DEFAULT_QUOTA_ERROR =
  'Browser storage is full. Remove old reports or use a smaller file.';

function hasBrowserStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = hasBrowserStorage()
      ? window.localStorage.getItem(key)
      : memoryStore.get(key) ?? null;
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): StorageWriteResult {
  if (forceWriteFailureMessage !== null) {
    return { ok: false, error: forceWriteFailureMessage };
  }

  try {
    const serialized = JSON.stringify(value);
    if (hasBrowserStorage()) {
      window.localStorage.setItem(key, serialized);
    } else {
      memoryStore.set(key, serialized);
    }
    return { ok: true };
  } catch {
    return { ok: false, error: DEFAULT_QUOTA_ERROR };
  }
}

export function removeStorage(key: string): void {
  try {
    if (hasBrowserStorage()) {
      window.localStorage.removeItem(key);
    } else {
      memoryStore.delete(key);
    }
  } catch {
    // Ignore storage removal errors
  }
}

export function clearMemoryStorageForTests(): void {
  memoryStore.clear();
  forceWriteFailureMessage = null;
}

export function setStorageWriteFailureForTests(message: string | null): void {
  forceWriteFailureMessage = message;
}
