import "server-only";
import { getSunnahClient, type SunnahClient } from "./client";

/**
 * Page-level loading for the Hadith Library: a missing key and a provider failure are designed
 * states, never a crash and never filled with invented or cached text.
 */
export type SunnahLoad<T> = { state: "ok"; data: T } | { state: "not-configured" } | { state: "error" };

export async function loadSunnah<T>(run: (client: SunnahClient) => Promise<T>): Promise<SunnahLoad<T>> {
  const client = getSunnahClient();
  if (!client) return { state: "not-configured" };
  try {
    return { state: "ok", data: await run(client) };
  } catch {
    // Deliberately no logging of provider bodies or credentials; the page shows the error state.
    return { state: "error" };
  }
}

/** A safe 1-based page number from a query string; anything else is page 1. */
export function pageParam(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
}
