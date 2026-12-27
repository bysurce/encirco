// Serves the unlisted pitch deck at encir.co/deck/f/<file> (Vercel rewrites to this function).
// The deck lives in the private "deck" storage bucket, so it never sits in the public GitHub repository.
// Admins replace it from Ops → Pitch deck (f-ops-k.js), which writes slides 01.webp…NN.webp, og.jpg, deck.pdf and
// manifest.json ({ pages, pdf_name, updated_at }). Only those names can be read; everything is marked noindex.
const SB = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LEGACY = { pages: 14, pdf_name: "Encirco-Deck-2027.pdf", updated_at: "2026-12-27T20:00:00Z" };
const NOINDEX = { "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff" };

const auth = { apikey: SRK, Authorization: `Bearer ${SRK}` };
const object = (name: string) => fetch(`${SB}/storage/v1/object/deck/${encodeURIComponent(name)}`, { headers: auth });
const db = (path: string, init: RequestInit = {}) => fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { ...auth, "Content-Type": "application/json", ...(init.headers || {}) } });
const json = (o: unknown) => new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...NOINDEX } });
const missing = () => new Response("Not found", { status: 404, headers: NOINDEX });

async function manifest() {
  const r = await object("manifest.json");
  if (!r.ok) return LEGACY;
  try { const m = await r.json(); return { pages: Math.max(1, Math.min(99, Number(m.pages) || LEGACY.pages)), pdf_name: String(m.pdf_name || "Encirco-Deck.pdf"), updated_at: String(m.updated_at || "") }; } catch { return LEGACY; }
}

Deno.serve(async (req) => {
  const name = decodeURIComponent(new URL(req.url).pathname.split("/").pop() || "");
  // Public view count: GET reads it, POST adds one (the page sends POST once per browser).
  if (name === "views") {
    if (req.method === "POST") { const r = await db("rpc/enc_page_count_bump", { method: "POST", body: JSON.stringify({ p_key: "deck" }) }); return json({ views: Number(await r.json()) || 0 }); }
    const r = await db("enc_page_counts?key=eq.deck&select=views"); const [row] = r.ok ? await r.json() : []; return json({ views: Number(row?.views) || 0 });
  }
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: NOINDEX });
  if (name === "manifest.json") return json(await manifest());

  let type = "", file = name, disposition = "";
  const slide = name.match(/^(\d\d)\.webp$/);
  if (slide) { const m = await manifest(); if (Number(slide[1]) < 1 || Number(slide[1]) > m.pages) return missing(); type = "image/webp"; }
  else if (name === "og.jpg") type = "image/jpeg";
  else if (name === "deck.pdf" || name === LEGACY.pdf_name) {
    const m = await manifest(); type = "application/pdf"; file = "deck.pdf"; disposition = `inline; filename="${m.pdf_name.replace(/[^\w.\- ]/g, "")}"`;
  } else return missing();

  let r = await object(file);
  if (!r.ok && file === "deck.pdf") r = await object(LEGACY.pdf_name); // the first deck was stored under its own name
  if (!r.ok) return missing();
  return new Response(req.method === "HEAD" ? null : r.body, {
    headers: {
      "Content-Type": type,
      // Slides change when an admin uploads a new deck; the page asks for ?v=<updated_at>, so caches stay short.
      "Cache-Control": "public, max-age=300, s-maxage=300",
      ...NOINDEX,
      ...(disposition ? { "Content-Disposition": disposition } : {}),
    },
  });
});
