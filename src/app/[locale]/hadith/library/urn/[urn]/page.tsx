import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReadingPage } from "@/components/shell/ReadingPage";
import {
  BrowseOnlyNotice,
  HadithRecordCard,
  LibraryError,
  LibraryNotConfigured,
} from "@/components/hadith-library/Library";
import { hadithLibraryStrings } from "@/lib/i18n/modules/hadithLibrary";
import { loadSunnah } from "@/lib/sunnah/load";

export async function generateMetadata({ params }: { params: Promise<{ urn: string }> }): Promise<Metadata> {
  return { title: `URN ${(await params).urn}` };
}

/** Library reader by Sunnah.com URN (GET /hadiths/{urn}). Browse-only, like the rest of the Library. */
export default async function LibraryUrnPage({ params }: { params: Promise<{ locale: string; urn: string }> }) {
  const { locale, urn: rawUrn } = await params;
  const urn = Number(rawUrn);
  if (!Number.isInteger(urn) || urn < 1) notFound();
  const t = hadithLibraryStrings(locale);
  const result = await loadSunnah((client) => client.getHadithByUrn(urn));

  return (
    <ReadingPage
      locale={locale}
      crumbs={[{ href: "/hadith/library", label: t.libraryTitle }, { label: `URN ${urn}` }]}
      title={<span dir="ltr">{`URN ${urn}`}</span>}
    >
      <div className="zq-pagebody">
        <BrowseOnlyNotice locale={locale} />
        {result.state === "not-configured" ? <LibraryNotConfigured locale={locale} /> : null}
        {result.state === "error" ? <LibraryError locale={locale} retryHref={`/hadith/library/urn/${urn}`} /> : null}
        {result.state === "ok" ? (
          <HadithRecordCard
            locale={locale}
            record={result.data}
            readerHref={
              result.data.collection && result.data.hadithNumber
                ? `/hadith/library/${encodeURIComponent(result.data.collection)}/${encodeURIComponent(result.data.hadithNumber)}`
                : undefined
            }
          />
        ) : null}
        <p style={{ margin: 0 }}>
          <Link href="/hadith/library">{t.backToCollections}</Link>
        </p>
      </div>
    </ReadingPage>
  );
}
