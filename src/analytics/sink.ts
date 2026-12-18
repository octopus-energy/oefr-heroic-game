import { inject, track } from "@vercel/analytics";
import type { AnalyticsEvents, EventName } from "./events";

// The one place that knows where events go. Switching to another service means
// rewriting this file only.

export type Sink = <E extends EventName>(name: E, props: AnalyticsEvents[E]) => void;

/** `log`: dev builds print events instead of sending them. `off`: `?notrack`. */
export type AnalyticsMode = "send" | "log" | "off";

type Send = (name: string, props: Record<string, string | number | boolean>) => void;

export function analyticsMode(): AnalyticsMode {
  if (new URLSearchParams(window.location.search).has("notrack")) return "off";
  return import.meta.env.DEV ? "log" : "send";
}

export function createSink(mode: AnalyticsMode, send: Send = track): Sink {
  return (name, props) => {
    if (mode === "send") send(name, props);
    else if (mode === "log") console.debug("[analytics]", name, props);
  };
}

let injected = false;

/** Page views, once per page; only in production, where the Vercel script exists. */
export function startPageViews(): void {
  if (injected || analyticsMode() !== "send") return;
  injected = true;
  inject({ mode: "production" });
}
