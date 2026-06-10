"use client";

/**
 * hooks/useDeviceFingerprint.ts
 *
 * Reusable client-side hook that generates and memoizes a ThumbmarkJS device
 * fingerprint for the current browser session.
 *
 * Exposes:
 *   - fingerprint            : the deterministic ID (null until generated)
 *   - deviceInfo             : display-oriented device facts (null until generated)
 *   - loading                : true while a generation is in flight
 *   - error                  : human-readable error message, or null
 *   - regenerateFingerprint(): force a fresh generation; resolves to the new ID
 *
 * Everything runs in the browser. No data is sent anywhere; the only side
 * effect is a console.log for visibility.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  collectDeviceInfo,
  generateFingerprint,
  type DeviceInfo,
} from "@/lib/deviceFingerprint";

export interface UseDeviceFingerprintResult {
  fingerprint: string | null;
  deviceInfo: DeviceInfo | null;
  loading: boolean;
  error: string | null;
  regenerateFingerprint: () => Promise<string | null>;
}

export function useDeviceFingerprint(): UseDeviceFingerprintResult {
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Session memoization: the first computed value is cached for the lifetime of
  // this hook instance so re-mounts (e.g. React Strict Mode) reuse it instead
  // of recomputing. `regenerateFingerprint()` deliberately bypasses the cache.
  const cacheRef = useRef<string | null>(null);
  // Guard so the auto-generate effect runs its work only once.
  const didInit = useRef(false);

  const run = useCallback(async (): Promise<string | null> => {
    setLoading(true);
    setError(null);
    try {
      const id = await generateFingerprint();
      const info = collectDeviceInfo();
      cacheRef.current = id;
      setFingerprint(id);
      setDeviceInfo(info);

      // Log to the BROWSER console only — never sent to a server.
      // eslint-disable-next-line no-console
      console.log("[useDeviceFingerprint] fingerprint:", id, info);

      return id;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to generate fingerprint.";
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /** Public API: force a fresh (cache-bypassing) regeneration. */
  const regenerateFingerprint = useCallback(
    (): Promise<string | null> => run(),
    [run],
  );

  // Automatically generate on mount (memoized). If a value was already cached
  // by a previous mount of this instance, reuse it without recomputing.
  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;

    if (cacheRef.current) {
      setFingerprint(cacheRef.current);
      setDeviceInfo(collectDeviceInfo());
      setLoading(false);
      return;
    }

    void run();
  }, [run]);

  return { fingerprint, deviceInfo, loading, error, regenerateFingerprint };
}
