import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/shell/ReadingPage";
import {
  BrowseOnlyNotice,
  LibraryError,
  LibraryNotConfigured,
  PaginationLinks,
  SunnahAttribution,
} from "@/components/hadith-library/Library";
import { hadithLibraryStrings } from "@/lib/i18n/modules/hadithLibrary";
import { languagePreference, pickLanguage } from "@/lib/sunnah/format";
import { loadSunnah, pageParam } from "@/lib/sunnah/load";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = hadithLibraryStrings((await params).locale);
  return { title: t.libraryTitle, description: t.metaDescription };
}

/**
 * Hadith Library index: every collection the Sunnah.com API offers, for browsing. This is separate
 * from the reviewed QITL Evidence catalogue at /hadith (four collections); browse-only narrations
 * are never cited as evidence in stories or lessons.
 */
export default async function HadithLibraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale } = await params;
  const page = pageParam((await searchParams).page);
  const t = hadithLibraryStrings(locale);
  const result = await loadSunnah((client) => client.listCollections({ page, limit: 50 }));

  return (
    <ReadingPage
      locale={locale}
      crumbs={[{ href: "/hadith", label: t.doorHadith }, { label: t.libraryTitle }]}
      title={t.libraryTitle}
      lead={t.lead}
    >
      <div className="zq-pagebody">
        <BrowseOnlyNotice locale={locale} />
        <section className="pp-card" aria-labelledby="daily-h">
          <h3 id="daily-h">{t.dailyTitle}</h3>
          <p className="zq-meta" style={{ margin: 0 }}>
            {t.dailyNote}
          </p>
          <p style={{ margin: 0 }}>
            <Link href="/hadith/library/random">{t.dailyOpen}</Link>
          </p>
        </section>
        {result.state === "not-configured" ? <LibraryNotConfigured locale={locale} /> : null}
        {result.state === "error" ? <LibraryError locale={locale} retryHref="/hadith/library" /> : null}
        {result.state === "ok" ? (
          <>
            <div className="zq-grid">
              {result.data.data
                .filter((collection) => collection.name)
                .map((collection) => {
                  const localised = pickLanguage(collection.collection, languagePreference(locale));
                  const arabic = pickLanguage(collection.collection, ["ar"]);
                  return (
                    <Link
                      key={collection.name}
                      href={`/hadith/library/${encodeURIComponent(collection.name!)}`}
                      className="zq-card"
                      style={{ textDecoration: "none", color: "var(--ink)", maxWidth: "none" }}
                    >
                      <p className="zq-eyebrow" dir="ltr">
                        {collection.name}
                      </p>
                      <h2 className="zq-title" style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>
                        {localised?.title ?? collection.name}
                      </h2>
                      {arabic?.title && arabic.title !== localised?.title ? (
                        <p className="zq-prophet-ar" lang="ar" dir="rtl" style={{ margin: 0 }}>
                          {arabic.title}
                        </p>
                      ) : null}
                      {localised?.shortIntro ? <p className="zq-meta">{localised.shortIntro}</p> : null}
                      {typeof collection.totalHadith === "number" ? (
                        <p className="zq-meta">
                          {t.totalHadith(collection.totalHadith)}
                          {typeof collection.totalAvailableHadith === "number"
                            ? ` · ${t.availableHadith(collection.totalAvailableHadith)}`
                            : ""}
                        </p>
                      ) : null}
                    </Link>
                  );
                })}
            </div>
            <PaginationLinks
              locale={locale}
              basePath="/hadith/library"
              page={page}
              previous={result.data.previous}
              next={result.data.next}
            />
            <SunnahAttribution locale={locale} />
          </>
        ) : null}
      </div>
    </ReadingPage>
  );
}
