import Link from "next/link";
import { EvidenceLabel } from "@/components/ui/evidence";
import { EmptyState } from "@/components/ui/misc";
import { hadithLibraryStrings } from "@/lib/i18n/modules/hadithLibrary";
import {
  gradesDiffer,
  hadithLanguages,
  htmlToParagraphs,
  languagePreference,
  recordedGrades,
  sunnahSourceUrl,
} from "@/lib/sunnah/format";
import type { SunnahHadithRecord } from "@/lib/sunnah/types";

/**
 * Hadith Library presentation. Everything shown comes from the Sunnah.com API response for this
 * request: text, chapter titles and gradings are the provider's, attributed and linked. When the
 * provider records no grading, the card says so — a collection name is never shown as a grade.
 */

export function BrowseOnlyNotice({ locale }: { locale: string }) {
  const t = hadithLibraryStrings(locale);
  return (
    <section className="pp-card" aria-labelledby="browse-only-h">
      <h3 id="browse-only-h">
        <EvidenceLabel kind="scholar">{t.browseOnly}</EvidenceLabel>
      </h3>
      <p className="zq-meta" style={{ margin: 0 }}>
        {t.browseOnlyNote}
      </p>
    </section>
  );
}

export function LibraryNotConfigured({ locale }: { locale: string }) {
  const t = hadithLibraryStrings(locale);
  return (
    <EmptyState label={<EvidenceLabel kind="unknown">{t.licencePending}</EvidenceLabel>} title={t.notConfiguredTitle}>
      <p>{t.notConfiguredBody}</p>
    </EmptyState>
  );
}

export function LibraryError({ locale, retryHref }: { locale: string; retryHref: string }) {
  const t = hadithLibraryStrings(locale);
  return (
    <EmptyState label={<EvidenceLabel kind="unknown">{t.source}: Sunnah.com</EvidenceLabel>} title={t.errorTitle}>
      <p>{t.errorBody}</p>
      <p>
        <Link href={retryHref}>{t.retry}</Link>
      </p>
    </EmptyState>
  );
}

export function SunnahAttribution({ locale, record }: { locale: string; record?: SunnahHadithRecord }) {
  const t = hadithLibraryStrings(locale);
  const url = record ? sunnahSourceUrl(record) : null;
  return (
    <p className="zq-licence" style={{ margin: 0 }}>
      {t.attribution}{" "}
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          {t.viewOnSunnah}
        </a>
      ) : (
        <a href="https://sunnah.com" target="_blank" rel="noreferrer">
          {t.viewOnSunnah}
        </a>
      )}
    </p>
  );
}

export function GradeList({ locale, record }: { locale: string; record: SunnahHadithRecord }) {
  const t = hadithLibraryStrings(locale);
  const grades = recordedGrades(record);
  if (!grades.length) {
    return (
      <p className="zq-meta" style={{ margin: 0 }}>
        <EvidenceLabel kind="unknown">{t.gradeNotRecorded}</EvidenceLabel>
      </p>
    );
  }
  return (
    <div>
      <p className="zq-eyebrow">{t.grading}</p>
      <ul className="zq-gradings" style={{ margin: "6px 0 0" }}>
        {grades.map((g) => (
          <li key={`${g.grader}-${g.grade}`}>
            <b>{g.grader}</b>: {g.grade}
          </li>
        ))}
      </ul>
      {gradesDiffer(grades) ? (
        <p className="zq-meta" style={{ marginTop: 6 }}>
          {t.differ}
        </p>
      ) : null}
    </div>
  );
}

const RTL_LANGS = new Set(["ar", "ur", "fa"]);

export function HadithRecordCard({
  locale,
  record,
  readerHref,
  excerpt = false,
}: {
  locale: string;
  record: SunnahHadithRecord;
  readerHref?: string;
  excerpt?: boolean;
}) {
  const t = hadithLibraryStrings(locale);
  const preference = languagePreference(locale);
  const languages = [...hadithLanguages(record)].sort(
    (a, b) => preference.indexOf(a.lang ?? "") - preference.indexOf(b.lang ?? ""),
  );
  const reference =
    record.collection && record.hadithNumber ? t.reference(record.collection, record.hadithNumber) : t.hadiths;
  const chapterTitle = languages.find((entry) => entry.chapterTitle?.trim())?.chapterTitle?.trim();

  return (
    <article className="pp-card" data-hadith-library-card>
      <header>
        <p className="zq-eyebrow" dir="ltr">
          {reference}
          {record.bookNumber ? ` · ${t.book(record.bookNumber)}` : ""}
        </p>
        {chapterTitle ? (
          <h3 style={{ textTransform: "none", letterSpacing: 0, fontSize: 16, color: "var(--ink)", marginTop: 4 }}>
            {chapterTitle}
          </h3>
        ) : null}
      </header>
      {(excerpt ? languages.slice(0, 1) : languages).map((entry) => {
        const paragraphs = htmlToParagraphs(entry.body);
        const shown = excerpt ? paragraphs.slice(0, 1) : paragraphs;
        const lang = entry.lang ?? "en";
        return (
          <div key={`${lang}-${entry.urn ?? ""}`} lang={lang} dir={RTL_LANGS.has(lang) ? "rtl" : "ltr"}>
            {shown.map((paragraph, index) => (
              <p
                key={index}
                style={{
                  margin: index ? "10px 0 0" : 0,
                  fontFamily: lang === "ar" ? "var(--font-naskh)" : undefined,
                  fontSize: lang === "ar" ? 20 : 16,
                  lineHeight: lang === "ar" ? 1.9 : 1.65,
                }}
              >
                {paragraph}
              </p>
            ))}
          </div>
        );
      })}
      <GradeList locale={locale} record={record} />
      <SunnahAttribution locale={locale} record={record} />
      {readerHref ? (
        <p style={{ margin: 0 }}>
          <Link href={readerHref}>{t.openReader}</Link>
        </p>
      ) : null}
    </article>
  );
}

export function PaginationLinks({
  locale,
  basePath,
  page,
  previous,
  next,
}: {
  locale: string;
  basePath: string;
  page: number;
  previous?: number | null;
  next?: number | null;
}) {
  const t = hadithLibraryStrings(locale);
  if (!previous && !next) return null;
  return (
    <nav aria-label={t.pageLabel(page)} style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
      {previous ? <Link href={`${basePath}?page=${previous}`}>{t.previous}</Link> : null}
      <span className="zq-meta">{t.pageLabel(page)}</span>
      {next ? <Link href={`${basePath}?page=${next}`}>{t.next}</Link> : null}
    </nav>
  );
}
