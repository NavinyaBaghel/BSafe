import { useEffect, useState } from 'react';

let cachedAiEnabled: boolean | null = null;
let inflightHealth: Promise<boolean> | null = null;

export async function fetchAiEnabled(): Promise<boolean> {
  if (cachedAiEnabled !== null) return cachedAiEnabled;
  if (!inflightHealth) {
    inflightHealth = fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; aiEnabled?: boolean } | null) => {
        const enabled = Boolean(data?.ok && data?.aiEnabled);
        cachedAiEnabled = enabled;
        return enabled;
      })
      .catch(() => {
        cachedAiEnabled = false;
        return false;
      })
      .finally(() => {
        inflightHealth = null;
      });
  }
  return inflightHealth;
}

export function useAiEnabled(): boolean {
  const [aiEnabled, setAiEnabled] = useState<boolean>(cachedAiEnabled ?? false);

  useEffect(() => {
    let active = true;
    void fetchAiEnabled().then((enabled) => {
      if (active) setAiEnabled(enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  return aiEnabled;
}
