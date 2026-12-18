/**
 * Builds every logo variant from the approved Concept B "Q Timeline" artwork (chosen 2026-12-18):
 * evergreen/ivory Q with a brass timeline thread, nodes and eight-point star. Sources live in brand/source/
 * (qitl-logo-b-{light,dark}.svg lockups, qitl-mark-b-{light,dark}.svg marks; the previous logo's source,
 * qitl-logo.webp, is kept there for history only). Run: node scripts/build-brand.mjs
 * Outputs (committed): public/brand/* (SVG + PNG + WebP), src/app/icon.png, src/app/apple-icon.png,
 * src/app/opengraph-image.png. The uploaded MP4 animation is deliberately not shipped: it is 3.5 MB and the
 * loading state stays a compact status (live audit B8), never a splash.
 */
import sharp from "sharp";
import { copyFileSync, mkdirSync } from "node:fs";

const OUT = "public/brand";
mkdirSync(OUT, { recursive: true });

const EVERGREEN = { r: 6, g: 21, b: 25, alpha: 1 }; // journey surface / manifest theme
const SOURCES = {
  logo: "brand/source/qitl-logo-b-light.svg",
  logoDark: "brand/source/qitl-logo-b-dark.svg",
  mark: "brand/source/qitl-mark-b-light.svg",
  markDark: "brand/source/qitl-mark-b-dark.svg",
};

// SVG first: the header/footer render these directly (crisp at every size, ~2 KB for the mark).
copyFileSync(SOURCES.logo, `${OUT}/qitl-logo.svg`);
copyFileSync(SOURCES.logoDark, `${OUT}/qitl-logo-dark.svg`);
copyFileSync(SOURCES.mark, `${OUT}/qitl-mark.svg`);
copyFileSync(SOURCES.markDark, `${OUT}/qitl-mark-dark.svg`);

// Raster fallbacks at the sizes the previous pipeline published.
async function raster(svg, name, width) {
  await sharp(svg, { density: 300 }).resize({ width }).png({ compressionLevel: 9 }).toFile(`${OUT}/${name}.png`);
  await sharp(svg, { density: 300 })
    .resize({ width: Math.round(width / 2) })
    .webp({ quality: 92 })
    .toFile(`${OUT}/${name}.webp`);
}
await raster(SOURCES.logo, "qitl-logo", 1200);
await raster(SOURCES.logoDark, "qitl-logo-dark", 1200);
await raster(SOURCES.mark, "qitl-mark", 256);
await raster(SOURCES.markDark, "qitl-mark-dark", 256);

// App icons: the ivory mark on the evergreen journey ground, padded so it reads at 16-32px.
async function icon(size, file, pad = 0.14) {
  const inner = Math.round(size * (1 - pad * 2));
  const mark = await sharp(SOURCES.markDark, { density: 300 })
    .resize({ width: inner, height: inner, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: EVERGREEN } })
    .composite([{ input: mark, gravity: "center" }])
    .png()
    .toFile(file);
}
await icon(512, "src/app/icon.png");
await icon(180, "src/app/apple-icon.png", 0.12);
await icon(512, `${OUT}/qitl-icon-512.png`);
await icon(192, `${OUT}/qitl-icon-192.png`);

// Open Graph: the dark lockup (ivory wordmark, brass thread) centred on the evergreen ground.
const ogLogo = await sharp(SOURCES.logoDark, { density: 300 }).resize({ width: 940 }).png().toBuffer();
const ogMeta = await sharp(ogLogo).metadata();
await sharp({ create: { width: 1200, height: 630, channels: 4, background: EVERGREEN } })
  .composite([{ input: ogLogo, left: Math.round((1200 - ogMeta.width) / 2), top: Math.round((630 - ogMeta.height) / 2) }])
  .png()
  .toFile("src/app/opengraph-image.png");

console.log("brand: wrote public/brand/* (Concept B), src/app/icon.png, apple-icon.png, opengraph-image.png");
