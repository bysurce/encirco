// Compass: Encirco's AI answers. The key lives only in this function's secrets
// (ANTHROPIC_API_KEY, OPENAI_API_KEY or GEMINI_API_KEY); the browser never sees it.
//  GET  → { provider } (which key is set, never its value)
//  POST { mode: 'ask' | 'vault', q, history?, business_id? } with the user's session → { text, provider, cites }
// Answers are built only from the signed-in user's own records (read with their session, so RLS applies),
// plus, in Ask mode, the few sections of the Companies and Allied Matters Act that fit the question (cama.ts).
// Compass can't file, pay or change anything; it points to the flow that does. The one exception is a booking setup it drafts,
// which the owner creates with a tap (the app does the writing, with their session).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.50.0";
import { camaContext, SOURCE } from "./cama.ts";
import { shape, SYSTEM } from "./prompt.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const DAILY = Number(Deno.env.get("AI_DAILY_LIMIT") || 200);
const FREE_MONTHLY = Number(Deno.env.get("AI_FREE_MONTHLY") || 20);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "content-type": "application/json" } });

function provider(): { name: string; key: string } | null {
  for (const [name, env] of [["anthropic", "ANTHROPIC_API_KEY"], ["openai", "OPENAI_API_KEY"], ["gemini", "GEMINI_API_KEY"]]) {
    const key = Deno.env.get(env)?.trim();
    if (key) return { name, key };
  }
  return null;
}

type Msg = { role: "user" | "assistant"; content: string };
const MODELS: Record<string, string[]> = {
  anthropic: ["claude-sonnet-5-5", "claude-sonnet-4-5", "claude-3-5-haiku-latest"],
  openai: ["gpt-5-mini", "gpt-4.1-mini", "gpt-4o-mini"],
  gemini: ["gemini-2.5-flash", "gemini-2.0-flash"],
};

class ModelMissing extends Error {}
async function call(p: { name: string; key: string }, model: string, system: string, msgs: Msg[]): Promise<string> {
  let r: Response;
  if (p.name === "anthropic") {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": p.key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 3000, system, messages: msgs }),
    });
  } else if (p.name === "openai") {
    r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${p.key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, max_completion_tokens: 4000, messages: [{ role: "system", content: system }, ...msgs] }),
    });
  } else {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": p.key, "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 3000 },
      }),
    });
  }
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = String(body?.error?.message || body?.error?.type || r.status);
    if (r.status === 404 || /model/i.test(msg) && /not.?found|does not exist|invalid|unknown/i.test(msg)) throw new ModelMissing(msg);
    if (r.status === 401 || r.status === 403) throw new Error("key_rejected");
    if (r.status === 429) throw new Error("provider_busy");
    throw new Error(`provider_error: ${msg.slice(0, 160)}`);
  }
  const text = p.name === "anthropic" ? (body.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("")
    : p.name === "openai" ? body.choices?.[0]?.message?.content || ""
    : (body.candidates?.[0]?.content?.parts || []).map((x: { text?: string }) => x.text || "").join("");
  const out = String(text).trim();
  if (body.stop_reason === "max_tokens" || body.choices?.[0]?.finish_reason === "length") console.error("enc-ai cut", model);
  if (!out) console.error("enc-ai empty", model, JSON.stringify({ stop: body.stop_reason || body.choices?.[0]?.finish_reason || body.candidates?.[0]?.finishReason, types: (body.content || []).map((c: { type: string }) => c.type) }));
  return out;
}

async function ask(p: { name: string; key: string }, system: string, msgs: Msg[]) {
  const pinned = Deno.env.get("AI_MODEL")?.trim();
  for (const m of pinned ? [pinned] : MODELS[p.name]) {
    try { const t = await call(p, m, system, msgs); if (t || pinned) return t; } catch (e) { if (!(e instanceof ModelMissing) || pinned) throw e; }
  }
  return "";
}

// Live plans and published guides, so Compass quotes today's plan prices and can point to the right article.
let pubCache: { at: number; v: { plans: Record<string, unknown>[]; guides: { title: string; url: string }[] } } | null = null;
async function publicContext() {
  if (pubCache && Date.now() - pubCache.at < 10 * 60e3) return pubCache.v;
  const [pl, po] = await Promise.all([
    admin.from("enc_plans").select("name, price_label, price_monthly_ngn, price_yearly_ngn").eq("published", true).order("sort"),
    admin.from("enc_posts").select("slug, title, seo_title").eq("published", true).order("published_at", { ascending: false }).limit(40),
  ]);
  const v = { plans: pl.data || [], guides: (po.data || []).map((x) => ({ title: String(x.seo_title || x.title), url: `/blog/${x.slug}/` })) };
  pubCache = { at: Date.now(), v };
  return v;
}

async function records(token: string, uid: string, bizId?: string) {
  const u = createClient(URL_, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const [pr, bz, fl, dc, px, iv, cu, bp, et, bk] = await Promise.all([
    u.from("enc_profiles").select("full_name, plan, workspace_name").eq("id", uid).maybeSingle(),
    u.from("enc_businesses").select("id, name, kind, rc_number, status, industry, state, registered, created_at, kyb_status, kyb_note").order("created_at").limit(20),
    u.from("enc_filings").select("id, business_id, filing_slug, title, status, payment_status, amount_ngn, query_text, updated_at, rc_number, data").order("updated_at", { ascending: false }).limit(30),
    u.from("enc_documents").select("business_id, folder, name, kind, expires_on, created_at").order("created_at", { ascending: false }).limit(120),
    u.from("enc_filing_prices").select("slug, service, total_ngn, typical_time").eq("published", true),
    u.from("enc_invoices").select("id, number, customer_id, status, issue_date, due_date, items, vat_rate, wht_rate, paid_amount, paid_at").eq("owner_id", uid).neq("status", "draft").order("seq", { ascending: false }).limit(60),
    u.from("enc_customers").select("id, name").eq("owner_id", uid).limit(500),
    u.from("enc_booking_pages").select("slug, title").eq("owner_id", uid).maybeSingle(),
    u.from("enc_event_types").select("title, duration_min, price, locations, visible").eq("owner_id", uid).order("position").limit(20),
    u.from("enc_bookings").select("id", { count: "exact", head: true }).eq("owner_id", uid).neq("status", "cancelled").gte("start_at", new Date().toISOString()),
  ]);
  return shape({ profile: pr.data, businesses: bz.data || [], filings: fl.data || [], documents: dc.data || [], prices: px.data || [], invoices: iv.data || [], customers: cu.data || [],
    booking: { page: bp.data, events: et.data || [], upcoming: bk.count ?? 0 } }, bizId);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const p = provider();
  if (req.method === "GET") return json({ provider: p?.name ?? null });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!p) return json({ error: "not_configured" }, 503);

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(token);
  const uid = who?.user?.id;
  if (!uid) return json({ error: "signin" }, 401);

  let body: { mode?: string; q?: string; history?: Msg[]; business_id?: string };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const q = String(body.q || "").trim().slice(0, 2000);
  if (!q) return json({ error: "empty" }, 400);
  const mode = body.mode === "vault" ? "vault" : "ask";

  // Free: 20 questions a month, as the pricing page says. Growth, Scale and trials: unlimited, with a daily fair-use cap.
  const { data: prof } = await admin.from("enc_profiles").select("*").eq("id", uid).maybeSingle();
  const onTrial = prof?.trial_ends_at && new Date(prof.trial_ends_at) > new Date();
  const free = !prof?.plan || prof.plan === "starter" || (prof.trial_ends_at && !onTrial && prof.trial_used && !prof.paid);
  const since = new Date(Date.now() - (free ? 30 : 1) * 864e5).toISOString();
  const { count } = await admin.from("enc_ai_usage").select("id", { count: "exact", head: true }).eq("user_id", uid).gte("at", since);
  if (free && (count ?? 0) >= FREE_MONTHLY) return json({ error: "limit_free", limit: FREE_MONTHLY }, 429);
  if (!free && (count ?? 0) >= DAILY) return json({ error: "limit", limit: DAILY }, 429);

  const hist = (Array.isArray(body.history) ? body.history : []).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-8).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  while (hist.length && hist[0].role !== "user") hist.shift();
  const msgs: Msg[] = [...hist, { role: "user", content: q }];

  // The question plus the last thing the user asked, so a follow-up like "and for a plc?" keeps its topic.
  const prev = [...hist].reverse().find((m) => m.role === "user")?.content || "";
  try {
    const [data, law, extra] = await Promise.all([
      records(token, uid, body.business_id),
      mode === "ask" ? camaContext(`${q} ${prev.slice(0, 300)}`) : Promise.resolve({ text: "", sections: [] as number[] }),
      publicContext(),
    ]);
    const text = await ask(p, SYSTEM(mode, data, law.text, SOURCE, { ...extra, bookingSetup: mode === "ask" }), msgs);
    await admin.from("enc_ai_usage").insert({ user_id: uid, mode, provider: p.name });
    return json({ text: text || "I couldn’t come up with an answer to that. Try asking another way.", provider: p.name, cites: law.sections });
  } catch (e) {
    const m = String((e as Error).message || e);
    console.error("enc-ai", m);
    return json({ error: m.startsWith("key_rejected") ? "key_rejected" : m.startsWith("provider_busy") ? "busy" : m === "no_model" ? "no_model" : "failed" }, 502);
  }
});
