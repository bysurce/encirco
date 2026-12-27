// Serves the unlisted pitch deck at encir.co/deck/f/<file> (Vercel rewrites to this function).
// The deck lives in the private "deck" storage bucket, so it never sits in the public GitHub repository.
// Only the files listed here can be read; everything is marked noindex.
const SB = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FILES: Record<string, string> = { "og.jpg": "image/jpeg", "Encirco-Deck-2027.pdf": "application/pdf" };
for (let i = 1; i <= 14; i++) FILES[`${String(i).padStart(2, "0")}.webp`] = "image/webp";

const db = (path: string, init: RequestInit = {}) => fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, "Content-Type": "application/json", ...(init.headers || {}) } });
const json = (o: unknown) => new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });

Deno.serve(async (req) => {
  const name = decodeURIComponent(new URL(req.url).pathname.split("/").pop() || "");
  // Public view count: GET reads it, POST adds one (the page sends POST once per browser).
  if (name === "views") {
    if (req.method === "POST") { const r = await db("rpc/enc_page_count_bump", { method: "POST", body: JSON.stringify({ p_key: "deck" }) }); return json({ views: Number(await r.json()) || 0 }); }
    const r = await db("enc_page_counts?key=eq.deck&select=views"); const [row] = r.ok ? await r.json() : []; return json({ views: Number(row?.views) || 0 });
  }
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  const type = FILES[name];
  if (!type) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow" } });
  const r = await fetch(`${SB}/storage/v1/object/deck/${encodeURIComponent(name)}`, { headers: { apikey: SRK, Authorization: `Bearer ${SRK}` } });
  if (!r.ok) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow" } });
  return new Response(req.method === "HEAD" ? null : r.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=300, s-maxage=3600",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      ...(type === "application/pdf" ? { "Content-Disposition": `inline; filename="${name}"` } : {}),
    },
  });
});
