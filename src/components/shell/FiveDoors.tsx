import Link from "next/link";
import { hadithLibraryStrings } from "@/lib/i18n/modules/hadithLibrary";

/**
 * The five clear doors into QITL: Qur'an, Hadith, Stories & Timeline, Learn, and Search & My
 * Library. The full section index stays below on the home page and in the Explore menus; the doors
 * are the simple first choice, especially on a phone.
 */
export function fiveDoors(locale: string) {
  const t = hadithLibraryStrings(locale);
  return [
    { href: "/quran", label: t.doorQuran, note: t.doorQuranNote },
    { href: "/hadith", label: t.doorHadith, note: t.doorHadithNote },
    { href: "/timeline", label: t.doorStories, note: t.doorStoriesNote },
    { href: "/learn", label: t.doorLearn, note: t.doorLearnNote },
    { href: "/search", label: t.doorSearch, note: t.doorSearchNote },
  ];
}

export function FiveDoors({ locale }: { locale: string }) {
  const t = hadithLibraryStrings(locale);
  return (
    <section aria-labelledby="doors-title" style={{ padding: "56px 16px 8px", maxWidth: 1180, margin: "0 auto" }}>
      <div className="zq-sechead">
        <span className="zq-kicker">{t.doorsTitle}</span>
        <h2 id="doors-title">{t.doorsTitle}</h2>
        <p>{t.doorsLead}</p>
      </div>
      <nav aria-label={t.doorsTitle}>
        <ol
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
            gap: 16,
          }}
        >
          {fiveDoors(locale).map((door, index) => (
            <li key={door.href}>
              <Link
                href={door.href}
                className="zq-card"
                style={{ textDecoration: "none", color: "var(--ink)", maxWidth: "none", height: "100%" }}
              >
                <span className="zq-eyebrow" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="zq-title" style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>
                  {door.label}
                </span>
                <span className="zq-meta">{door.note}</span>
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <div className="pp-card" style={{ marginTop: 16 }}>
        <h3>{t.continueTitle}</h3>
        <p className="zq-meta" style={{ margin: 0 }}>
          {t.continueBody}
        </p>
        <p style={{ margin: 0 }}>
          <Link href="/account">{t.continueCta}</Link>
          {" · "}
          <Link href="/search">{t.doorSearch}</Link>
        </p>
      </div>
    </section>
  );
}
