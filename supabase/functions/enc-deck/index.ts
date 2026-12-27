// Serves the unlisted pitch deck at encir.co/deck/f/<file> (Vercel rewrites to this function).
// The deck lives in the private "deck" storage bucket, so it never sits in the public GitHub repository.
// Only the files listed here can be read; everything is marked noindex.
const SB = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FILES: Record<string, string> = { "og.jpg": "image/jpeg", "Encirco-Deck-2027.pdf": "application/pdf" };
for (let i = 1; i <= 14; i++) FILES[`${String(i).padStart(2, "0")}.webp`] = "image/webp";

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  const name = decodeURIComponent(new URL(req.url).pathname.split("/").pop() || "");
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
