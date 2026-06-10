# ThumbmarkJS Device Fingerprint — Next.js 15 (client-only)

A self-contained, **100% client-side** browser/device fingerprint demo built on
[ThumbmarkJS](https://github.com/thumbmarkjs/thumbmarkjs). It identifies the
browser/device purely from device characteristics and demonstrates comparing
fingerprints generated during a page session.

> **No backend of any kind.** No API routes, no server-side fingerprint logic,
> no IP address / `x-forwarded-for` / `x-real-ip` / User-Agent sent to a server,
> no server-side hashing, no database, **no WebRTC**, and no cookies /
> `localStorage` / `sessionStorage` / `IndexedDB`. Identification depends only
> on browser/device characteristics, computed in the browser.

## Install & run

```bash
npm install
# key dependencies (already in package.json):
npm install @thumbmarkjs/thumbmarkjs
npm install -D tailwindcss @tailwindcss/postcss postcss

npm run dev   # http://localhost:3000
```

## Architecture

```
app/
  layout.tsx              Root layout (Tailwind base classes)
  page.tsx                Client Component — demo UI + comparison logic
  globals.css             Tailwind v4 entry (@import "tailwindcss")
hooks/
  useDeviceFingerprint.ts Reusable hook: fingerprint / deviceInfo / loading / error / regenerate
lib/
  deviceFingerprint.ts    Init ThumbmarkJS, generate, normalize -> deterministic ID; collect device info
  compareFingerprints.ts  Pure comparison: { exactMatch, similarityScore }
postcss.config.mjs        Tailwind v4 PostCSS plugin
```

- **No API routes**, no `app/api/` directory.
- **No backend communication** — nothing is fetched or posted for identification.
- **Client Components only where needed** — `page.tsx` and the hook are `"use client"`; `layout.tsx` stays a Server Component (no SSR dependency for the fingerprint, which is generated in `useEffect`).
- **Type-safe throughout** — all public types are exported (`DeviceInfo`,
  `FingerprintResult`, `ComparisonResult`, `UseDeviceFingerprintResult`).

## How the pieces fit

1. `lib/deviceFingerprint.ts` → `generateFingerprint()` dynamically imports
   ThumbmarkJS (kept off the SSR path), runs it locally with no api_key and
   `logging: false` (so the library does no network/storage), and normalizes the
   result to a deterministic lowercase string ID.
2. `hooks/useDeviceFingerprint.ts` generates on mount, memoizes the value for the
   session, exposes `loading` / `error`, and offers `regenerateFingerprint()`.
3. `app/page.tsx` auto-displays the Device ID + Browser Name/Version, Platform,
   Language, Timezone, Screen Resolution. **Generate Fingerprint** records a new
   generation in React state; **Compare Current Session** compares the latest
   against the previous one and shows **Match (Yes/No)** + **Similarity (%)**.
4. The fingerprint is logged to the **browser console only**.

## Comparison & similarity

`compareFingerprints(a, b)` returns `{ exactMatch, similarityScore }`. The score
is a normalized edit-distance similarity. Because ThumbmarkJS produces a
cryptographic-style hash (one changed input flips ~half the output), the score
is effectively binary in practice: ~100% for the same device, low for any
different device. A semantically meaningful *partial* similarity would require
comparing the raw fingerprint components rather than the final hash — see the
note in [lib/compareFingerprints.ts](lib/compareFingerprints.ts).

## Chrome vs. Incognito, browser updates, and probability

Detailed explanations live in the header comment of
[lib/deviceFingerprint.ts](lib/deviceFingerprint.ts):

- **Stable between Chrome & Incognito** — Incognito isolates storage/history,
  not hardware/OS signals (GPU/Canvas, fonts, screen, timezone, language). Those
  are unchanged, so the hash usually matches. (This demo uses no storage, so the
  empty Incognito storage is irrelevant.)
- **Changes after browser updates** — version strings, rendering output,
  audio/font stacks, and available APIs can all shift on update; any one change
  alters the final hash.
- **Probabilistic, not guaranteed** — a fingerprint is a correlation signal:
  identical devices can collide, and one device can drift over time. Treat the
  ID as "probably the same device", never as proof of identity, and never for
  authentication.
