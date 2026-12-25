// Draws the PNG icons and the social share image from the SVG logos at build time.
import sharp from 'sharp';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';

const mark = readFileSync('src/assets/icons/favicon.svg', 'utf8');
const logo = readFileSync('src/assets/icons/logo.svg', 'utf8');
// Place an SVG file inside another SVG at x, y with the given width/height.
const nest = (svg, x, y, w, h) => svg.replace(/<svg[^>]*?(viewBox="[^"]*")[^>]*>/, `<svg x="${x}" y="${y}" width="${w}" height="${h}" $1>`);

mkdirSync('src/root', { recursive: true });
mkdirSync('src/assets/og', { recursive: true });
await sharp(Buffer.from(mark)).resize(512, 512).png({ palette: true }).toFile('src/root/icon-512.png');

// 1200x630 share image: faint grid, wordmark, large blue mark bleeding off the bottom right.
const lines = [];
for (let x = 48; x < 1200; x += 48) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="630"/>`);
for (let y = 48; y < 630; y += 48) lines.push(`<line x1="0" y1="${y}" x2="1200" y2="${y}"/>`);
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="f" x1="0" x2="1"><stop offset="0.3" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>
<mask id="m"><rect width="1200" height="630" fill="url(#f)"/></mask></defs>
<rect width="1200" height="630" fill="#fcfcfc"/>
<g stroke="#ececec" stroke-width="1" mask="url(#m)">${lines.join('')}</g>
${nest(logo, 80, 236, 600, 134)}
${nest(mark, 760, 190, 560, 560)}
</svg>`;
const SRC = 'src/assets/img/og-source.png';
if (existsSync('brand/thumbnail.png')) {
  // The thumbnail you supplied, already cropped to 2400 x 1260 (1200 x 630 at 2x).
  const b = await sharp('brand/thumbnail.png').toBuffer();
  await sharp(b).resize(1200, 630, { fit: 'fill' }).jpeg({ quality: 84, mozjpeg: true }).toFile('src/assets/og/share.jpg');
  console.log('share image: brand/thumbnail.png');
} else if (existsSync(SRC)) {
  // Crop the Figma thumbnail to 1200x630: trim the photo above the dashboard card and a sliver below the headline.
  const { width: W, height: H } = await sharp(SRC).metadata();
  const h = Math.min(H, Math.round((W * 630) / 1200));
  const top = Math.min(H - h, Math.round(H * 0.132));
  await sharp(SRC).extract({ left: 0, top, width: W, height: h }).resize(1200, 630).flatten({ background: '#0061fe' }).jpeg({ quality: 82, mozjpeg: true }).toFile('src/assets/og/share.jpg');
  console.log('share image: Figma thumbnail');
} else {
  await sharp(Buffer.from(og)).flatten({ background: '#fcfcfc' }).jpeg({ quality: 88, mozjpeg: true }).toFile('src/assets/og/share.jpg');
  console.log('share image: wordmark card (thumbnail not found)');
}
console.log('raster images drawn');

// Queen, the Encirco agent: one small square photo for the app, website and emails.
if (existsSync('src/assets/img/queen.png')) {
  const q = await sharp('src/assets/img/queen.png').resize(192, 192, { fit: 'cover', position: 'top' }).png().toBuffer();
  await sharp(q).toFile('src/assets/img/queen.png');
  await sharp(q).jpeg({ quality: 86, mozjpeg: true }).toFile('src/assets/img/queen.jpg');
}

// V1 onboarding photo panels: shown 720 px wide, so keep 1440 px for sharp screens and recompress.
for (const n of ['v1-verify', 'v1-about', 'v1-need', 'v1-business', 'w1-hero-company', 'w1-hero-business-name', 'w1-hero-scuml', 'w1-hero-trademarks', 'w1-hero-bank', 'w1-hero-email', 'w1-hero-compass', 'w1-wcd-registration', 'w1-wcd-scuml', 'w1-wcd-trademarks', 'w1-wcd-bank', 'w1-wcd-email', 'w1-wcd-compass', 'w1-ov-registered', 'w1-ov-compliant', 'w1-ov-setup', 'w1-hl-tracking', 'w1-hl-compass', 'sv-bank', 'sv-company', 'sv-business-name', 'sv-scuml', 'sv-trademarks', 'sv-email', 'sv-compass']) {
  const f = `src/assets/img/${n}.jpg`;
  if (!existsSync(f)) continue;
  const buf = await sharp(f).resize({ width: n.startsWith('w1-hero') || n.startsWith('sv-') ? 2432 : 1440, withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true, progressive: true }).toBuffer();
  await sharp(buf).toFile(f);
}

// Newsletter avatars are shown about 28 px wide: keep 96 px. The platform screenshot is shown at most 1248 px wide.
for (const n of ['avatar-1', 'avatar-2', 'avatar-3']) {
  const f = `src/assets/img/${n}.jpg`;
  if (!existsSync(f)) continue;
  const buf = await sharp(f).resize(96, 96, { fit: 'cover' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  await sharp(buf).toFile(f);
}
if (existsSync('src/assets/img/ec-platform.png')) {
  const buf = await sharp('src/assets/img/ec-platform.png').resize({ width: 1248, withoutEnlargement: true }).png({ palette: true, quality: 85, compressionLevel: 9 }).toBuffer();
  await sharp(buf).toFile('src/assets/img/ec-platform.png');
}
