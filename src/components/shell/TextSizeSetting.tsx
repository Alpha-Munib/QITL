"use client";

import { useEffect, useState } from "react";

const KEY = "qitl-text-size";
const SIZES = ["standard", "large", "larger"] as const;
type TextSize = (typeof SIZES)[number];

const LABELS: Record<string, { label: string; standard: string; large: string; larger: string }> = {
  en: { label: "Text size", standard: "Standard text", large: "Large text", larger: "Larger text" },
  ar: { label: "حجم النص", standard: "نص عادي", large: "نص كبير", larger: "نص أكبر" },
  ur: { label: "متن کا سائز", standard: "معیاری متن", large: "بڑا متن", larger: "اور بڑا متن" },
};

/**
 * Accessibility: reading text size, persisted on this device and applied through
 * html[data-text-size] (see components.css). Qur'an Arabic has its own finer control in the reader.
 */
export function TextSizeSetting({ locale = "en" }: { locale?: string }) {
  const t = LABELS[locale] ?? LABELS.en!;
  const [size, setSize] = useState<TextSize>("standard");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY);
      if (stored && (SIZES as readonly string[]).includes(stored)) {
        setSize(stored as TextSize);
        document.documentElement.dataset.textSize = stored;
      }
    } catch {
      // storage unavailable: standard size stands
    }
  }, []);

  const choose = (next: TextSize) => {
    setSize(next);
    document.documentElement.dataset.textSize = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // ignore
    }
  };

  return (
    <div role="group" aria-label={t.label} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <span className="zq-eyebrow">{t.label}</span>
      {SIZES.map((option, index) => (
        <button
          key={option}
          type="button"
          className="zq-btn zq-btn-quiet zq-btn-sm"
          aria-pressed={size === option}
          aria-label={t[option]}
          onClick={() => choose(option)}
          style={{ fontSize: 13 + index * 3 }}
        >
          A
        </button>
      ))}
    </div>
  );
}
