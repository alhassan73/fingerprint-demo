/**
 * lib/deviceFingerprint.ts
 *
 * Fully CLIENT-SIDE device fingerprinting utility built on ThumbmarkJS.
 *
 * Responsibilities:
 *   - Initialize / invoke ThumbmarkJS in the browser.
 *   - Generate the fingerprint.
 *   - Normalize the result into a deterministic string ID.
 *   - Collect human-readable device info (browser, platform, locale, screen…).
 *
 * Hard constraints for this demo:
 *   - No server, no API routes, no network calls for identification.
 *   - No IP address, no User-Agent sent anywhere.
 *   - No cookies, localStorage, sessionStorage, or IndexedDB.
 *   - No WebRTC.
 * The fingerprint depends only on browser/device characteristics, so it is the
 * same whether evaluated in a normal window or a fresh Incognito window (which
 * starts with empty storage but identical hardware/OS characteristics).
 *
 * ───────────────────────────────────────────────────────────────────────────
 * WHY FINGERPRINTS MAY REMAIN STABLE BETWEEN CHROME AND INCOGNITO
 * ───────────────────────────────────────────────────────────────────────────
 * Incognito mode only isolates *storage and history* — it does NOT change the
 * underlying signals ThumbmarkJS reads: GPU/Canvas/WebGL rendering, audio
 * stack, installed fonts, screen geometry, CPU class, timezone, language, and
 * the browser build itself. Because those are identical, the computed hash is
 * typically identical too. (No cookies/localStorage are involved, so the empty
 * Incognito storage makes no difference here.)
 *
 * ───────────────────────────────────────────────────────────────────────────
 * WHY FINGERPRINTS MAY CHANGE AFTER BROWSER UPDATES
 * ───────────────────────────────────────────────────────────────────────────
 * A browser update can change many fingerprint inputs at once: the version
 * string, the JS engine and feature set, Canvas/WebGL/text rasterization
 * output (driver or rendering changes), the audio pipeline, default fonts, and
 * which APIs ThumbmarkJS can probe. Any single changed component changes the
 * final hash completely, so the "same device" can present a new fingerprint
 * after an update.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * WHY CLIENT-SIDE FINGERPRINTING IS PROBABILISTIC, NOT GUARANTEED
 * ───────────────────────────────────────────────────────────────────────────
 * A fingerprint is a statistical *correlation* signal, not a unique serial
 * number. Two different devices with identical configurations can produce the
 * same hash (false match / collision), and one device can drift over time —
 * updates, settings, hardware changes, anti-fingerprinting protections — and
 * produce a different hash (false non-match). Treat the ID as "probably the
 * same device", never as proof of identity. It is unsuitable for authentication.
 */

/** Human-readable, display-oriented device facts (all read in the browser). */
export interface DeviceInfo {
  browserName: string;
  browserVersion: string;
  platform: string;
  language: string;
  timezone: string;
  screenResolution: string;
}

/** A generated fingerprint plus the device info captured alongside it. */
export interface FingerprintResult {
  /** Deterministic, normalized fingerprint ID (lowercase hex string). */
  id: string;
  /** Device facts captured at generation time. */
  deviceInfo: DeviceInfo;
}

/**
 * Normalize a raw ThumbmarkJS result into a deterministic string ID.
 *
 * ThumbmarkJS's API has varied across versions:
 *   - v1.x: `getThumbmark()` / `new Thumbmark().get()` -> { thumbmark, ... }
 *   - legacy: `getFingerprint()` -> string
 * We accept any of these shapes and return a clean, lowercase string so the ID
 * is stable and comparable.
 */
function normalizeFingerprint(result: unknown): string {
  let raw: unknown = result;

  if (result && typeof result === "object") {
    const obj = result as Record<string, unknown>;
    raw = obj.thumbmark ?? obj.hash ?? obj.visitorId;
  }

  if (typeof raw !== "string" || raw.length === 0) {
    throw new Error("ThumbmarkJS returned an unexpected result shape.");
  }

  // Deterministic normalization: trim + lowercase.
  return raw.trim().toLowerCase();
}

/**
 * ThumbmarkJS options.
 *
 * No `api_key` and `logging: false` keep ThumbmarkJS v1.x fully local: the
 * network/visitor-API path (which can use localStorage) and the telemetry ping
 * (which can use sessionStorage) both stay off, so nothing is stored or sent.
 */
const THUMBMARK_OPTIONS = { logging: false } as const;

/**
 * Initialize ThumbmarkJS and generate the deterministic fingerprint ID.
 * Runs entirely in the browser; throws if called during SSR.
 */
export async function generateFingerprint(): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("generateFingerprint must run in the browser.");
  }

  // Dynamic import keeps ThumbmarkJS strictly client-side (out of the SSR path).
  const mod: Record<string, unknown> = await import("@thumbmarkjs/thumbmarkjs");

  if (typeof mod.getThumbmark === "function") {
    const getThumbmark = mod.getThumbmark as (opts?: unknown) => Promise<unknown>;
    return normalizeFingerprint(await getThumbmark(THUMBMARK_OPTIONS));
  }
  if (typeof mod.Thumbmark === "function") {
    const ThumbmarkCtor = mod.Thumbmark as new (opts?: unknown) => {
      get: () => Promise<unknown>;
    };
    return normalizeFingerprint(await new ThumbmarkCtor(THUMBMARK_OPTIONS).get());
  }
  if (typeof mod.getFingerprint === "function") {
    const getFingerprint = mod.getFingerprint as () => Promise<unknown>;
    return normalizeFingerprint(await getFingerprint());
  }

  throw new Error(
    "ThumbmarkJS public API not found. Expected `getThumbmark`, `Thumbmark`, or `getFingerprint`.",
  );
}

/* ────────────────────────────────────────────────────────────────────────
 * Device info (display fields) — parsed locally, nothing leaves the browser.
 * ──────────────────────────────────────────────────────────────────────── */

/** Parse browser name + version from the User-Agent string (client-side only). */
function parseBrowser(ua: string): { name: string; version: string } {
  // Order matters: more specific brands must be tested before generic ones
  // (Edge/Opera embed "Chrome"; Chrome embeds "Safari").
  const matchers: ReadonlyArray<{ name: string; re: RegExp }> = [
    { name: "Microsoft Edge", re: /Edg(?:e|A|iOS)?\/([\d.]+)/ },
    { name: "Opera", re: /OPR\/([\d.]+)/ },
    { name: "Samsung Internet", re: /SamsungBrowser\/([\d.]+)/ },
    { name: "Firefox", re: /Firefox\/([\d.]+)/ },
    { name: "Chrome", re: /Chrome\/([\d.]+)/ },
    { name: "Safari", re: /Version\/([\d.]+).*Safari/ },
  ];

  for (const { name, re } of matchers) {
    const m = ua.match(re);
    if (m) return { name, version: m[1] };
  }
  return { name: "Unknown", version: "Unknown" };
}

/** Best-effort platform/OS string (modern UA-CH source first). */
function getPlatform(): string {
  const uaData = (navigator as Navigator & {
    userAgentData?: { platform?: string };
  }).userAgentData;
  if (uaData?.platform) return uaData.platform;
  return navigator.platform || "Unknown";
}

/** Collect display-oriented device facts. Browser-only (uses navigator/screen/Intl). */
export function collectDeviceInfo(): DeviceInfo {
  if (typeof window === "undefined") {
    throw new Error("collectDeviceInfo must run in the browser.");
  }

  const { name, version } = parseBrowser(navigator.userAgent);
  const dpr = window.devicePixelRatio || 1;

  let timezone = "Unknown";
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Unknown";
  } catch {
    /* keep default */
  }

  return {
    browserName: name,
    browserVersion: version,
    platform: getPlatform(),
    language: navigator.language || "Unknown",
    timezone,
    screenResolution: `${window.screen.width}×${window.screen.height} @${dpr}x`,
  };
}

/** Convenience: generate the ID and capture device info together. */
export async function generateFingerprintResult(): Promise<FingerprintResult> {
  const id = await generateFingerprint();
  return { id, deviceInfo: collectDeviceInfo() };
}
