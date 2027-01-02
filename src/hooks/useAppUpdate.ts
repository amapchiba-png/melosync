import { useCallback, useEffect, useRef, useState } from 'react';

const CHECK_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes

export function useAppUpdate() {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const isCheckingRef = useRef(false);

  const checkForUpdate = useCallback(async () => {
    if (!import.meta.env.PROD || isCheckingRef.current) return;
    isCheckingRef.current = true;

    try {
      // 1. Check build version manifest (works even when sw.js itself did not change)
      const res = await fetch(`./version.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as { version?: string };
        if (data?.version && data.version !== __APP_VERSION__) {
          setHasUpdate(true);
        }
      }
    } catch {
      // Ignore network errors while offline
    }

    try {
      // 2. Check Service Worker registration & waiting worker
      if ('serviceWorker' in navigator) {
        const reg =
          (await navigator.serviceWorker.getRegistration('./')) ||
          (await navigator.serviceWorker.getRegistration());
        if (reg) {
          if (reg.waiting) {
            waitingWorkerRef.current = reg.waiting;
            setHasUpdate(true);
          } else {
            await reg.update().catch(() => {});
            if (reg.waiting) {
              waitingWorkerRef.current = reg.waiting;
              setHasUpdate(true);
            }
          }
        }
      }
    } catch {
      // Ignore SW update check errors
    } finally {
      isCheckingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD) return;

    let active = true;
    let regCleanup: (() => void) | undefined;

    const attachSwListener = async () => {
      if (!('serviceWorker' in navigator)) return;
      try {
        const reg =
          (await navigator.serviceWorker.getRegistration('./')) ||
          (await navigator.serviceWorker.getRegistration());
        if (!reg || !active) return;

        if (reg.waiting) {
          waitingWorkerRef.current = reg.waiting;
          setHasUpdate(true);
        }

        const onUpdateFound = () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              waitingWorkerRef.current = installing;
              setHasUpdate(true);
            }
          });
        };

        reg.addEventListener('updatefound', onUpdateFound);
        regCleanup = () => reg.removeEventListener('updatefound', onUpdateFound);
      } catch {
        // Ignore
      }
    };

    void attachSwListener();

    const initialTimer = window.setTimeout(() => {
      void checkForUpdate();
    }, 2000);

    const intervalId = window.setInterval(() => {
      void checkForUpdate();
    }, CHECK_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    };
    const handleFocus = () => {
      void checkForUpdate();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      regCleanup?.();
    };
  }, [checkForUpdate]);

  const applyUpdate = useCallback(async () => {
    if (isUpdating) return;
    setIsUpdating(true);

    try {
      // Activate waiting Service Worker if present
      if ('serviceWorker' in navigator) {
        const reg =
          (await navigator.serviceWorker.getRegistration('./')) ||
          (await navigator.serviceWorker.getRegistration());
        const waiting = waitingWorkerRef.current || reg?.waiting;
        if (waiting) {
          waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }

      // Clear old app shell caches so reload always pulls the latest bundle
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys.filter((k) => k.startsWith('melosync-')).map((k) => caches.delete(k))
        );
      }
    } catch {
      // Ignore cleanup errors and proceed to reload
    }

    window.location.reload();
  }, [isUpdating]);

  return {
    hasUpdate,
    isUpdating,
    applyUpdate,
    checkForUpdate,
  };
}
