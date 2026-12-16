// CAMA reference for Compass: the Companies and Allied Matters Act text, split into sections (cama.json),
// with a small keyword search so each question gets only the few sections it needs, not the whole statute.
// The text is the 1990 Act as printed in the Laws of the Federation 2004 (Cap. C20). CAMA 2020 replaced it,
// so the prompt tells Compass to say that and to have a filing agent confirm the current rule.
// cama.json (about 770 KB) is too big to ship inside the function, so it is read once per cold start from the
// repository at a fixed commit, and checked against its SHA-256 before use. If it can't be read, Compass answers
// without the statute rather than failing.

export type Section = { s: number; t: string; part: string; text: string };
export const SOURCE = "Companies and Allied Matters Act, Cap. C20, Laws of the Federation of Nigeria 2004 (the 1990 Act as amended)";
const COMMIT = "c78b2ebc3b9865601e6269d5d224451f4e2cab74";
const FILE = "supabase/functions/enc-ai/cama.json";
const HASH = "f3df5a143c4baf30d0232f8ee9c760cee6e633c5e0d8085994ba78175e5c57a7";
const URLS = [`https://cdn.jsdelivr.net/gh/bysurce/encirco@${COMMIT}/${FILE}`, `https://raw.githubusercontent.com/bysurce/encirco/${COMMIT}/${FILE}`];

const STOP = new Set("a an and are as at be been by can do does did for from has have how i if in is it its may me my of on or our shall should so such than that the their them then there these this those to under was we what when where which who will with would you your any all other not no into upon act section need needs get got want make one two year years old down up about tell say says rule rules law nigeria nigerian encirco".split(" "));
// Everyday words that are replaced, not kept, when expanded (the statute uses them in other senses).
const REPLACE = new Set(["close", "shut", "start", "owner", "owners", "fine", "late", "deadline", "minor", "age", "many", "much", "own", "ltd", "llc", "plc", "bn", "ngo", "cac", "agm", "egm"]);

// Everyday words mapped to the words the statute uses.
const SYN: Record<string, string[]> = {
  ltd: ["private", "limited", "company"], plc: ["public", "company"], llc: ["private", "limited", "company"],
  agm: ["annual", "general", "meeting"], egm: ["extraordinary", "general", "meeting"],
  shareholder: ["member", "members", "shareholder"], shareholders: ["members", "shareholders"], owner: ["member", "members"], owners: ["members"],
  cac: ["commission", "registrar"], register: ["registration", "register", "incorporate"], registering: ["registration", "incorporate"],
  incorporate: ["incorporation", "incorporate", "formation"], start: ["formation", "incorporation"], form: ["formation", "form"],
  bn: ["business", "name"], enterprise: ["business", "name"], ngo: ["incorporated", "trustees", "association"], trustees: ["trustees", "incorporated"],
  secretary: ["secretary", "secretaries"], auditor: ["auditor", "auditors", "audit"], accounts: ["accounts", "financial", "statements", "balance", "sheet"],
  dividend: ["dividends", "dividend", "profits"], capital: ["share", "capital", "authorised"], minimum: ["minimum", "authorised", "capital"],
  close: ["winding", "dissolution", "struck"], shut: ["winding", "dissolution"], wind: ["winding"], liquidate: ["winding", "liquidator", "liquidation"],
  rename: ["change", "name"], many: ["number"], much: ["amount"], foreigner: ["foreign", "alien"], foreigners: ["foreign", "alien"], own: ["member", "shares"], old: ["infant", "age"], young: ["infant", "age"], require: ["required"], required: ["required"], how: [], fine: ["penalty", "fine", "default"], late: ["default", "penalty", "fine"], deadline: ["within", "days", "time"],
  foreign: ["foreign", "alien", "company", "incorporated", "outside", "nigeria"], age: ["infant", "age", "eighteen"], minor: ["infant", "age"],
  remove: ["removal", "remove"], resign: ["resignation", "vacation", "office"], appoint: ["appointment", "appoint"],
  transfer: ["transfer", "shares"], allot: ["allotment", "allot"], debenture: ["debentures", "debenture"], loan: ["loans", "charges"], charge: ["charges", "registration"],
};

const stem = (w: string) => w.length > 4 ? w.replace(/(ings|ing|ies|es|s|ed|ly)$/, (m) => (m === "ies" ? "y" : "")) : w;
const words = (s: string) => s.toLowerCase().replace(/[‐-]/g, " ").match(/[a-z]+/g) || [];
const terms = (s: string) => words(s).filter((w) => !STOP.has(w) && w.length > 1).map(stem);

// BM25 index over title and text, built once per cold start.
type Doc = { tf: Map<string, number>; len: number; title: Set<string> };
type Index = { sections: Section[]; docs: Doc[]; avg: number; df: Map<string, number> };
function build(sections: Section[]): Index {
  const docs = sections.map((x) => { const tf = new Map<string, number>(); for (const w of terms(x.text)) tf.set(w, (tf.get(w) || 0) + 1); let len = 0; for (const v of tf.values()) len += v; return { tf, len, title: new Set(terms(x.t)) }; });
  const avg = docs.reduce((a, d) => a + d.len, 0) / docs.length;
  const df = new Map<string, number>(); for (const d of docs) for (const w of new Set([...d.tf.keys(), ...d.title])) df.set(w, (df.get(w) || 0) + 1);
  return { sections, docs, avg, df };
}
async function fetchIndex(): Promise<Index | null> {
  for (const url of URLS) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) continue;
      const buf = await r.arrayBuffer();
      const hex = [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (hex !== HASH) { console.error("cama.json hash mismatch", url); continue; }
      return build(JSON.parse(new TextDecoder().decode(buf)).sections);
    } catch (e) { console.error("cama.json fetch failed", url, String(e)); }
  }
  return null;
}
let IDX: Promise<Index | null> | null = null;
const index = async () => { IDX ??= fetchIndex(); const ix = await IDX; if (!ix) IDX = null; return ix; };

function expand(q: string): string[] {
  const out: string[] = [];
  for (const w of words(q)) { if (STOP.has(w) || w.length < 2) continue; if (!REPLACE.has(w)) out.push(stem(w)); for (const x of SYN[w] || []) out.push(stem(x)); }
  if (/\b\d{1,2}\s*(?:years?|yrs?)\b|\bunder\s*18\b|\bteen/i.test(q)) out.push("infant");
  return [...new Set(out)];
}

const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + " …");

/** The sections most relevant to a question (and named ones like "section 246"), as prompt text. Empty when nothing fits. */
export async function camaContext(q: string, { k = 4, max = 9000 } = {}): Promise<{ text: string; sections: number[] }> {
  const ix = await index(); if (!ix) return { text: "", sections: [] };
  const SECTIONS = ix.sections, DOCS = ix.docs, AVG = ix.avg;
  const idf = (w: string) => { const n = ix.df.get(w) || 0; return Math.log(1 + (DOCS.length - n + 0.5) / (n + 0.5)); };
  const named = [...q.matchAll(/\b(?:section|sec\.?|s\.)\s*(\d{1,3})\b/gi)].map((m) => +m[1]).filter((n) => SECTIONS.some((x) => x.s === n));
  const qt = expand(q);
  const scored = DOCS.map((d, i) => {
    let sc = 0;
    for (const w of qt) { const f = d.tf.get(w); if (f) sc += idf(w) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.len / AVG)); if (d.title.has(w)) sc += 2.5 * idf(w); }
    return { i, sc };
  }).sort((a, b) => b.sc - a.sc);
  const best = scored[0]?.sc || 0;
  const pick = [...named.map((n) => SECTIONS.findIndex((x) => x.s === n))];
  for (const { i, sc } of scored) { if (pick.length >= k + named.length) break; if (sc >= 6 && sc >= best * 0.45 && !pick.includes(i)) pick.push(i); }
  if (!pick.length) return { text: "", sections: [] };
  let budget = max; const parts: string[] = []; const shown: number[] = [];
  for (const i of pick) {
    if (budget < 400) break;
    const x = SECTIONS[i]; const body = clip(x.text, Math.min(3200, budget - 200));
    const chunk = `Section ${x.s}. ${x.t}${x.part ? ` (${x.part})` : ""}\n${body}`; parts.push(chunk); shown.push(x.s); budget -= chunk.length;
  }
  return { text: parts.join("\n\n"), sections: shown };
}
