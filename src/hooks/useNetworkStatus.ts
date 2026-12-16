import { useCallback, useEffect, useState } from 'react';
import type { NetworkStatusState } from '../types/network';

const OUTAGE_STORAGE_KEY = 'signal-ark:simulated-outage';

function readStoredOutage(): boolean {
  try {
    return window.localStorage.getItem(OUTAGE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Tracks real browser connectivity combined with the manual "Simulate Outage" toggle.
 * When Simulate Outage is active, effectiveOnline becomes false so all sync is blocked.
 */
export function useNetworkStatus() {
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [simulatedOutage, setSimulatedOutage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readStoredOutage() : false,
  );
  // Will reflect IndexedDB queue length once offline SOS & check-ins are wired in Phase 2+
  const [queuedCount] = useState<number>(0);

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const setOutageMode = useCallback((next: boolean) => {
    setSimulatedOutage(next);
    try {
      window.localStorage.setItem(OUTAGE_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }, []);

  const toggleSimulatedOutage = useCallback(() => {
    setOutageMode(!simulatedOutage);
  }, [setOutageMode, simulatedOutage]);

  const effectiveOnline = browserOnline && !simulatedOutage;

  const status: NetworkStatusState = {
    browserOnline,
    simulatedOutage,
    effectiveOnline,
    queuedCount,
  };

  return {
    ...status,
    toggleSimulatedOutage,
    setOutageMode,
  };
}
