// Paystack checkout for filing payments.
//  POST {action:'init', filing_id, return_to}  (signed-in customer, or a marketer paying for a customer's filing) → { url } to Paystack checkout, or { paid:true } if nothing to pay
//  POST {action:'verify', reference}            (signed-in customer) → { status } after checking with Paystack
//  POST {action:'wallet_init', partner_id, amount, return_to} (partner member) → { url } to top up the partner's prepaid wallet
//  POST from Paystack with x-paystack-signature  → webhook, marks the filing paid / credits the wallet on charge.success
//  POST {action:'reconcile'} with x-enc-secret    → (pg_cron, every 5 min) re-checks started payments whose customer never came back
//  POST {action:'status'}                        (staff) → { mode, keys: { test, live } }
// Test or real money: finance switches enc_payment_config.mode in the admin console. Each payment remembers the mode it
// started in, so switching never strands a checkout that's already open.
// The amount always comes from the database (enc_request_payment), never from the browser.
// A filing is only marked paid after Paystack itself confirms a successful NGN charge for exactly that amount.
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const PSK = Deno.env.get("PAYSTACK_SECRET_KEY") || "";
type Mode = "test" | "live";
const KEYS: Record<Mode, string> = {
  test: Deno.env.get("PAYSTACK_SECRET_KEY_TEST") || (PSK.startsWith("sk_test_") ? PSK : ""),
  live: Deno.env.get("PAYSTACK_SECRET_KEY_LIVE") || (PSK.startsWith("sk_live_") ? PSK : ""),
};
async function currentMode(): Promise<Mode> {
  const { data } = await admin.from("enc_payment_config").select("mode").maybeSingle();
  return data?.mode === "live" ? "live" : "test";
}
const modeOfRef = async (ref: string): Promise<Mode | null> => {
  const { data } = await admin.from("enc_paystack_pending").select("mode").eq("reference", ref).maybeSingle();
  return data?.mode === "live" || data?.mode === "test" ? data.mode : null;
};
// Verify with the key the payment started under; older payments without a record try both.
async function verifyRef(ref: string) {
  const m = await modeOfRef(ref);
  const order: Mode[] = m ? [m] : ["live", "test"];
  let last: unknown = null;
  for (const k of order) { if (!KEYS[k]) continue; try { return await ps(`/transaction/verify/${encodeURIComponent(ref)}`, {}, k); } catch (e) { last = e; } }
  throw last || new Error("Payments aren’t set up for this mode yet.");
}
const ORIGINS = ["https://encir.co", "https://www.encir.co", "https://encircov2.vercel.app"];
const admin = createClient(SB_URL, SRK, { auth: { persistSession: false } });

const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

async function ps(path: string, init: RequestInit = {}, mode: Mode = "test") {
  const key = KEYS[mode];
  if (!key) throw new Error(mode === "live" ? "Real-money payments aren’t set up yet." : "Test payments aren’t set up yet.");
  const r = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b.status === false) throw new Error(b.message || `Paystack error ${r.status}`);
  return b.data;
}

async function hmac512(body: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Credit a partner wallet from a Paystack transaction. Paystack test-mode money only ever reaches the
// test ledger, never the live balance. Safe to call more than once (the reference is unique).
async function settleWallet(tx: Record<string, any>) {
  const pid = tx?.metadata?.wallet_partner_id;
  const amount = Math.floor(Number(tx.amount) / 100);
  if (!pid || !(amount > 0)) return "unknown";
  const { error } = await admin.rpc("enc_wallet_topup", { p_partner: pid, p_live: tx.domain === "live", p_amount: amount, p_reference: `ps_${tx.reference}`, p_by: tx?.metadata?.user_id || null });
  if (error) throw error;
  await done(tx.reference, "paid");
  return "paid";
}

// Mark a filing paid from a Paystack transaction object. Safe to call more than once.
async function settle(tx: Record<string, any>) {
  if (tx?.status !== "success" || tx?.currency !== "NGN") return "not_paid";
  if (tx?.metadata?.kind === "wallet_topup") return settleWallet(tx);
  const fid = tx?.metadata?.filing_id;
  if (!fid) return "unknown";
  const { data: f } = await admin.from("enc_filings").select("id, amount_ngn, payment_status, data").eq("id", fid).maybeSingle();
  if (!f) return "unknown";
  if (f.payment_status === "paid") { await done(tx.reference, "paid"); return "paid"; }
  if (Number(tx.amount) !== Number(f.amount_ngn) * 100) {
    await admin.from("enc_filing_events").insert({ filing_id: f.id, kind: "payment", title: "Payment needs a check", detail: `Paystack ${tx.reference} was for ₦${(Number(tx.amount) / 100).toLocaleString("en-NG")}, the filing is ₦${Number(f.amount_ngn).toLocaleString("en-NG")}` });
    await done(tx.reference, "mismatch");
    return "mismatch";
  }
  const data = { ...(f.data || {}), paystack: { reference: tx.reference, channel: tx.channel, paid_at: tx.paid_at || tx.paidAt || null } };
  const { error } = await admin.from("enc_filings")
    .update({ payment_status: "paid", payment_method: "card", paid_at: tx.paid_at || tx.paidAt || new Date().toISOString(), updated_at: new Date().toISOString(), data })
    .eq("id", f.id).neq("payment_status", "paid");
  if (error) throw error;
  if (tx.domain !== "live") await admin.from("enc_filing_events").insert({ filing_id: f.id, kind: "payment", title: "Test payment, not real money", detail: `Paystack test mode · ${tx.reference}` });
  await done(tx.reference, "paid");
  return "paid";
}

// Started payments, so a background check can settle them if the customer never returns to encir.co.
const track = (reference: string, kind: "filing" | "wallet", mode: Mode, extra: Record<string, unknown>) =>
  admin.from("enc_paystack_pending").insert({ reference, kind, mode, ...extra }).then(() => {}, () => {});
const done = (reference: string, outcome: string) =>
  admin.from("enc_paystack_pending").update({ settled_at: new Date().toISOString(), outcome }).eq("reference", reference).is("settled_at", null).then(() => {}, () => {});

async function reconcile() {
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  const { data: rows } = await admin.from("enc_paystack_pending").select("reference, checks").is("settled_at", null).gte("created_at", since)
    .lte("created_at", new Date(Date.now() - 120e3).toISOString()).order("checked_at", { ascending: true, nullsFirst: true }).limit(25);
  let paid = 0;
  for (const r of rows || []) {
    const tx = await verifyRef(r.reference).catch(() => null);
    const st = tx?.status;
    if (st === "success") { if ((await settle(tx)) === "paid") paid++; }
    else if (st === "failed" || st === "reversed" || ((st === "abandoned" || !tx) && r.checks >= 30)) await done(r.reference, st || "not_found");
    await admin.from("enc_paystack_pending").update({ checked_at: new Date().toISOString(), checks: (r.checks || 0) + 1 }).eq("reference", r.reference);
  }
  return { checked: (rows || []).length, paid };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const raw = await req.text();

  // Webhook from Paystack
  const sig = req.headers.get("x-paystack-signature");
  if (sig) {
    let ok = false;
    for (const k of [KEYS.live, KEYS.test]) if (k && sig === await hmac512(raw, k)) ok = true;
    if (!ok) return new Response("bad signature", { status: 401 });
    const ev = JSON.parse(raw || "{}");
    if (ev.event === "charge.success") {
      // Confirm with Paystack directly rather than trusting the webhook body alone.
      const tx = await verifyRef(String(ev.data?.reference || "")).catch(() => null);
      if (tx) await settle(tx);
    }
    return new Response("ok");
  }

  // Background check from pg_cron
  if (req.headers.get("x-enc-secret")) {
    const { data: want } = await admin.rpc("enc_secret", { secret_name: "enc_notify_secret" });
    if (!want || req.headers.get("x-enc-secret") !== want) return new Response("unauthorized", { status: 401 });
    return new Response(JSON.stringify(await reconcile()), { headers: { "Content-Type": "application/json" } });
  }

  // Signed-in customer
  const auth = req.headers.get("authorization") || "";
  const user = createClient(SB_URL, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: { user: me } } = await user.auth.getUser();
  if (!me) return json(req, { error: "Sign in again to pay." }, 401);
  let body: Record<string, any> = {};
  try { body = JSON.parse(raw || "{}"); } catch { /* empty */ }

  try {
    if (body.action === "status") {
      const { data: staff } = await user.rpc("enc_is_staff");
      if (staff !== true) return json(req, { error: "Staff only" }, 403);
      return json(req, { mode: await currentMode(), keys: { test: !!KEYS.test, live: !!KEYS.live } });
    }
    const mode = await currentMode();
    if ((body.action === "init" || body.action === "wallet_init") && !KEYS[mode]) return json(req, { error: "Card payments aren’t switched on yet. Pay by bank transfer, or try again later." }, 503);
    if (body.action === "init") {
      const fid = String(body.filing_id || "");
      const r = await user.rpc("enc_request_payment", { p_filing: fid, p_method: "card" });
      if (r.error) return json(req, { error: r.error.message }, 400);
      const { data: f } = await user.from("enc_filings").select("id, title, filing_slug, amount_ngn, payment_status, data").eq("id", fid).maybeSingle();
      if (!f) return json(req, { error: "Filing not found" }, 404);
      if (f.payment_status === "paid" || !f.amount_ngn) return json(req, { paid: true });
      if (!me.email) return json(req, { error: "Add an email address to your account first." }, 400);
      const back = String(body.return_to || "");
      const callback_url = ORIGINS.some((o) => back.startsWith(o + "/dashboard/") || back.startsWith(o + "/partners/")) ? back : "https://encir.co/dashboard/";
      const reference = `enc-${f.id.slice(0, 8)}-${Date.now()}`;
      const tx = await ps("/transaction/initialize", {
        method: "POST",
        body: JSON.stringify({
          email: me.email, amount: Number(f.amount_ngn) * 100, currency: "NGN", reference, callback_url,
          metadata: { filing_id: f.id, user_id: me.id, custom_fields: [{ display_name: "Filing", variable_name: "filing", value: f.title || f.filing_slug }] },
        }),
      }, mode);
      await admin.from("enc_filings").update({ data: { ...(f.data || {}), paystack: { reference, started_at: new Date().toISOString() } } }).eq("id", f.id);
      await track(reference, "filing", mode, { filing_id: f.id, amount_ngn: Number(f.amount_ngn) });
      return json(req, { url: tx.authorization_url, access_code: tx.access_code, reference, mode });
    }
    if (body.action === "wallet_init") {
      const pid = String(body.partner_id || "");
      const amount = Math.round(Number(body.amount));
      if (!(amount >= 10000 && amount <= 50000000)) return json(req, { error: "Top up between ₦10,000 and ₦50,000,000." }, 400);
      // Members of the partner (or Encirco staff) only; RLS decides what this user can see.
      const [{ data: mem }, { data: staff }] = await Promise.all([
        user.from("enc_partner_members").select("partner_id").eq("partner_id", pid).eq("user_id", me.id).maybeSingle(),
        user.rpc("enc_is_staff"),
      ]);
      if (!mem && staff !== true) return json(req, { error: "You can’t top up this wallet." }, 403);
      const { data: p } = await admin.from("enc_partners").select("id, name, status").eq("id", pid).maybeSingle();
      if (!p) return json(req, { error: "Partner not found" }, 404);
      if (!me.email) return json(req, { error: "Add an email address to your account first." }, 400);
      const back = String(body.return_to || "");
      const callback_url = ORIGINS.some((o) => back.startsWith(o + "/partners/")) ? back : "https://encir.co/partners/wallet/";
      const reference = `encw-${p.id.slice(0, 8)}-${Date.now()}`;
      const tx = await ps("/transaction/initialize", {
        method: "POST",
        body: JSON.stringify({
          email: me.email, amount: amount * 100, currency: "NGN", reference, callback_url,
          metadata: { kind: "wallet_topup", wallet_partner_id: p.id, user_id: me.id, custom_fields: [{ display_name: "Wallet top-up", variable_name: "partner", value: p.name }] },
        }),
      }, mode);
      await track(reference, "wallet", mode, { partner_id: p.id, amount_ngn: amount });
      return json(req, { url: tx.authorization_url, reference });
    }
    if (body.action === "verify") {
      const ref = String(body.reference || "");
      if (!/^[\w.-]{6,100}$/.test(ref)) return json(req, { error: "Unknown payment" }, 400);
      const tx = await verifyRef(ref);
      if (tx?.metadata?.user_id && tx.metadata.user_id !== me.id) return json(req, { error: "Unknown payment" }, 403);
      return json(req, { status: await settle(tx) });
    }
    return json(req, { error: "Unknown action" }, 400);
  } catch (e) {
    return json(req, { error: (e as Error).message || "Payment could not start" }, 502);
  }
});
