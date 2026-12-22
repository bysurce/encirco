// "Ask about Encirco" on the website: visitors who aren't signed in get short general answers (services, prices,
// what a filing needs) from public facts only, using the same Compass voice and the same AI key as enc-ai.
// Rate limited per hashed IP (10 an hour) and site-wide (600 a day); nothing about the visitor is stored but that hash.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.50.0";
import { shape, SYSTEM } from "./prompt.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "content-type": "application/json" } });

// Several AIs can be plugged in: every provider with a key set is used, in the order SITE_AI_ORDER gives
// (default Gemini, then Claude, then GPT). If one is down or busy, the next one answers.
const ENV: Record<string, string> = { gemini: "GEMINI_API_KEY", anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY" };
function providers(): { name: string; key: string }[] {
  const order = (Deno.env.get("SITE_AI_ORDER") || "gemini,anthropic,openai").split(",").map((x) => x.trim()).filter((x) => ENV[x]);
  return order.map((name) => ({ name, key: Deno.env.get(ENV[name])?.trim() || "" })).filter((x) => x.key);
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
      body: JSON.stringify({ model, max_tokens: 800, system, messages: msgs }),
    });
  } else if (p.name === "openai") {
    r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${p.key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, max_completion_tokens: 1000, messages: [{ role: "system", content: system }, ...msgs] }),
    });
  } else {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": p.key, "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 1000 },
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
  return String(text).trim();
}

async function ask(p: { name: string; key: string }, system: string, msgs: Msg[]) {
  const pinned = Deno.env.get("AI_MODEL")?.trim();
  for (const m of pinned ? [pinned] : MODELS[p.name]) {
    try { return await call(p, m, system, msgs); } catch (e) { if (!(e instanceof ModelMissing) || pinned) throw e; }
  }
  throw new Error("no_model");
}


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const list = providers();
  if (!list.length) return json({ error: "not_configured" }, 503);
  let body: { q?: string; history?: Msg[] };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const q = String(body.q || "").trim().slice(0, 500);
  if (!q) return json({ error: "empty" }, 400);
  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "unknown").split(",")[0].trim();
  const ipHash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("enc-site:" + ip)))).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
  const hour = new Date(Date.now() - 36e5).toISOString(), day = new Date(Date.now() - 864e5).toISOString();
  const [{ count: mine }, { count: all }] = await Promise.all([
    admin.from("enc_ai_public").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("at", hour),
    admin.from("enc_ai_public").select("id", { count: "exact", head: true }).gte("at", day),
  ]);
  if ((mine ?? 0) >= 10 || (all ?? 0) >= 600) return json({ error: "limit" }, 429);
  const hist = (Array.isArray(body.history) ? body.history : []).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-4).map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
  while (hist.length && hist[0].role !== "user") hist.shift();
  try {
    const { data: prices } = await admin.from("enc_filing_prices").select("slug, service, total_ngn, typical_time").eq("published", true);
    const data = shape({ profile: null, businesses: [], filings: [], documents: [], prices: prices || [] });
    const sys = SYSTEM("ask", data) + `

About Encirco (use these facts; they are current):
- What it does: registers Nigerian businesses with the Corporate Affairs Commission (business names and limited companies), SCUML certificates from the SCUML office, trademarks, business bank accounts with 20+ partner banks (GTBank, Moniepoint, Sterling, UBA, PremiumTrust and more), business email at your own domain, and annual returns. One account, and Queen, a real agent, files and keeps you posted.
- Prices (all in, no hidden fees): business name ₦40,000 (1-3 days); limited company ₦50,000 with ₦1M share capital, each extra ₦1M of shares ₦20,000 (2-5 days); SCUML ₦55,000 (3-5 days). Plans: Free (pay per filing), Growth takes 10% off every filing and files annual returns, Scale takes 20% off. See /pricing/.
- Referral programme (for bankers, account officers, relationship managers, marketers, accountants and business advisers in Nigeria): it's free to join at /refer/. You get a referral link and a Partner portal in about two minutes. You earn 20% commission on every business name, limited company and SCUML filing a customer you referred pays for. Customers pay the same price as everyone else. You can share your link, or register the business for your customer yourself in the Partner portal (the customer doesn't need to sign in; they get emails at each step and their certificate). Commission shows in your portal, becomes available when the filing is approved, and you request a payout to your bank account. Questions: hello@encir.co.
- Compass AI is Encirco's assistant. Encirco is owned by Surce Inc. Registrations are filed by The Firm & Exists Partners, CAC-accredited agent no. 4858701.
- Getting started: create a free account at /signup/ (30 seconds), or book a call at /call.

This person is a visitor on the encir.co website and is NOT signed in, so you have no records for them: ignore the parts above about their records and needs_attention. Answer generally and briefly (under 90 words). Prices are all-in; never split out government fees. Say "the SCUML office", never EFCC. Encirco is owned by Surce Inc. Registrations are filed by The Firm & Exists Partners, CAC-accredited agent no. 4858701. When they want to start something, the next step is /signup/ (it takes 30 seconds); for referring and earning it is /refer/. Plain text only.`;
    let text = "", used = "", last: unknown = null;
    for (const p of list) {
      try { text = await ask(p, sys, [...hist, { role: "user", content: q }]); used = p.name; if (text) break; } catch (e) { last = e; console.error("enc-site-ask", p.name, String((e as Error).message || e)); }
    }
    if (!used) throw last || new Error("no_provider");
    await admin.from("enc_ai_public").insert({ ip_hash: ipHash });
    return json({ text: text || "I couldn’t answer that. Try asking another way.", provider: used });
  } catch (e) {
    console.error("enc-site-ask", String((e as Error).message || e));
    return json({ error: "failed" }, 502);
  }
});
