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

export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }): Promise<Metadata> {
  return { title: decodeURIComponent((await params).collection) };
}

/** One browsable collection: its books, as Sunnah.com lists them. Browse-only, not QITL evidence. */
export default async function LibraryCollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; collection: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale, collection: rawCollection } = await params;
  const collection = decodeURIComponent(rawCollection);
  const page = pageParam((await searchParams).page);
  const t = hadithLibraryStrings(locale);
  const basePath = `/hadith/library/${encodeURIComponent(collection)}`;
  const result = await loadSunnah(async (client) => {
    const [detail, books] = await Promise.all([
      client.getCollection(collection),
      client.listBooks(collection, { page, limit: 50 }),
    ]);
    return { detail, books };
  });
  const localised =
    result.state === "ok" ? pickLanguage(result.data.detail.collection, languagePreference(locale)) : undefined;
  const title = localised?.title ?? collection;

  return (
    <ReadingPage
      locale={locale}
      crumbs={[
        { href: "/hadith", label: t.doorHadith },
        { href: "/hadith/library", label: t.libraryTitle },
        { label: title },
      ]}
      title={title}
      lead={localised?.shortIntro}
    >
      <div className="zq-pagebody">
        <BrowseOnlyNotice locale={locale} />
        {result.state === "not-configured" ? <LibraryNotConfigured locale={locale} /> : null}
        {result.state === "error" ? <LibraryError locale={locale} retryHref={basePath} /> : null}
        {result.state === "ok" ? (
          <>
            {typeof result.data.detail.totalHadith === "number" ? (
              <p className="zq-meta">
                {t.totalHadith(result.data.detail.totalHadith)}
                {typeof result.data.detail.totalAvailableHadith === "number"
                  ? ` · ${t.availableHadith(result.data.detail.totalAvailableHadith)}`
                  : ""}
              </p>
            ) : null}
            <section aria-labelledby="books-h">
              <h2 id="books-h" className="zq-eyebrow">
                {t.books}
              </h2>
              {result.data.books.data.length ? (
                <ul className="zq-surahs" style={{ marginTop: 12 }}>
                  {result.data.books.data
                    .filter((book) => book.bookNumber)
                    .map((book) => {
                      const name = pickLanguage(book.book, languagePreference(locale))?.name;
                      return (
                        <li key={book.bookNumber}>
                          <Link href={`${basePath}/books/${encodeURIComponent(book.bookNumber!)}`}>
                            <span className="zq-order">{book.bookNumber}</span>
                            <span>{name ?? t.book(book.bookNumber!)}</span>
                            <span className="zq-meta">
                              {typeof book.numberOfHadith === "number" ? book.numberOfHadith : ""}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              ) : (
                <p className="zq-meta" style={{ marginTop: 12 }}>
                  {t.noBooks}
                </p>
              )}
            </section>
            <PaginationLinks
              locale={locale}
              basePath={basePath}
              page={page}
              previous={result.data.books.previous}
              next={result.data.books.next}
            />
            <p style={{ margin: 0 }}>
              <Link href="/hadith/library">{t.backToCollections}</Link>
            </p>
            <SunnahAttribution locale={locale} />
          </>
        ) : null}
      </div>
    </ReadingPage>
  );
}
