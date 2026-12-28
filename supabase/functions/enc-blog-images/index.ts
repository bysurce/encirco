// Stores blog cover photos in the public enc-blog bucket (covers/<name>.jpg).
// Auth: the database's x-enc-secret, or a short-lived single-purpose task token (enc_task_tokens, purpose blog-images).
// Body: { token?, items: [{ name, url }] } (Freepik / Magnific / Pexels hosts only) or { token?, items: [{ name, data }] } (base64 JPEG, max 3 MB).
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const okHost = (h: string) => h === "images.pexels.com" || h === "img.magnific.com" || h === "img.freepik.com" || /^downloadscdn\d*\.(magnific|freepik)\.com$/.test(h);
const CORS = { "Access-Control-Allow-Origin": "https://www.magnific.com", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));
  const { data: want } = await db.rpc("enc_secret", { secret_name: "enc_notify_secret" });
  let allowed = Boolean(want) && req.headers.get("x-enc-secret") === want;
  if (!allowed && typeof body.token === "string") { const { data } = await db.rpc("enc_use_task_token", { p_token: body.token, p_purpose: "blog-images" }); allowed = data === true; }
  if (!allowed) return json({ error: "unauthorized" }, 401);
  const out: Record<string, string> = {};
  for (const it of (Array.isArray(body.items) ? body.items : []).slice(0, 20)) {
    const name = String(it?.name || "").replace(/[^a-z0-9-]/g, "").slice(0, 100);
    try {
      if (!name) { out["?"] = "no name"; continue; }
      let bytes: Uint8Array; let type = "image/jpeg";
      if (typeof it.data === "string") {
        bytes = Uint8Array.from(atob(it.data.replace(/^data:image\/jpeg;base64,/, "")), (c) => c.charCodeAt(0));
        if (bytes.length > 3 * 1024 * 1024 || bytes[0] !== 0xff || bytes[1] !== 0xd8) { out[name] = "not a jpeg under 3 MB"; continue; }
      } else {
        const u = new URL(String(it.url));
        if (u.protocol !== "https:" || !okHost(u.host)) { out[name] = "refused"; continue; }
        const r = await fetch(u.href);
        type = r.headers.get("content-type") || "";
        if (!r.ok || !/^image\/(jpeg|png|webp)/.test(type)) { out[name] = `fetch ${r.status} ${type}`; continue; }
        bytes = new Uint8Array(await r.arrayBuffer());
        if (bytes.length > 5 * 1024 * 1024) { out[name] = "too big"; continue; }
      }
      const up = await db.storage.from("enc-blog").upload(`covers/${name}.jpg`, bytes, { contentType: type, upsert: true, cacheControl: "3600" });
      out[name] = up.error ? `upload ${up.error.message}` : `ok ${bytes.length}`;
    } catch (e) { out[name || "?"] = `error ${(e as Error).message}`; }
  }
  return json({ ok: true, out });
});
