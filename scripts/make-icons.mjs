// Draws the app icon with Rough.js (same hand-drawn look as the app) and
// writes the SVG favicon plus the PNG sizes the web app manifest needs.
//
//   npm run icons
//
// The PNGs are committed, so this only needs re-running after a design change.
import { mkdir, writeFile } from 'node:fs/promises';
import roughModule from 'roughjs';
import sharp from 'sharp';

const rough = roughModule.default ?? roughModule;
const gen = rough.generator();

const PAPER = '#fbfaf4';
const BLUE_PEN = '#1f3a93';
const RULE = '#5082c8';
const MARGIN = '#d64541';
const LEADER_RING = '#c0392b';

const S = 512; // design size

function paths(drawable) {
  return gen
    .toPaths(drawable)
    .map(
      (p) =>
        `<path d="${p.d}" fill="${p.fill ?? 'none'}" stroke="${p.stroke}" stroke-width="${p.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('');
}

/** The tally (four strokes and a slash) inside a leader circle, centered on (256, 256). */
function mark() {
  const ink = { stroke: BLUE_PEN, strokeWidth: 17, roughness: 1.1, bowing: 0.8 };
  const strokes = [196, 238, 280, 322].map((x, i) =>
    paths(gen.line(x, 178 + (i % 2) * 6, x + 4, 336 - (i % 2) * 4, { ...ink, seed: 11 + i })),
  );
  const slash = paths(gen.line(160, 312, 362, 200, { ...ink, seed: 21 }));
  const ring = paths(
    gen.ellipse(260, 258, 330, 268, {
      stroke: LEADER_RING,
      strokeWidth: 11,
      roughness: 1.6,
      bowing: 1.4,
      seed: 7,
    }),
  );
  return strokes.join('') + slash + ring;
}

/** Faint blue rules and the red margin line, clipped by whatever contains them. */
function rules(top, bottom, left, right, marginX) {
  const lines = [];
  for (let y = top; y <= bottom; y += 62) {
    lines.push(`<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="${RULE}" stroke-width="5" opacity="0.4"/>`);
  }
  lines.push(`<line x1="${marginX}" y1="0" x2="${marginX}" y2="${S}" stroke="${MARGIN}" stroke-width="6" opacity="0.75"/>`);
  return lines.join('');
}

/** Regular icon: a rounded notebook page with a sketched outline. */
function regularSvg() {
  const outline = paths(
    gen.rectangle(26, 26, S - 52, S - 52, { stroke: BLUE_PEN, strokeWidth: 9, roughness: 1.3, seed: 3 }),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">
<defs><clipPath id="page"><rect x="26" y="26" width="${S - 52}" height="${S - 52}" rx="18"/></clipPath></defs>
<rect x="26" y="26" width="${S - 52}" height="${S - 52}" rx="18" fill="${PAPER}"/>
<g clip-path="url(#page)">${rules(118, 460, 26, S - 26, 104)}</g>
${outline}
${mark()}
</svg>`;
}

/**
 * Maskable icon: paper to every edge, with the mark inside the central safe
 * zone (a circle 80% of the width), because Android crops it to its own shape.
 */
function maskableSvg(scale = 0.85) {
  const t = (S * (1 - scale)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">
<rect width="${S}" height="${S}" fill="${PAPER}"/>
${rules(70, 500, 0, S, 92)}
<g transform="translate(${t} ${t}) scale(${scale})">${mark()}</g>
</svg>`;
}

async function png(svg, size, file) {
  await sharp(Buffer.from(svg), { density: Math.ceil((72 * size) / S) * 2 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(file);
  console.log('wrote', file);
}

await mkdir('public/icons', { recursive: true });
const regular = regularSvg();
const maskable = maskableSvg();
await writeFile('public/favicon.svg', regular);
console.log('wrote public/favicon.svg');
await png(regular, 192, 'public/icons/icon-192.png');
await png(regular, 512, 'public/icons/icon-512.png');
await png(maskable, 192, 'public/icons/maskable-192.png');
await png(maskable, 512, 'public/icons/maskable-512.png');
// iOS draws its own rounded corners and dislikes transparency.
await png(maskableSvg(0.95), 180, 'public/icons/apple-touch-icon.png');
