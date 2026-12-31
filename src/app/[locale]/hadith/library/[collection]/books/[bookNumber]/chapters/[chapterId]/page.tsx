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
import { htmlToParagraphs, languagePreference, pickLanguage } from "@/lib/sunnah/format";
import { loadSunnah, pageParam } from "@/lib/sunnah/load";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ collection: string; bookNumber: string; chapterId: string }>;
}): Promise<Metadata> {
  const { collection, chapterId } = await params;
  return { title: `${decodeURIComponent(collection)} · ${decodeURIComponent(chapterId)}` };
}

/** One chapter and its narrations (via GET /hadiths filtered by collection, book and chapter). */
export default async function LibraryChapterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; collection: string; bookNumber: string; chapterId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale, collection: rawCollection, bookNumber: rawBook, chapterId: rawChapter } = await params;
  const collection = decodeURIComponent(rawCollection);
  const bookNumber = decodeURIComponent(rawBook);
  const chapterId = decodeURIComponent(rawChapter);
  const page = pageParam((await searchParams).page);
  const t = hadithLibraryStrings(locale);
  const bookPath = `/hadith/library/${encodeURIComponent(collection)}/books/${encodeURIComponent(bookNumber)}`;
  const basePath = `${bookPath}/chapters/${encodeURIComponent(chapterId)}`;
  const result = await loadSunnah(async (client) => {
    const [chapter, hadiths] = await Promise.all([
      client.getChapter(collection, bookNumber, chapterId),
      client.listHadiths({ collection, bookNumber, chapterId, page, limit: 20 }),
    ]);
    return { chapter, hadiths };
  });
  const localised =
    result.state === "ok" ? pickLanguage(result.data.chapter.chapter, languagePreference(locale)) : undefined;
  const title = localised?.chapterTitle ?? t.chapter(chapterId);
  const intro = htmlToParagraphs(localised?.intro ?? undefined);
  const ending = htmlToParagraphs(localised?.ending ?? undefined);

  return (
    <ReadingPage
      locale={locale}
      crumbs={[
        { href: "/hadith/library", label: t.libraryTitle },
        { href: `/hadith/library/${encodeURIComponent(collection)}`, label: collection },
        { href: bookPath, label: t.book(bookNumber) },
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
            {intro.length ? (
              <section className="pp-card" aria-labelledby="chapter-intro-h">
                <h3 id="chapter-intro-h">{t.intro}</h3>
                {intro.map((paragraph, index) => (
                  <p key={index} style={{ margin: 0 }}>
                    {paragraph}
                  </p>
                ))}
              </section>
            ) : null}
            <section aria-labelledby="chapter-hadiths-h" style={{ display: "grid", gap: 16 }}>
              <h2 id="chapter-hadiths-h" className="zq-eyebrow">
                {t.chapterHadiths}
              </h2>
              {result.data.hadiths.data.length ? (
                result.data.hadiths.data.map((record, index) => (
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
            {ending.length ? (
              <section className="pp-card" aria-labelledby="chapter-ending-h">
                <h3 id="chapter-ending-h">{t.ending}</h3>
                {ending.map((paragraph, index) => (
                  <p key={index} style={{ margin: 0 }}>
                    {paragraph}
                  </p>
                ))}
              </section>
            ) : null}
            <PaginationLinks
              locale={locale}
              basePath={basePath}
              page={page}
              previous={result.data.hadiths.previous}
              next={result.data.hadiths.next}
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
