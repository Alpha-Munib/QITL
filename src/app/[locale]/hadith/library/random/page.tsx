import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/shell/ReadingPage";
import {
  BrowseOnlyNotice,
  HadithRecordCard,
  LibraryError,
  LibraryNotConfigured,
} from "@/components/hadith-library/Library";
import { hadithLibraryStrings } from "@/lib/i18n/modules/hadithLibrary";
import { loadSunnah } from "@/lib/sunnah/load";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = hadithLibraryStrings((await params).locale);
  return { title: t.dailyTitle, description: t.dailyNote };
}

/**
 * Daily/random hadith entry point (GET /hadiths/random). The provider draws from Shamail, Riyad
 * as-Salihin, Al-Adab al-Mufrad and Nawawi's Forty — browse-only collections, never QITL evidence.
 */
export default async function LibraryRandomPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = hadithLibraryStrings(locale);
  const result = await loadSunnah((client) => client.getRandomHadith());

  return (
    <ReadingPage
      locale={locale}
      crumbs={[{ href: "/hadith/library", label: t.libraryTitle }, { label: t.dailyTitle }]}
      title={t.dailyTitle}
      lead={t.dailyNote}
    >
      <div className="zq-pagebody">
        <BrowseOnlyNotice locale={locale} />
        {result.state === "not-configured" ? <LibraryNotConfigured locale={locale} /> : null}
        {result.state === "error" ? <LibraryError locale={locale} retryHref="/hadith/library/random" /> : null}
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
          <Link href="/hadith/library/random">{t.dailyOpen}</Link>
          {" · "}
          <Link href="/hadith/library">{t.backToCollections}</Link>
        </p>
      </div>
    </ReadingPage>
  );
}
