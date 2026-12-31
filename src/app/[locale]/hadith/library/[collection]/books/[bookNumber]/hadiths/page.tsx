import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/shell/ReadingPage";
import {
  BrowseOnlyNotice,
  HadithRecordCard,
  LibraryError,
  LibraryNotConfigured,
  PaginationLinks,
  SunnahAttribution,
} from "@/components/hadith-library/Library";
import { hadithLibraryStrings } from "@/lib/i18n/modules/hadithLibrary";
import { loadSunnah, pageParam } from "@/lib/sunnah/load";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ collection: string; bookNumber: string }>;
}): Promise<Metadata> {
  const { collection, bookNumber } = await params;
  return { title: `${decodeURIComponent(collection)} · ${decodeURIComponent(bookNumber)}` };
}

/** Every narration in one book, paginated (GET /collections/{name}/books/{book}/hadiths). */
export default async function LibraryBookHadithsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; collection: string; bookNumber: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale, collection: rawCollection, bookNumber: rawBook } = await params;
  const collection = decodeURIComponent(rawCollection);
  const bookNumber = decodeURIComponent(rawBook);
  const page = pageParam((await searchParams).page);
  const t = hadithLibraryStrings(locale);
  const bookPath = `/hadith/library/${encodeURIComponent(collection)}/books/${encodeURIComponent(bookNumber)}`;
  const basePath = `${bookPath}/hadiths`;
  const result = await loadSunnah((client) => client.listBookHadiths(collection, bookNumber, { page, limit: 20 }));

  return (
    <ReadingPage
      locale={locale}
      crumbs={[
        { href: "/hadith/library", label: t.libraryTitle },
        { href: `/hadith/library/${encodeURIComponent(collection)}`, label: collection },
        { href: bookPath, label: t.book(bookNumber) },
        { label: t.hadiths },
      ]}
      title={t.bookHadiths}
    >
      <div className="zq-pagebody">
        <BrowseOnlyNotice locale={locale} />
        {result.state === "not-configured" ? <LibraryNotConfigured locale={locale} /> : null}
        {result.state === "error" ? <LibraryError locale={locale} retryHref={basePath} /> : null}
        {result.state === "ok" ? (
          <>
            <section style={{ display: "grid", gap: 16 }} aria-label={t.bookHadiths}>
              {result.data.data.length ? (
                result.data.data.map((record, index) => (
                  <HadithRecordCard
                    key={`${record.collection}-${record.hadithNumber}-${index}`}
                    locale={locale}
                    record={record}
                    excerpt
                    readerHref={
                      record.collection && record.hadithNumber
                        ? `/hadith/library/${encodeURIComponent(record.collection)}/${encodeURIComponent(record.hadithNumber)}`
                        : undefined
                    }
                  />
                ))
              ) : (
                <p className="zq-meta">{t.noHadiths}</p>
              )}
            </section>
            <PaginationLinks
              locale={locale}
              basePath={basePath}
              page={page}
              previous={result.data.previous}
              next={result.data.next}
            />
            <p style={{ margin: 0 }}>
              <Link href={bookPath}>{t.backToBook}</Link>
            </p>
            <SunnahAttribution locale={locale} />
          </>
        ) : null}
      </div>
    </ReadingPage>
  );
}
