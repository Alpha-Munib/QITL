import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReadingPage } from "@/components/shell/ReadingPage";
import { EvidenceLabel } from "@/components/ui/evidence";
import { EmptyState } from "@/components/ui/misc";
import { COLLECTIONS, collectionById } from "@/lib/data/hadith";
import { getServerSupabase } from "@/lib/supabase/server";
import { englishContent } from "@/lib/i18n/locales";
import { hadithStrings } from "@/lib/i18n/modules/hadith";
import { hadithLibraryStrings } from "@/lib/i18n/modules/hadithLibrary";

export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }): Promise<Metadata> {
  const c = collectionById((await params).collection);
  return c ? { title: c.name } : {};
}
export function generateStaticParams() {
  return COLLECTIONS.map((c) => ({ collection: c.id }));
}

export default async function CollectionPage({ params }: { params: Promise<{ locale: string; collection: string }> }) {
  const { locale, collection } = await params;
  const c = collectionById(collection);
  if (!c) notFound();
  const t = hadithStrings(locale);
  const lib = hadithLibraryStrings(locale);
  const en = englishContent(locale);
  const sb = await getServerSupabase();
  const entries = sb
    ? (await sb.from("hadith_entries").select("canonical_number, numbering_system").eq("collection_id", c.id).eq("status", "published").order("canonical_number").limit(200)).data
    : null;

  return (
    <ReadingPage
      locale={locale}
      crumbs={[{ href: "/hadith", label: t.title }, { label: c.name }]}
      title={
        <>
          <span {...en}>{c.name}</span>{" "}
          <small lang="ar" dir="rtl" style={{ font: "400 26px/1 var(--font-naskh)", color: "var(--ink-muted)" }}>
            {c.arabic}
          </small>
        </>
      }
      lead={<span {...en}>{c.note}</span>}
    >
      <div className="zq-pagebody">
        <section className="pp-card" aria-labelledby="library-link-h">
          <h3 id="library-link-h">{lib.libraryTitle}</h3>
          <p className="zq-meta" style={{ margin: 0 }}>
            {lib.browseOnlyNote}
          </p>
          <p style={{ margin: 0 }}>
            <Link href={`/hadith/library/${c.id}`}>{lib.openLibrary}</Link>
            {" · "}
            <Link href="/hadith/library/random">{lib.dailyOpen}</Link>
          </p>
        </section>
        {entries?.length ? (
          <ul className="zq-surahs">
            {entries.map((e: { canonical_number: string; numbering_system: string }) => (
              <li key={`${e.numbering_system}-${e.canonical_number}`}>
                <Link href={`/hadith/${c.id}/${e.canonical_number}`}>
                  <span className="zq-order">{e.canonical_number}</span>
                  <span>{e.numbering_system}</span>
                  <span />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState label={<EvidenceLabel kind="unknown">{t.notYetPublished}</EvidenceLabel>} title={t.noneFrom(c.name)}>
            <p>{t.noneBody}</p>
          </EmptyState>
        )}
      </div>
    </ReadingPage>
  );
}
