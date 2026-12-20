// Short links on encir.co (e.g. /commune) that point wherever the admin console says.
// The target lives in site settings as "<slug>_url" (Website & CMS → Site settings), so it can change without a deploy.
const SB = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SLUGS = ["commune", "call"];
Deno.serve(async (req) => {
  const slug = new URL(req.url).pathname.replace(/\/+$/, "").split("/").pop() || "";
  let to = "https://encir.co/";
  if (SLUGS.includes(slug)) {
    const r = await fetch(`${SB}/rest/v1/enc_site_settings?select=value&key=eq.${slug}_url`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } }).catch(() => null);
    const [row] = r?.ok ? await r.json() : [];
    const v = String(row?.value || "").trim();
    if (/^https:\/\//i.test(v)) to = v;
  }
  return new Response(null, { status: 302, headers: { Location: to, "Cache-Control": "no-store" } });
});
