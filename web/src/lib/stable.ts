"use client";
import { useState } from "react";
/** Makes a costly value again only when something in the list changed, not on every update of the screen. */
export function useStable<T>(on: unknown[], make: () => T): T {
  const [kept, keep] = useState<{ on: unknown[]; value: T } | null>(null); if (kept && kept.on.length === on.length && on.every((x, i) => Object.is(x, kept.on[i]))) return kept.value;
  const next = { on, value: make() }; keep(next); return next.value;
}
