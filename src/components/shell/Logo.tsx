import { BRAND_TAGLINE } from "@/lib/brand";

/** Accessible name of the Concept B lockup, matching the artwork's own title. */
export const LOGO_ALT = "QITL — Quranic & Islamic TimeLine";

/**
 * The QITL lockup: the Concept B "Q Timeline" mark (SVG, from brand/source via scripts/build-brand.mjs) beside a
 * live-text wordmark. Text stays sharp at every size, follows the theme and can be localised; the full SVG/PNG/WebP
 * lockups in public/brand/qitl-logo* are kept for large uses (social card, print). "auto" shows the evergreen mark
 * on light surfaces and the ivory one on dark ones. Plain <img>: next/image does not optimise SVG without
 * dangerouslyAllowSVG, and the mark is a 2 KB vector that needs no optimisation.
 */
export function Logo({
  height = 44,
  tone = "auto",
  priority = false,
  tagline = BRAND_TAGLINE,
}: {
  height?: number;
  tone?: "auto" | "dark" | "light";
  priority?: boolean;
  tagline?: string;
}) {
  const common = {
    width: height,
    height,
    alt: LOGO_ALT,
    fetchPriority: priority ? ("high" as const) : undefined,
  };
  return (
    <span className={`qitl-logo qitl-logo-${tone}`} style={{ ["--logo-h" as string]: `${height}px` }}>
      <span className="qitl-logo-mark">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG mark, see above */}
        {tone !== "dark" ? <img className="qitl-logo-on-light" src="/brand/qitl-mark.svg" {...common} alt={common.alt} /> : null}
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG mark, see above */}
        {tone !== "light" ? <img className="qitl-logo-on-dark" src="/brand/qitl-mark-dark.svg" {...common} alt={common.alt} /> : null}
      </span>
      <span className="qitl-word" aria-hidden="true">
        <b>QITL</b>
        <small>{tagline}</small>
      </span>
    </span>
  );
}

/** The compact Concept B mark (no lettering), for small spaces. Decorative unless a label is given. */
export function Mark({ size = 32, tone = "light", label }: { size?: number; tone?: "light" | "dark"; label?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG mark, see above
    <img
      src={tone === "dark" ? "/brand/qitl-mark-dark.svg" : "/brand/qitl-mark.svg"}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      width={size}
      height={size}
    />
  );
}
