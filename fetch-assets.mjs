// Downloads raster images exported from Figma into src/assets/img if they are missing.
// Figma export links expire after 7 days. When a link has expired, the copy already
// published on the live site is used instead, so later builds keep working.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import './gen-icons-lucide.mjs';
const DIR = 'src/assets/img';
const LIVE = 'https://encircov2.vercel.app/assets/img/';
const A = 'https://www.figma.com/api/mcp/asset/';
const files = {
  'photo-team.jpg': A + '6323ad6e-da5e-4e3d-a2f0-a4dad5fea28f',
  'photo-tailor.jpg': A + 'f9e827e5-7405-4022-acb0-b84af4a17613',
  'photo-suit.jpg': A + '5972c1d5-dfef-4b04-9a57-7dd8c6b109df',
  'photo-office.jpg': A + 'e8595b60-2437-40e5-8f41-4ee06b222a08',
  'vault-app.png': A + '0dd95d3c-61f7-49d2-9598-67a73c853d80.png',
  'invoice-example.png': A + '256c142b-9ac5-4c62-8dd6-a849f574dffa.png',
  // December 2026 redesign
  'hero.png': A + '5fb1fe43-a67f-41fb-85e9-fb35476e23bc.png',
  'wcd-formation.png': A + '29089bdd-9ddf-4af5-b0ce-f83e5e854360.png',
  'wcd-bookkeeping.png': A + 'e0499ee0-68b0-4ba8-8d3f-7a514b766b6e.png',
  'wcd-tax.png': A + 'c1417e96-e74f-449b-8fc7-e173eefbc396.png',
  'wcd-legal.png': A + '4e7dc245-9d07-4efb-b149-7e01b8e99dfe.png',
  'wcd-advisor.png': A + '2649621d-5c7c-4c5f-8070-cfc24361ec5a.png',
  'wcd-compliance.png': A + '39f0f51f-6271-4d1b-b22f-eb2234d2c7f5.png',
  'encircode.png': A + '360b268e-46e4-44f8-b97f-ec0b9a534a75.png',
  'docs-intro.png': A + '55e8954f-4935-4676-92a2-5d11ab87ecae.png',
  'docs-mcp.png': A + 'f1998bd0-d015-4c7f-bfbc-59a9b6d670e8.png',
  'mountain.png': A + '43a88041-bd4b-40fa-b741-667294b483e9/48c8784382aa0512.png',
  'dd-register.png': A + '7ada3698-5bcf-4705-8ec1-759f2a3a67af',
  'queen.png': A + '7413f565-f8d9-4d03-b677-292d41cb6e73/6aba0f9f587a4fa0.png',
  'avatar-1.jpg': A + 'c4df30d1-7633-42fb-89f1-7556989b6d4b',
  'avatar-2.jpg': A + 'd8ee58ea-4107-452b-ac9f-0c2850bf54f8',
  'avatar-3.jpg': A + 'e2e8d158-f215-4834-a95e-d578979d991a',
  'globe.svg': A + 'b37dfed6-5044-4109-807b-2693765b32e2.svg',
  'bank-moniepoint.png': A + '5e24e212-8e69-4819-95fe-32b986e5c98b',
  'bank-gtbank.png': A + '0468735b-4e45-422c-84d8-6c2a7ac4d86e',
  'bank-sterling.png': A + '33a7558a-3119-4a03-9340-13451064eedf',
  'bank-uba.png': A + '6fa82774-e5d9-4da2-a0e7-5460c6666c9e',
  'ec-platform.png': A + 'e216d323-d8e7-4afe-80a6-a4ad69995c51/377378dcb77da4c1.png',
  'ec-help.png': A + '493c4dba-0321-48c6-a485-9dda1d0872b7/fe2707608a34561e.png',
  'ec-autopilot.png': A + '97ebc302-0073-460e-8833-830d19284254/f66a7b68cb3969db.png',
  // Share thumbnail (Figma frame "THumbnail", Favicon page); cropped to 1200x630 by gen-raster.mjs
  'og-source.png': A + '7303ae79-21f9-4452-af93-f079741bdec9.png',
  'mark-blue.svg': A + '3e169289-7fe0-41da-b718-5416c440e741/4cb8f5a91d08ba24.svg',
  // W1 · Home (Figma 171:1315): hero tab shots, What you can do states, overview and highlight shots
  'sv-bank.jpg': A + '5a0f5fef-0383-44fa-ba04-29e1ad1e28f1.jpeg',
  'sv-company.jpg': A + 'c593140a-5e57-4ae6-9b05-f0839ae8c760.jpeg',
  'sv-business-name.jpg': A + '48ab533d-1695-4845-be34-45e272e236fc.jpeg',
  'sv-scuml.jpg': A + '7ba80472-b7d0-472f-b05e-3802d3bbbd52.jpeg',
  'sv-trademarks.jpg': A + 'be50f3de-864a-4259-93e6-7e74eba1869b.jpeg',
  'sv-email.jpg': A + '65dc12b7-86a1-4c95-acf2-9d333f110241.jpeg',
  'sv-compass.jpg': A + '4fb50a64-2d40-4153-821d-5cd6bae4db79.jpeg',
  'w1-hero-company.jpg': A + 'da4bc6a6-a023-44a3-afc2-ac645ba2fb78.jpeg',
  'w1-hero-business-name.jpg': A + '70790ae0-ca69-4452-bee6-0489ae3cf32c.jpeg',
  'w1-hero-scuml.jpg': A + 'c13a212f-2bec-4b2c-abcc-8a0014dfe640.jpeg',
  'w1-hero-trademarks.jpg': A + '5854f7f1-f484-4df5-8230-8485e7008c59.jpeg',
  'w1-hero-bank.jpg': A + '0f1b48d4-4733-441a-83da-0040d67669eb.jpeg',
  'w1-hero-email.jpg': A + '9e296096-4f1b-43eb-8da4-6c1cb3af72bc.jpeg',
  'w1-hero-compass.jpg': A + '9e9f3d4f-8577-41d6-85a2-24ea59904e16.jpeg',
  'w1-wcd-registration.jpg': A + 'a950e930-7b7b-4105-9641-7768a30a1192.jpeg',
  'w1-wcd-scuml.jpg': A + '534be6ff-44ae-4da6-89f5-ed655a0bd74e.jpeg',
  'w1-wcd-trademarks.jpg': A + '2ee0cb5e-22d6-4cba-9c38-64e415a53cdb.jpeg',
  'w1-wcd-bank.jpg': A + '4c08688e-f0a2-468f-8e21-368a7bf5e3ab.jpeg',
  'w1-wcd-email.jpg': A + '4a75d252-611e-4a2c-8ac5-83bdb4b18e06.jpeg',
  'w1-wcd-compass.jpg': A + '79b06636-330e-4552-8215-890a1e9d4d25.jpeg',
  'w1-ov-registered.jpg': A + 'a8979965-6358-4cda-b438-84b8f78b338c.jpeg',
  'w1-ov-compliant.jpg': A + '02e18faa-646a-49fc-b267-385fa84b89d5.jpeg',
  'w1-ov-setup.jpg': A + '07e34d24-7b0f-4228-85ec-66df5f6406db.jpeg',
  'w1-hl-tracking.jpg': A + '67619929-5c91-4a61-9693-9ef4bf926a39.jpeg',
  'w1-hl-compass.jpg': A + '11a376a6-b220-4042-9763-b79f79a8a774.jpeg',
  // V1 · 01 Onboarding photo panels (Figma 81:1030)
  'v1-verify.jpg': A + '5faf65e7-fe08-43ae-91fc-19c6d084a998',
  'v1-about.jpg': A + '693d3826-3774-47c8-8c95-65d73f295cec',
  'v1-need.jpg': A + '5d74f79e-bab0-4354-b735-4226588bcc43',
  'v1-business.jpg': A + '05324c92-864b-4790-875a-556991b4b156',
  'bank-premiumtrust.png': A + '9a89448d-0c09-4148-a93b-3da92e0e6d14',
};

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100) throw new Error('empty response');
  return buf;
}

mkdirSync(DIR, { recursive: true });
await Promise.all(Object.entries(files).map(async ([name, url]) => {
  const out = `${DIR}/${name}`;
  if (existsSync(out)) return;
  for (const src of [url, LIVE + name]) {
    try { writeFileSync(out, await get(src)); console.log('fetched', name, src === url ? '(figma)' : '(live site)'); return; }
    catch (e) { console.warn('could not fetch', name, 'from', src.slice(0, 40), e.message); }
  }
}));
