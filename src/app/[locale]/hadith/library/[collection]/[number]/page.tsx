import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/shell/ReadingPage";
import {
  BrowseOnlyNotice,
  HadithRecordCard,
  LibraryError,
  LibraryNotConfigured,
} from "@/components/hadith-library/Library";
import { collectionById } from "@/lib/data/hadith";
import { hadithLibraryStrings } from "@/lib/i18n/modules/hadithLibrary";
import { loadSunnah } from "@/lib/sunnah/load";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ collection: string; number: string }>;
}): Promise<Metadata> {
  const { collection, number } = await params;
  return { title: `${decodeURIComponent(collection)} ${decodeURIComponent(number)}` };
}

/**
 * Library reader for any collection Sunnah.com offers (GET /collections/{name}/hadiths/{number}).
 * Browse-only: the reviewed QITL Evidence reader stays at /hadith/[collection]/[number] for the
 * four catalogued collections, and is linked here when this narration belongs to one of them.
 */
export default async function LibraryReaderPage({
  params,
}: {
  params: Promise<{ locale: string; collection: string; number: string }>;
}) {
  const { locale, collection: rawCollection, number: rawNumber } = await params;
  const collection = decodeURIComponent(rawCollection);
  const number = decodeURIComponent(rawNumber);
  const t = hadithLibraryStrings(locale);
  const basePath = `/hadith/library/${encodeURIComponent(collection)}/${encodeURIComponent(number)}`;
  const result = await loadSunnah((client) => client.getHadithByRef(collection, number));
  const evidence = collectionById(collection);

  return (
    <ReadingPage
      locale={locale}
      crumbs={[
        { href: "/hadith/library", label: t.libraryTitle },
        { href: `/hadith/library/${encodeURIComponent(collection)}`, label: collection },
        { label: number },
      ]}
      title={<span dir="ltr">{t.reference(collection, number)}</span>}
    >
      <div className="zq-pagebody">
        <BrowseOnlyNotice locale={locale} />
        {result.state === "not-configured" ? <LibraryNotConfigured locale={locale} /> : null}
        {result.state === "error" ? <LibraryError locale={locale} retryHref={basePath} /> : null}
        {result.state === "ok" ? <HadithRecordCard locale={locale} record={result.data} /> : null}
        {evidence ? (
          <section className="pp-card" aria-labelledby="evidence-link-h">
            <h3 id="evidence-link-h">{t.evidenceTitle}</h3>
            <p className="zq-meta" style={{ margin: 0 }}>
              {t.evidenceNote}
            </p>
            <p style={{ margin: 0 }}>
              <Link href={`/hadith/${evidence.id}/${encodeURIComponent(number)}`}>
                {t.reference(evidence.name, number)}
              </Link>
            </p>
          </section>
        ) : null}
        <p style={{ margin: 0 }}>
          <Link href={`/hadith/library/${encodeURIComponent(collection)}`}>{t.backToCollection}</Link>
        </p>
      </div>
    </ReadingPage>
  );
}
