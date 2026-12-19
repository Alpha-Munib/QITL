"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { searchStrings } from "@/lib/i18n/modules/search";

const KEY = "qitl-recent-searches";
const MAX = 6;

/**
 * Recent searches, kept only on this device (localStorage, never sent anywhere). The current query
 * is remembered when the search page renders with one; with no query, the list is offered as chips.
 */
export function RecentSearches({ locale, query }: { locale: string; query: string }) {
  const t = searchStrings(locale);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
      const list = Array.isArray(stored) ? stored.filter((x): x is string => typeof x === "string") : [];
      const next = query ? [query, ...list.filter((x) => x.toLowerCase() !== query.toLowerCase())].slice(0, MAX) : list;
      if (query) localStorage.setItem(KEY, JSON.stringify(next));
      setRecent(next.filter((x) => x !== query));
    } catch {
      // storage unavailable: recent searches simply do not appear
    }
  }, [query]);

  if (!recent.length) return null;
  return (
    <nav aria-label={t.recentTitle} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <span className="zq-eyebrow">{t.recentTitle}</span>
      {recent.map((item) => (
        <Link key={item} className="zq-pill" href={`/search?q=${encodeURIComponent(item)}`}>
          {item}
        </Link>
      ))}
      <button
        type="button"
        className="zq-btn zq-btn-quiet zq-btn-sm"
        onClick={() => {
          try {
            localStorage.removeItem(KEY);
          } catch {
            // ignore
          }
          setRecent([]);
        }}
      >
        {t.recentClear}
      </button>
    </nav>
  );
}
