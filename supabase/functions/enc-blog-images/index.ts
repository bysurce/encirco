// Copies licensed stock photos (Freepik / Magnific image hosts only) into the public enc-blog bucket.
// Called from the database with the shared x-enc-secret; body: { items: [{ name, url }] }.
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const HOSTS = new Set(["img.magnific.com", "img.freepik.com"]);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const { data: want } = await db.rpc("enc_secret", { secret_name: "enc_notify_secret" });
  if (!want || req.headers.get("x-enc-secret") !== want) return json({ error: "unauthorized" }, 401);
  const { items } = await req.json().catch(() => ({ items: [] }));
  const out: Record<string, string> = {};
  for (const it of (Array.isArray(items) ? items : []).slice(0, 20)) {
    try {
      const u = new URL(String(it.url));
      const name = String(it.name || "").replace(/[^a-z0-9-]/g, "").slice(0, 100);
      if (u.protocol !== "https:" || !HOSTS.has(u.host) || !name) { out[name || "?"] = "refused"; continue; }
      const r = await fetch(u.href);
      const type = r.headers.get("content-type") || "";
      if (!r.ok || !type.startsWith("image/")) { out[name] = `fetch ${r.status}`; continue; }
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.length > 5 * 1024 * 1024) { out[name] = "too big"; continue; }
      const path = `covers/${name}.jpg`;
      const up = await db.storage.from("enc-blog").upload(path, bytes, { contentType: type, upsert: true, cacheControl: "31536000" });
      out[name] = up.error ? `upload ${up.error.message}` : db.storage.from("enc-blog").getPublicUrl(path).data.publicUrl;
    } catch (e) { out[String(it.name)] = `error ${(e as Error).message}`; }
  }
  return json({ ok: true, out });
});
