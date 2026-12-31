import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { HadithRecordCard, LibraryNotConfigured } from "@/components/hadith-library/Library";
import { BottomNav } from "@/components/shell/BottomNav";
import { FiveDoors, fiveDoors } from "@/components/shell/FiveDoors";
import { getDict } from "@/lib/i18n";
import type { SunnahHadithRecord } from "@/lib/sunnah/types";

vi.mock("next/navigation", () => ({
  usePathname: () => "/hadith/library",
  useParams: () => ({ locale: "en" }),
}));

/**
 * Hadith Library components. Fixture records only: invented FIXTURE bodies and graders, never real
 * hadith text or gradings. The rules under test: grading only from provider data with a named
 * grader, attribution with a canonical source link, Arabic marked RTL, honest not-configured state.
 */

const fixture: SunnahHadithRecord = {
  collection: "fixture",
  bookNumber: "1",
  chapterId: "2",
  hadithNumber: "7",
  hadith: [
    {
      lang: "en",
      chapterTitle: "FIXTURE chapter",
      body: "<p>FIXTURE-EN body</p>",
      grades: [
        { graded_by: "Fixture Scholar A", grade: "Sahih" },
        { graded_by: "Fixture Scholar B", grade: "Hasan" },
      ],
    },
    { lang: "ar", body: "<p>FIXTURE-AR body</p>", grades: [] },
  ],
};

describe("hadith library card", () => {
  test("shows text, every recorded grading with its grader, disagreement and attribution", () => {
    const { container } = render(
      <HadithRecordCard locale="en" record={fixture} readerHref="/hadith/library/fixture/7" />,
    );
    expect(screen.getByText("FIXTURE-EN body")).toBeInTheDocument();
    expect(screen.getByText("FIXTURE-AR body")).toBeInTheDocument();
    expect(container.querySelector('[lang="ar"][dir="rtl"]')).not.toBeNull();
    expect(screen.getByText(/Fixture Scholar A/)).toBeInTheDocument();
    expect(screen.getByText(/Fixture Scholar B/)).toBeInTheDocument();
    expect(screen.getByText(/Graded differently by other scholars/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View on Sunnah.com" })).toHaveAttribute(
      "href",
      "https://sunnah.com/fixture:7",
    );
    expect(screen.getByText(/Hadith text and gradings: Sunnah\.com API/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read this narration" })).toHaveAttribute(
      "href",
      "/hadith/library/fixture/7",
    );
  });

  test("no recorded grading is stated plainly; the collection is never shown as a grade", () => {
    const ungraded: SunnahHadithRecord = {
      collection: "fixture",
      hadithNumber: "8",
      hadith: [{ lang: "en", body: "<p>FIXTURE-EN ungraded</p>", grades: [{ grade: "Sahih" }] }],
    };
    render(<HadithRecordCard locale="en" record={ungraded} />);
    expect(screen.getByText(/Grade not recorded by the source/)).toBeInTheDocument();
    expect(screen.queryByText(/Fixture Scholar/)).toBeNull();
  });

  test("not-configured state explains the licence position and shows no hadith text", () => {
    render(<LibraryNotConfigured locale="en" />);
    expect(screen.getByText("The Library is not connected yet")).toBeInTheDocument();
    expect(screen.getByText(/Licence terms pending/)).toBeInTheDocument();
    expect(screen.getByText(/no hadith text is shown rather than an unverified copy/)).toBeInTheDocument();
  });
});

describe("five doors and bottom navigation", () => {
  test("the five doors are Qur'an, Hadith, Stories & Timeline, Learn, Search & My Library", () => {
    expect(fiveDoors("en").map((door) => door.href)).toEqual(["/quran", "/hadith", "/timeline", "/learn", "/search"]);
    render(<FiveDoors locale="en" />);
    for (const label of ["Qur'an", "Hadith", "Stories & Timeline", "Learn", "Search & My Library"]) {
      expect(screen.getAllByRole("link", { name: new RegExp(label.replace(/[&']/g, ".")) }).length).toBeGreaterThan(0);
    }
    expect(screen.getByText("Continue learning")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open My Library" })).toHaveAttribute("href", "/account");
  });

  test("bottom bar: Home, Quran, Hadith, Stories, Explore; Hadith marked current in the Library", () => {
    const { t } = getDict("en");
    render(<BottomNav locale="en" labels={t.bottom} explore={[{ href: "/atlas", label: "Atlas" }]} />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    for (const name of ["Home", "Quran", "Hadith", "Stories"]) {
      expect(screen.getByRole("link", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Explore" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hadith" })).toHaveAttribute("aria-current", "page");
    expect(nav.querySelectorAll(".qb-item")).toHaveLength(5);
    expect(nav.textContent?.trim()).toBe("");
    expect(screen.getByRole("link", { name: "Quran" })).toHaveAttribute("title", "Quran");
    expect(screen.getByRole("button", { name: "Explore" })).toHaveAttribute("title", "Explore");
  });
});
