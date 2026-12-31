import { describe, expect, test } from "vitest";
import { isInternalNote, linkClaimMarkers, stripInternalNotes } from "@/lib/stories/draft-preview";
import { prophetStrings } from "@/lib/i18n/modules/prophets";

/**
 * Internal production notes must never render on public pages (live mobile audit, Appendix B6):
 * translator notes, "hadith to add later", drafting reminders and claim codes (c1/c2) are stripped
 * or replaced before rendering, while genuine uncertainty about sources is kept.
 */
describe("internal notes never render publicly", () => {
  test("production-process paragraphs are stripped, real content is kept", () => {
    const md = [
      "FIXTURE opening paragraph about the story.",
      "Translator note: check this rendering against the Arabic.",
      "Hadith to add later once the grading is pinned.",
      "Summary being drafted — read the ayat below.",
      "TODO: ask the reviewer about the place name.",
      "The sources do not establish the exact year, so no date is given.",
    ].join("\n\n");
    const out = stripInternalNotes(md);
    expect(out).toContain("FIXTURE opening paragraph");
    expect(out).toContain("sources do not establish");
    expect(out).not.toMatch(/translator note|hadith to add|being drafted|TODO/i);
  });

  test("claim codes become dagger evidence links, never visible codes", () => {
    const out = linkClaimMarkers("He went [c2]. Two claims [c1, c3].", "fixture");
    expect(out).toContain("[†](#claim-fixture-c2)");
    expect(out).not.toMatch(/\[c\d+\]/);
    expect(out).not.toContain("c1]");
  });

  test("isInternalNote recognises the audit examples", () => {
    for (const note of [
      "Translator's note: prefer the other reading",
      "Hadith to add later",
      "Summary being drafted",
      "Internal note for the editor",
    ]) {
      expect(isInternalNote(note)).toBe(true);
    }
    expect(isInternalNote("The place is not established by the sources.")).toBe(false);
  });

  test("prophet outline copy carries no drafting language in any locale", () => {
    for (const locale of ["en", "ar", "ur"]) {
      expect(prophetStrings(locale).summaryDrafting).not.toMatch(/draft|being written|قيد الكتابة|تیار ہو رہا/i);
    }
  });
});
