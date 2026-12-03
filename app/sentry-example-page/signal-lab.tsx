"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type ConnectionState =
  | "checking"
  | "connected"
  | "unreachable"
  | "not-configured"
  | "inactive"
  | "unknown";

type Activity = {
  id: string;
  title: string;
  detail: string;
  time: string;
  kind: "error" | "warning" | "server";
  state: "confirmed" | "triggered" | "unconfirmed" | "failed";
};

const connectionLabels: Record<ConnectionState, string> = {
  checking: "Checking connection",
  connected: "Connected",
  unreachable: "Sentry unreachable",
  "not-configured": "DSN not configured",
  inactive: "SDK not active",
  unknown: "Connection unknown",
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}

function formatTime(date: Date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function Page() {
  const [connection, setConnection] = useState<ConnectionState>("checking");
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [activities, setActivities] = useState<Activity[]>([]);

  const checkConnectivity = useCallback(async () => {
    setIsChecking(true);
    setConnection("checking");

    try {
      const result = await Sentry.diagnoseSdkConnectivity();
      if (result === "sentry-unreachable") {
        setConnection("unreachable");
      } else if (result === "no-dsn-configured") {
        setConnection("not-configured");
      } else if (result === "no-client-active") {
        setConnection("inactive");
      } else {
        setConnection("connected");
      }
      setCheckedAt(formatTime(new Date()));
    } catch (error) {
      setConnection("unknown");
      setCheckedAt(formatTime(new Date()));
      setActivities((current) => {
        const activity: Activity = {
          id: `connectivity-${Date.now()}`,
          title: "Connection check failed",
          detail: getErrorMessage(error),
          time: formatTime(new Date()),
          kind: "warning",
          state: "failed",
        };
        return [activity, ...current].slice(0, 4);
      });
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    Sentry.logger.info("Sentry Signal Lab opened");
    void checkConnectivity();
  }, [checkConnectivity]);

  const addActivity = (activity: Omit<Activity, "id" | "time">) => {
    setActivities((current) => [
      {
        ...activity,
        id: `${Date.now()}-${Math.random()}`,
        time: formatTime(new Date()),
      },
      ...current,
    ].slice(0, 4));
  };

  const sendFrontendTest = async () => {
    setIsSending(true);
    try {
      const eventId = await Sentry.startSpan(
        {
          name: "Signal Lab / frontend exception",
          op: "ui.action",
        },
        () => {
          Sentry.logger.info("Frontend exception test requested");
          const error = new Error("Intentional frontend test from Sentry Signal Lab");
          error.name = "SentrySignalLabTestError";
          return Sentry.captureException(error, {
            tags: {
              source: "sentry-signal-lab",
              test_type: "frontend-exception",
            },
          });
        },
      );
      const delivered = await Sentry.flush(2000);

      addActivity({
        title: "Frontend exception test",
        detail: delivered
          ? `Event ${eventId.slice(0, 8)} was sent to Sentry.`
          : `Event ${eventId.slice(0, 8)} was queued; delivery could not be confirmed.`,
        kind: "error",
        state: delivered ? "confirmed" : "unconfirmed",
      });
    } catch (error) {
      addActivity({
        title: "Frontend exception test failed",
        detail: getErrorMessage(error),
        kind: "warning",
        state: "failed",
      });
    } finally {
      setIsSending(false);
    }
  };

  const sendServerTest = async () => {
    setIsSending(true);
    try {
      const response = await Sentry.startSpan(
        {
          name: "Signal Lab / server exception",
          op: "http.client",
        },
        () => fetch("/api/sentry-example-api", { cache: "no-store" }),
      );

      if (response.status >= 500) {
        addActivity({
          title: "Server exception test triggered",
          detail: `The test route returned HTTP ${response.status}. Its controlled exception should appear in Sentry Issues.`,
          kind: "server",
          state: "triggered",
        });
      } else {
        addActivity({
          title: "Server test returned an unexpected response",
          detail: `The test route returned HTTP ${response.status}; no server exception was confirmed.`,
          kind: "warning",
          state: "unconfirmed",
        });
      }
    } catch (error) {
      addActivity({
        title: "Server exception test failed",
        detail: getErrorMessage(error),
        kind: "warning",
        state: "failed",
      });
    } finally {
      setIsSending(false);
    }
  };

  const connectionTone =
    connection === "connected"
      ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
      : connection === "checking"
        ? "border-sky-300/20 bg-sky-300/10 text-sky-100"
        : "border-rose-300/20 bg-rose-300/10 text-rose-100";

  return (
    <div role="main" className="relative min-h-screen overflow-hidden px-4 pb-16 pt-6 text-[var(--foreground)] sm:px-6 sm:pt-8 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] bg-[radial-gradient(ellipse_at_50%_0%,rgba(96,65,255,0.18),transparent_65%)]"
        />

        <div className="mx-auto max-w-7xl">
          <header className="flex items-center justify-between gap-4">
            <Link href="/" className="group inline-flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-violet-300 shadow-lg shadow-violet-950/30">
                <svg viewBox="0 0 40 40" className="h-6 w-6" fill="currentColor" aria-hidden="true">
                  <path d="M21.85 2.995a3.698 3.698 0 0 1 1.353 1.354l16.303 28.278a3.703 3.703 0 0 1-1.354 5.053 3.694 3.694 0 0 1-1.848.496h-3.828a31.149 31.149 0 0 0 0-3.09h3.815a.61.61 0 0 0 .537-.917L20.523 5.893a.61.61 0 0 0-1.057 0l-3.739 6.494a28.948 28.948 0 0 1 9.63 10.453 28.988 28.988 0 0 1 3.499 13.78v1.542h-9.852v-1.544a19.106 19.106 0 0 0-2.182-8.85 19.08 19.08 0 0 0-6.032-6.829l-1.85 3.208a15.377 15.377 0 0 1 6.382 12.484v1.542H3.696A3.694 3.694 0 0 1 0 34.473c0-.648.17-1.286.494-1.849l2.33-4.074a8.562 8.562 0 0 1 2.689 1.536L3.158 34.17a.611.611 0 0 0 .538.917h8.448a12.481 12.481 0 0 0-6.037-9.09l-1.344-.772 4.908-8.545 1.344.77a22.16 22.16 0 0 1 7.705 7.444 22.193 22.193 0 0 1 3.316 10.193h3.699a25.892 25.892 0 0 0-3.811-12.033 25.856 25.856 0 0 0-9.046-8.796l-1.344-.772 5.269-9.136a3.698 3.698 0 0 1 3.2-1.849c.648 0 1.285.17 1.847.495Z" />
                </svg>
              </span>
              <span>
                <span className="block text-sm font-semibold tracking-wide">IMAHA7</span>
                <span className="block text-xs text-[var(--muted)]">Signal Lab</span>
              </span>
            </Link>

            <div className="flex items-center gap-3">
              <a
                href="https://imaha7.sentry.io/issues/?project=4512529754292224"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-2 rounded-full border border-[var(--surface-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:border-violet-300/40 hover:bg-white/[0.06] sm:inline-flex"
              >
                Open Sentry Issues
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
                  <path d="M4.5 11.5 11.5 4.5M5 4.5h6.5V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
              <Link
                href="/"
                className="rounded-full border border-[var(--surface-border)] px-4 py-2 text-sm text-[var(--muted)] transition hover:border-white/20 hover:text-white"
              >
                Back to portfolio
              </Link>
            </div>
          </header>

          <section className="grid gap-10 pb-10 pt-16 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end lg:gap-16 lg:pb-14">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-200">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-300 shadow-[0_0_12px_rgba(196,181,253,0.9)]" />
                Application observability
              </div>
              <h1 className="max-w-3xl text-4xl font-semibold leading-[1.05] tracking-[-0.055em] sm:text-5xl lg:text-6xl">
                Catch the edge case
                <span className="block bg-gradient-to-r from-violet-300 via-fuchsia-200 to-sky-200 bg-clip-text text-transparent">
                  before users do.
                </span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-[var(--muted)] sm:text-lg">
                A small observability console for this app. Verify the Sentry
                pipeline, send safe test signals, and jump straight to the
                resulting issue.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface)] p-4 shadow-xl shadow-black/10 backdrop-blur-xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.15em] text-[var(--muted)]">
                    Browser ingest
                  </p>
                  <p className="mt-2 text-lg font-semibold">
                    {connectionLabels[connection]}
                  </p>
                </div>
                <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium ${connectionTone}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${connection === "connected" ? "bg-emerald-300" : connection === "checking" ? "animate-pulse bg-sky-200" : "bg-rose-200"}`} />
                  {connection === "connected" ? "Healthy" : connection === "checking" ? "Checking" : "Needs attention"}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[var(--surface-border)] pt-3">
                <span className="text-xs text-[var(--muted)]">
                  {checkedAt ? `Last checked ${checkedAt}` : "Checking SDK connectivity"}
                </span>
                <button
                  type="button"
                  onClick={() => void checkConnectivity()}
                  disabled={isChecking}
                  className="rounded-lg px-2 py-1 text-xs font-medium text-violet-200 transition hover:bg-violet-300/10 disabled:cursor-wait disabled:opacity-50"
                >
                  {isChecking ? "Checking…" : "Recheck"}
                </button>
              </div>
            </div>
          </section>

          {connection !== "connected" && connection !== "checking" && (
            <div role="status" className="mb-6 flex flex-col gap-3 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-100 sm:flex-row sm:items-center sm:justify-between">
              <p>
                {connection === "unreachable"
                  ? "Sentry could not be reached from this browser. Check network access or browser privacy extensions."
                  : connection === "not-configured"
                    ? "This browser SDK has no Sentry DSN configured."
                    : connection === "inactive"
                      ? "No active Sentry client was found. Check the client instrumentation setup."
                      : "The connectivity check failed. Review the activity log for details, then try again."}
              </p>
              <button
                type="button"
                onClick={() => void checkConnectivity()}
                className="shrink-0 self-start rounded-lg border border-rose-200/20 px-3 py-1.5 text-xs font-medium transition hover:bg-rose-100/10 sm:self-auto"
              >
                Retry check
              </button>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(19rem,0.8fr)]">
            <section aria-labelledby="signals-heading" className="rounded-3xl border border-[var(--surface-border)] bg-[var(--surface)] p-5 shadow-2xl shadow-black/10 backdrop-blur-xl sm:p-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">Signal controls</p>
                  <h2 id="signals-heading" className="mt-2 text-2xl font-semibold tracking-tight">Test your detection path</h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--muted)]">
                    These actions create intentional test telemetry. They do not
                    represent real customer issues.
                  </p>
                </div>
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-black/10 px-3 py-1.5 text-xs text-[var(--muted)]">
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-emerald-300" fill="none" aria-hidden="true">
                    <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Safe, on-demand tests
                </span>
              </div>

              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void sendFrontendTest()}
                  disabled={isSending}
                  className="group flex min-h-40 flex-col items-start justify-between rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-300/[0.12] to-transparent p-5 text-left transition hover:border-violet-200/40 hover:from-violet-300/[0.18] disabled:cursor-wait disabled:opacity-60"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-200/20 bg-violet-200/10 text-violet-200">
                    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                      <path d="M10 2.5 17 6.25v7.5L10 17.5l-7-3.75v-7.5L10 2.5Z" stroke="currentColor" strokeWidth="1.4" />
                      <path d="M10 7v3.5m0 2.5h.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span className="mt-5 block">
                    <span className="block font-semibold text-[var(--foreground)]">
                      Send frontend test
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[var(--muted)]">
                      Capture a handled exception and attach a trace.
                    </span>
                  </span>
                  <span className="sr-only">{isSending ? "Sending test signal" : ""}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void sendServerTest()}
                  disabled={isSending}
                  className="group flex min-h-40 flex-col items-start justify-between rounded-2xl border border-sky-300/15 bg-gradient-to-br from-sky-300/[0.1] to-transparent p-5 text-left transition hover:border-sky-200/35 hover:from-sky-300/[0.16] disabled:cursor-wait disabled:opacity-60"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/20 bg-sky-200/10 text-sky-200">
                    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                      <rect x="3" y="3" width="14" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
                      <rect x="3" y="12" width="14" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
                      <path d="M6 5.5h.01M6 14.5h.01M9 5.5h5M9 14.5h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span className="mt-5 block">
                    <span className="block font-semibold text-[var(--foreground)]">
                      Run server test
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[var(--muted)]">
                      Trigger the controlled API exception and trace its request.
                    </span>
                  </span>
                  <span className="sr-only">{isSending ? "Sending test signal" : ""}</span>
                </button>
              </div>

              <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[var(--surface-border)] bg-black/[0.12] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium">Where do test events go?</p>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                    Review captured issues and traces in the linked Sentry project.
                  </p>
                </div>
                <a
                  href="https://imaha7.sentry.io/issues/?project=4512529754292224"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-violet-200"
                >
                  View issues
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
                    <path d="M4.5 11.5 11.5 4.5M5 4.5h6.5V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              </div>
            </section>

            <aside aria-labelledby="activity-heading" className="rounded-3xl border border-[var(--surface-border)] bg-[var(--surface)] p-5 shadow-2xl shadow-black/10 backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">Local session</p>
                  <h2 id="activity-heading" className="mt-2 text-xl font-semibold tracking-tight">Test activity</h2>
                </div>
                <span className="rounded-lg border border-[var(--surface-border)] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">This visit</span>
              </div>

              {activities.length === 0 ? (
                <div className="mt-6 flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--surface-border)] px-5 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.04] text-[var(--muted)]">
                    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                      <path d="M10 3v7l4 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                      <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                  </span>
                  <p className="mt-4 text-sm font-medium">No tests run yet</p>
                  <p className="mt-1 max-w-52 text-xs leading-5 text-[var(--muted)]">
                    Run a signal test to see its local result here.
                  </p>
                </div>
              ) : (
                <ol aria-live="polite" className="mt-5 space-y-3">
                  {activities.map((activity) => (
                    <li key={activity.id} className="flex gap-3 rounded-xl border border-[var(--surface-border)] bg-black/[0.1] p-3">
                      <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${activity.state === "failed" ? "bg-rose-300/10 text-rose-200" : activity.kind === "error" ? "bg-violet-300/10 text-violet-200" : activity.kind === "server" ? "bg-sky-300/10 text-sky-200" : "bg-amber-300/10 text-amber-200"}`}>
                        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                          <path d="M8 2 14 13H2L8 2Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
                          <path d="M8 6v3m0 2h.01" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                        </svg>
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold leading-5">{activity.title}</p>
                          <time className="shrink-0 pt-0.5 text-[10px] text-[var(--muted)]">{activity.time}</time>
                        </div>
                        <p className="mt-1 break-words text-[11px] leading-5 text-[var(--muted)]">{activity.detail}</p>
                        <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${activity.state === "confirmed" ? "bg-emerald-300/10 text-emerald-200" : activity.state === "triggered" ? "bg-sky-300/10 text-sky-200" : activity.state === "failed" ? "bg-rose-300/10 text-rose-200" : "bg-amber-300/10 text-amber-200"}`}>
                          {activity.state === "confirmed" ? "Delivery confirmed" : activity.state === "triggered" ? "Route triggered" : activity.state === "failed" ? "Check failed" : "Not confirmed"}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              <p className="mt-4 text-[11px] leading-5 text-[var(--muted)]">
                This activity is kept in page state only. It is not an issue feed from Sentry.
              </p>
            </aside>
          </div>

          <section aria-labelledby="coverage-heading" className="mt-5 rounded-3xl border border-[var(--surface-border)] bg-[var(--surface)] p-5 shadow-xl shadow-black/5 backdrop-blur-xl sm:p-7">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">Configured signals</p>
                <h2 id="coverage-heading" className="mt-2 text-xl font-semibold tracking-tight">What this app watches</h2>
              </div>
              <p className="text-xs text-[var(--muted)]">Based on the current Sentry SDK configuration</p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  title: "Frontend errors",
                  detail: "Browser exceptions and route transitions",
                  value: "Enabled",
                  color: "text-violet-200",
                },
                {
                  title: "Server errors",
                  detail: "Next.js request and runtime exceptions",
                  value: "Enabled",
                  color: "text-sky-200",
                },
                {
                  title: "Performance traces",
                  detail: "Client, server, and edge tracing sampled at 100%",
                  value: "100% sample",
                  color: "text-emerald-200",
                },
                {
                  title: "Session replay",
                  detail: "10% of sessions; all sampled error sessions",
                  value: "On errors",
                  color: "text-amber-200",
                },
              ].map((item) => (
                <article key={item.title} className="rounded-2xl border border-[var(--surface-border)] bg-black/[0.08] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <span className={`text-[10px] font-semibold uppercase tracking-wide ${item.color}`}>{item.value}</span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{item.detail}</p>
                </article>
              ))}
            </div>
          </section>

          <footer className="flex flex-col gap-2 py-8 text-xs text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between">
            <p>Signal Lab · Imaha7 application observability</p>
            <a
              href="https://docs.sentry.io/platforms/javascript/guides/nextjs/"
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit transition hover:text-[var(--foreground)]"
            >
              Sentry for Next.js documentation ↗
            </a>
          </footer>
        </div>
      </div>
  );
}
