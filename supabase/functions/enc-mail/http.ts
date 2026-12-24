// Credentials for enc-mail: Vault secrets, the Delivrie API, Encirco's own email and the Compass model.
import { createClient } from "npm:@supabase/supabase-js@2.50.0";
import { Webhook } from "npm:standardwebhooks@1.0.0";
// deno-lint-ignore no-explicit-any
type Any = any;
export class Oops extends Error { constructor(m: string, public status = 400) { super(m); } }
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const API = "https://delivrie.io/api";
const textOf = (h: string) => String(h || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const cache = new Map<string, string>();
export async function secret(name: string): Promise<string> {
  if (cache.has(name)) return cache.get(name)!;
  const { data } = await db.rpc("enc_secret", { secret_name: name });
  if (data) cache.set(name, data);
  return data || "";
}

// ---------- Delivrie ----------
export async function dlv(method: string, path: string, body?: unknown, account?: string, extra: Record<string, string> = {}): Promise<Any> {
  const key = await secret("enc_mail_delivrie_key");
  if (!key) throw new Oops("Business email isn't switched on yet. Our team has been told.", 503);
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(account ? { "Delivrie-Account": account } : {}), ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const t = await r.text();
  let j: Any = null; try { j = t ? JSON.parse(t) : null; } catch { j = { message: t }; }
  if (!r.ok) {
    console.error("delivrie", method, path, r.status, t.slice(0, 400));
    const e = new Oops(j?.message || `Delivrie ${r.status}`, r.status >= 500 ? 502 : 400) as Oops & { code?: string; http?: number };
    e.code = j?.name; e.http = r.status; throw e;
  }
  return j;
}
export const account = async (owner: string, name: string) => {
  await dlv("POST", "/sub-accounts", { name: name.slice(0, 80) || "Encirco customer", client_id: owner, create_api_key: false, metadata: { source: "encirco" } });
  return owner;
};

// Encirco's own email (the existing send-only key), for invites and tests.
export async function encMail(to: string, subject: string, html: string) {
  const key = await secret("enc_delivrie_api_key");
  if (!key) throw new Oops("Email isn't set up.", 503);
  const r = await fetch(`${API}/emails`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: "Encirco <hello@encir.co>", to: [to], subject, html, text: textOf(html), tags: [{ name: "category", value: "business_email" }] }) });
  if (!r.ok) throw new Oops("We couldn't send that email. Try again.");
}
export async function model(system: string, user: string): Promise<string> {
  const a = Deno.env.get("ANTHROPIC_API_KEY")?.trim(), o = Deno.env.get("OPENAI_API_KEY")?.trim();
  if (a) {
    for (const mdl of ["claude-sonnet-5-5", "claude-sonnet-4-5", "claude-3-5-haiku-latest"]) {
      const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": a, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: JSON.stringify({ model: mdl, max_tokens: 900, system, messages: [{ role: "user", content: user }] }) });
      if (r.status === 404) continue;
      const j = await r.json(); if (!r.ok) throw new Oops("Compass is busy. Try again in a minute.", 502);
      return (j.content || []).filter((c: Any) => c.type === "text").map((c: Any) => c.text).join("");
    }
  }
  if (o) {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${o}`, "content-type": "application/json" }, body: JSON.stringify({ model: "gpt-4.1-mini", messages: [{ role: "system", content: system }, { role: "user", content: user }] }) });
    const j = await r.json(); if (!r.ok) throw new Oops("Compass is busy. Try again in a minute.", 502);
    return j.choices?.[0]?.message?.content || "";
  }
  throw new Oops("Compass isn't available right now.", 503);
}

// Each domain's Delivrie webhook is signed with its own secret, kept in enc_mail_secrets (service role only).
export async function saveHook(domainId: string, wh: Any) {
  await db.from("enc_mail_secrets").upsert({ domain_id: domainId, webhook_id: wh.id, webhook_secret: wh.signing_secret });
}
export async function readHook(domainId: string, raw: string, headers: Headers): Promise<Any | null> {
  const { data } = await db.from("enc_mail_secrets").select("webhook_secret").eq("domain_id", domainId).maybeSingle();
  if (!data?.webhook_secret) return null;
  try { return new Webhook(data.webhook_secret.replace(/^whsec_/, "")).verify(raw, Object.fromEntries(headers)); } catch { return null; }
}
// A Delivrie key limited to one inbox: the password for IMAP and SMTP in mail apps. Shown to the person once.
export async function appKey(owner: string, address: string) {
  const k = await dlv("POST", "/api-keys", { name: `Mail apps · ${address}`, inbox: address }, owner);
  return { id: k.id as string, login: { password: k.token as string } };
}
