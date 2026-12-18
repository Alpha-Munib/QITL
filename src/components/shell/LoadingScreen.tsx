"use client";

import { Mark } from "@/components/shell/Logo";
import { uiStrings } from "@/lib/i18n/modules/ui";
import { useLocale } from "@/lib/i18n/useLocale";

/** Shown while a page streams in: a compact status, never a full-screen splash. */
export function LoadingScreen() {
  return (
    <div className="qitl-loading" role="status" aria-live="polite">
      <Mark size={28} label="QITL" />
      <span className="sr-only">{uiStrings(useLocale()).shell.loading}</span>
    </div>
  );
}
