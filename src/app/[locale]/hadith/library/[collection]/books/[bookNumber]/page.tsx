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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ collection: string; bookNumber: string }>;
}): Promise<Metadata> {
  const { collection, bookNumber } = await params;
  return { title: `${decodeURIComponent(collection)} · ${decodeURIComponent(bookNumber)}` };
}

/** One book: its chapters, and a route to every narration in the book. Browse-only. */
export default async function LibraryBookPage({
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
  const collectionPath = `/hadith/library/${encodeURIComponent(collection)}`;
  const basePath = `${collectionPath}/books/${encodeURIComponent(bookNumber)}`;
  const result = await loadSunnah(async (client) => {
    const [book, chapters] = await Promise.all([
      client.getBook(collection, bookNumber),
      client.listChapters(collection, bookNumber, { page, limit: 50 }),
    ]);
    return { book, chapters };
  });
  const name =
    result.state === "ok" ? pickLanguage(result.data.book.book, languagePreference(locale))?.name : undefined;
  const title = name ?? t.book(bookNumber);

  return (
    <ReadingPage
      locale={locale}
      crumbs={[
        { href: "/hadith/library", label: t.libraryTitle },
        { href: collectionPath, label: collection },
        { label: title },
      ]}
      title={title}
    >
      <div className="zq-pagebody">
        <BrowseOnlyNotice locale={locale} />
        {result.state === "not-configured" ? <LibraryNotConfigured locale={locale} /> : null}
        {result.state === "error" ? <LibraryError locale={locale} retryHref={basePath} /> : null}
        {result.state === "ok" ? (
          <>
            {typeof result.data.book.hadithStartNumber === "number" &&
            typeof result.data.book.hadithEndNumber === "number" ? (
              <p className="zq-meta">
                {t.hadithRange(result.data.book.hadithStartNumber, result.data.book.hadithEndNumber)}
              </p>
            ) : null}
            <p style={{ margin: 0 }}>
              <Link href={`${basePath}/hadiths`}>{t.bookHadiths}</Link>
            </p>
            <section aria-labelledby="chapters-h">
              <h2 id="chapters-h" className="zq-eyebrow">
                {t.chapters}
              </h2>
              {result.data.chapters.data.length ? (
                <ul className="zq-surahs" style={{ marginTop: 12 }}>
                  {result.data.chapters.data
                    .filter((chapter) => chapter.chapterId)
                    .map((chapter) => {
                      const localised = pickLanguage(chapter.chapter, languagePreference(locale));
                      return (
                        <li key={chapter.chapterId}>
                          <Link href={`${basePath}/chapters/${encodeURIComponent(chapter.chapterId!)}`}>
                            <span className="zq-order">{localised?.chapterNumber ?? chapter.chapterId}</span>
                            <span>{localised?.chapterTitle ?? t.chapter(chapter.chapterId!)}</span>
                            <span />
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              ) : (
                <p className="zq-meta" style={{ marginTop: 12 }}>
                  {t.noChapters}
                </p>
              )}
            </section>
            <PaginationLinks
              locale={locale}
              basePath={basePath}
              page={page}
              previous={result.data.chapters.previous}
              next={result.data.chapters.next}
            />
            <p style={{ margin: 0 }}>
              <Link href={collectionPath}>{t.backToCollection}</Link>
            </p>
            <SunnahAttribution locale={locale} />
          </>
        ) : null}
      </div>
    </ReadingPage>
  );
}
