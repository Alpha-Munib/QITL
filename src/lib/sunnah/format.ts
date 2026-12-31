import type { HadithLanguage, SunnahGrade, SunnahHadithRecord } from "./types";

/**
 * Pure display helpers for Sunnah.com responses. They never invent content: a missing title,
 * body or grading stays missing, and gradings are shown exactly as the provider records them,
 * each with its named grader. A collection name is never treated as a grade (CLAUDE.md rule 4).
 */

export function pickLanguage<T extends { lang?: string }>(
  entries: T[] | undefined,
  preferred: string[],
): T | undefined {
  if (!entries?.length) return undefined;
  for (const lang of preferred) {
    const match = entries.find((entry) => entry.lang === lang);
    if (match) return match;
  }
  return entries[0];
}

/** Interface locale -> provider language preference. Urdu hadith text is not assumed to exist. */
export function languagePreference(locale: string): string[] {
  if (locale === "ar") return ["ar", "en"];
  return ["en", "ar"];
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/**
 * Provider bodies contain HTML markup. QITL renders them as plain text paragraphs instead of
 * injecting provider HTML into the page, so no provider markup or script can reach the DOM.
 */
export function htmlToParagraphs(html: string | undefined): string[] {
  if (!html?.trim()) return [];
  const withBreaks = html
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\/\s*(p|div|li|tr|h[1-6])\s*>/gi, "\n\n")
    .replace(/<[^>]*>/g, "");
  const decoded = withBreaks.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[entity.toLowerCase()] ?? whole;
  });
  return decoded
    .split(/\n{2,}/)
    .map((paragraph) =>
      paragraph
        .replace(/[ \t]+/g, " ")
        .replace(/\n+/g, " ")
        .trim(),
    )
    .filter(Boolean);
}

export interface RecordedGrade {
  grader: string;
  grade: string;
}

/** Every grading the provider records, deduplicated across language blocks, grader required. */
export function recordedGrades(record: SunnahHadithRecord): RecordedGrade[] {
  const seen = new Map<string, RecordedGrade>();
  for (const language of record.hadith ?? []) {
    for (const entry of language.grades ?? []) {
      const grader = entry.graded_by?.trim();
      const grade = entry.grade?.trim();
      if (!grader || grader.length < 2 || !grade) continue;
      const key = `${grader.toLowerCase()}|${grade.toLowerCase()}`;
      if (!seen.has(key)) seen.set(key, { grader, grade });
    }
  }
  return [...seen.values()];
}

export function gradesDiffer(grades: RecordedGrade[]): boolean {
  return new Set(grades.map((g) => g.grade.toLowerCase())).size > 1;
}

/** Canonical provider page for a narration, e.g. https://sunnah.com/bukhari:1 */
export function sunnahSourceUrl(record: Pick<SunnahHadithRecord, "collection" | "hadithNumber">): string | null {
  const collection = record.collection?.trim();
  const number = record.hadithNumber?.trim();
  if (!collection || !number) return null;
  return `https://sunnah.com/${encodeURIComponent(collection)}:${encodeURIComponent(number)}`;
}

export function hadithLanguages(record: SunnahHadithRecord): HadithLanguage[] {
  return (record.hadith ?? []).filter((entry) => entry.body?.trim());
}

export type { SunnahGrade };
