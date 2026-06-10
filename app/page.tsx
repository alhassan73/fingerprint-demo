"use client";

/**
 * app/page.tsx — fully CLIENT-SIDE ThumbmarkJS fingerprint demo.
 *
 * - Automatically generates the fingerprint on load (via useDeviceFingerprint).
 * - Displays Device ID + browser/platform/locale/screen facts.
 * - "Generate Fingerprint" recomputes and records the result in React state.
 * - "Compare Current Session" compares the latest fingerprint against the
 *   previous one recorded during this page's lifecycle, showing Match (Yes/No)
 *   and a Similarity Score (%).
 * - Nothing is sent to a server; values are logged to the browser console only.
 *
 * See lib/deviceFingerprint.ts for the in-depth comments on why fingerprints
 * stay stable between Chrome and Incognito, why they change after browser
 * updates, and why client-side fingerprinting is probabilistic.
 */

import { useEffect, useRef, useState } from "react";
import { useDeviceFingerprint } from "@/hooks/useDeviceFingerprint";
import {
  compareFingerprints,
  type ComparisonResult,
} from "@/lib/compareFingerprints";

interface HistoryEntry {
  id: string;
  /** Sequence number within this session (1-based). */
  seq: number;
}

interface ComparisonView extends ComparisonResult {
  previousId: string;
  currentId: string;
  /** True when there was no distinct previous generation to compare against. */
  comparedAgainstSelf: boolean;
}

export default function Home() {
  const { fingerprint, deviceInfo, loading, error, regenerateFingerprint } =
    useDeviceFingerprint();

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [comparison, setComparison] = useState<ComparisonView | null>(null);
  const seqRef = useRef(0);
  const seeded = useRef(false);

  // Seed the session history with the first auto-generated fingerprint (once).
  useEffect(() => {
    if (fingerprint && !seeded.current) {
      seeded.current = true;
      seqRef.current = 1;
      setHistory([{ id: fingerprint, seq: 1 }]);
    }
  }, [fingerprint]);

  /** Recompute the fingerprint and record it as a new session generation. */
  async function handleGenerate(): Promise<void> {
    const id = await regenerateFingerprint();
    if (!id) return;
    seqRef.current += 1;
    setHistory((prev) => [...prev, { id, seq: seqRef.current }]);
    setComparison(null);
  }

  /** Compare the latest fingerprint against the previously recorded one. */
  function handleCompare(): void {
    if (!fingerprint) return;
    const previousEntry =
      history.length >= 2 ? history[history.length - 2] : null;
    const previousId = previousEntry?.id ?? fingerprint;
    const result = compareFingerprints(previousId, fingerprint);
    setComparison({
      ...result,
      previousId,
      currentId: fingerprint,
      comparedAgainstSelf: previousEntry === null,
    });
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          ThumbmarkJS Device Fingerprint
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          100% client-side. No server, no API routes, no IP, no cookies, no
          storage — identification relies only on browser/device characteristics.
        </p>
      </header>

      {/* Error state */}
      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <span className="font-semibold">Error:</span> {error}
        </div>
      )}

      {/* Device ID card */}
      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Device ID
        </h2>
        {loading && !fingerprint ? (
          <FingerprintSkeleton />
        ) : (
          <p className="break-all font-mono text-sm text-emerald-600 dark:text-emerald-400">
            {fingerprint ?? "—"}
          </p>
        )}
      </section>

      {/* Device info grid */}
      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Device Info
        </h2>
        {loading && !deviceInfo ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800"
              />
            ))}
          </div>
        ) : (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            <InfoRow label="Browser Name" value={deviceInfo?.browserName} />
            <InfoRow label="Browser Version" value={deviceInfo?.browserVersion} />
            <InfoRow label="Platform" value={deviceInfo?.platform} />
            <InfoRow label="Language" value={deviceInfo?.language} />
            <InfoRow label="Timezone" value={deviceInfo?.timezone} />
            <InfoRow
              label="Screen Resolution"
              value={deviceInfo?.screenResolution}
            />
          </dl>
        )}
      </section>

      {/* Actions */}
      <div className="mb-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
        >
          {loading && <Spinner />}
          Generate Fingerprint
        </button>
        <button
          type="button"
          onClick={handleCompare}
          disabled={loading || !fingerprint}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          Compare Current Session
        </button>
      </div>

      {/* Comparison result */}
      {comparison && (
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Comparison
          </h2>

          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600 dark:text-slate-400">
              Match:
            </span>
            <span
              className={
                comparison.exactMatch
                  ? "rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
              }
            >
              {comparison.exactMatch ? "Yes" : "No"}
            </span>
          </div>

          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">
                Similarity Score
              </span>
              <span className="font-semibold tabular-nums">
                {comparison.similarityScore}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={
                  "h-full rounded-full transition-all " +
                  (comparison.exactMatch ? "bg-emerald-500" : "bg-amber-500")
                }
                style={{ width: `${comparison.similarityScore}%` }}
              />
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {comparison.comparedAgainstSelf
              ? "Only one fingerprint recorded this session — compared against itself. Click “Generate Fingerprint” again to record a second one, then compare."
              : "Compared the latest fingerprint against the previous one generated during this page session. On the same device the fingerprint is deterministic, so an exact match is expected."}
          </p>
        </section>
      )}

      {/* Session history */}
      {history.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Session History ({history.length})
          </h2>
          <ul className="space-y-2">
            {[...history].reverse().map((entry) => (
              <li
                key={entry.seq}
                className="flex items-center gap-3 font-mono text-xs text-slate-600 dark:text-slate-400"
              >
                <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-slate-500 dark:bg-slate-800">
                  #{entry.seq}
                </span>
                <span className="break-all">{entry.id}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

/* ── Small presentational helpers ─────────────────────────────────────── */

function InfoRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{value ?? "—"}</dd>
    </div>
  );
}

function FingerprintSkeleton() {
  return (
    <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
  );
}

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}
