// Data access and request handlers for the Encirco API (split from index.ts to keep each file small).
// deno-lint-ignore-file no-explicit-any
import { createClient } from "npm:@supabase/supabase-js@2";
import type { Any } from "./shapes.ts";
import { API_VERSION, payUrl, ApiError, bad, notFound, conflict, CORS, send, rid, sha256, hmac256, str, isObj, uuidRe, newPersonId, NG_STATES, toState, hasLtd, CONSENT, WEAK, STATUS_OUT, TYPE_OUT, TYPE_IN, personOut, incOut, ROLE_FROM, personIn, applyIncorporation, syncShares, readiness } from "./shapes.ts";

export const SB_URL = Deno.env.get("SUPABASE_URL")!;
export const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
export const db = createClient(SB_URL, SRK, { auth: { persistSession: false } });
export const RATE_PER_MIN = 120;
export const MAX_UPLOAD = 10 * 1024 * 1024;
export const TOP_UP_URL = "https://encir.co/partners/wallet/";
export const naira = (n: unknown) => "₦" + Math.round(Number(n) || 0).toLocaleString("en-NG");

// ---------------------------------------------------------------- helpers
// Two ways in: a partner API key (enc_live_/enc_test_), or "Sign in with Encirco" (enc_at_ OAuth token) from an app like
// Claude, which acts as that customer: their own registrations, paid by them on encir.co.
export type Ctx = { partner: { id: string; name: string; kind: string; status: string } | null; key: { id: string | null; scopes: string[]; env: string }; live: boolean; owner: string | null; rid: string; user: string | null; app: string | null; portal?: boolean };
export const isCustomer = (ctx: Ctx) => !ctx.partner;
export const partnerOnly = (ctx: Ctx) => { if (isCustomer(ctx)) throw new ApiError(403, "permission_error", "partner_only", "This needs a partner API key. Signed-in customers can check names, register, add people and track their own registrations."); };
// Which registrations a caller can see: a partner's (in this mode), or a customer's own (not made through a partner).
export const scoped = (ctx: Ctx, q: Any) => ctx.partner ? q.eq("partner_id", ctx.partner.id).eq("livemode", ctx.live) : q.eq("owner_id", ctx.user).is("partner_id", null);
export const via = (ctx: Ctx) => ctx.partner ? ctx.partner.name : ctx.app || "a connected app";
// ---------------------------------------------------------------- data access
export async function getFiling(ctx: Ctx, id: string) {
  if (!uuidRe.test(id)) throw notFound("incorporation");
  const { data, error } = await scoped(ctx, db.from("enc_filings").select("*").eq("id", id)).maybeSingle();
  if (error) throw error;
  if (!data) throw notFound("incorporation");
  return data;
}
export async function extras(f: Any) {
  const [docs, q, nc] = await Promise.all([
    db.from("enc_documents").select("id, kind, person, name, mime, size_bytes, created_at").eq("filing_id", f.id),
    db.from("enc_filing_queries").select("id", { count: "exact", head: true }).eq("filing_id", f.id).eq("status", "open"),
    db.from("enc_name_checks").select("status, reserved_name, reason").eq("filing_id", f.id).order("created_at", { ascending: false }).limit(1),
  ]);
  return { docs: docs.data || [], openQueries: q.count || 0, nameCheck: nc.data?.[0] || null };
}
export const full = async (f: Any) => incOut(f, await extras(f));
// Saves only if nobody changed the incorporation since we read it (updated_at is bumped by a trigger on every write).
// If two calls race (AI agents often call tools in parallel), the loser is re-run from fresh data by the handler.
export class Busy extends Error {}
export async function saveData(f: Any, data: Any, more: Any = {}) {
  let q = db.from("enc_filings").update({ data, ...more }).eq("id", f.id);
  if (f.updated_at) q = q.eq("updated_at", f.updated_at);
  const { data: rows, error } = await q.select("*");
  if (error) throw error;
  if (!rows?.length) throw new Busy();
  return rows[0];
}
export const editable = (f: Any) => { if (f.status !== "draft") throw conflict("incorporation_not_editable", "This incorporation has been submitted, so it can’t be changed through the API. Answer its queries instead, or contact Encirco."); };
export async function invitePerson(ctx: Ctx, filing: string, person: string, email: string) {
  const { error } = ctx.partner ? await db.rpc("enc_api_invite_person", { p_partner: ctx.partner.id, p_filing: filing, p_person: person, p_email: email, p_send: ctx.live })
    : await db.rpc("enc_api_invite_person_c", { p_owner: ctx.user, p_filing: filing, p_person: person, p_email: email });
  if (error) throw error;
}
export async function event(fid: string, kind: string, title: string, detail?: string) { await db.from("enc_filing_events").insert({ filing_id: fid, kind, title: title.slice(0, 200), detail: detail?.slice(0, 2000) || null }); }

const KNOWN = ['dangote', 'mtn', 'globacom', 'airtel', '9mobile', 'moniepoint', 'opay', 'palmpay', 'kuda', 'paystack', 'flutterwave', 'interswitch', 'remita', 'gtbank', 'gtco', 'guaranty trust', 'zenith bank', 'access bank', 'first bank', 'firstbank', 'uba', 'united bank for africa', 'sterling bank', 'fidelity bank', 'union bank', 'wema', 'ecobank', 'stanbic', 'stanbic ibtc', 'polaris bank', 'keystone bank', 'fcmb', 'first city monument', 'heritage bank', 'providus', 'jaiz', 'premiumtrust', 'nnpc', 'oando', 'seplat', 'conoil', 'ardova', 'totalenergies', 'chevron', 'exxonmobil', 'nestle', 'cadbury', 'unilever', 'guinness', 'nigerian breweries', 'flour mills', 'honeywell flour', 'bua', 'lafarge', 'jumia', 'konga', 'andela', 'piggyvest', 'cowrywise', 'fairmoney', 'renmoney', 'chipper cash', 'google', 'microsoft', 'apple inc', 'amazon', 'facebook', 'instagram', 'whatsapp', 'tiktok', 'netflix', 'coca cola', 'coca-cola', 'pepsi', 'indomie', 'dufil', 'innoson', 'air peace', 'arik air', 'ibom air', 'toyota', 'samsung', 'tecno', 'infinix', 'itel', 'transsion', 'mainone', 'leadway', 'aiico', 'axa mansard', 'glo mobile', 'dstv', 'multichoice', 'gotv', 'startimes', 'shoprite', 'chicken republic', 'mr biggs', 'kfc', 'mcdonald', 'starbucks', 'nike', 'adidas', 'gucci', 'louis vuitton', 'rolex', 'mastercard', 'paypal', 'western union', 'moneygram', 'encirco'];
const knownHit = (s: string) => { const t = ` ${String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `; return KNOWN.find((k: string) => t.includes(` ${k.replace(/[^a-z0-9]+/g, ' ').trim()} `)) || null; };
// ---------------------------------------------------------------- handlers
export async function routes(req: Request, ctx: Ctx, parts: string[], body: Any, url: URL): Promise<[unknown, number]> {
  const m = req.method;
  const [a, b, c, d2, e] = parts;
  const write = m !== "GET";
  if (write && !ctx.key.scopes.includes("full")) throw new ApiError(403, "permission_error", "read_only_key", "This API key is read-only. Create a full-access key in the Partner portal.");

  // GET /v1  — who am I
  if (!a && m === "GET") {
    if (!ctx.partner) { const { data: pr } = await db.from("enc_profiles").select("full_name, workspace_name").eq("id", ctx.user).maybeSingle(); return [{ object: "account", type: "customer", user: { id: ctx.user, name: pr?.full_name || null, workspace: pr?.workspace_name || null }, livemode: true, api_version: API_VERSION, connected_app: ctx.app }, 200]; }
    return [{ object: "account", type: "partner", partner: { id: ctx.partner.id, name: ctx.partner.name, type: ctx.partner.kind }, livemode: ctx.live, api_version: API_VERSION, key: { id: ctx.key.id, access: ctx.key.scopes.includes("full") ? "full" : "read" } }, 200];
  }

  // GET /v1/wallet — prepaid balance that live submissions are paid from
  if (a === "wallet" && !b && m === "GET") {
    partnerOnly(ctx);
    const [{ data: rows }, { data: recent }] = await Promise.all([
      db.from("enc_wallet_ledger").select("amount_ngn").eq("partner_id", ctx.partner.id).eq("livemode", true),
      db.from("enc_wallet_ledger").select("id, amount_ngn, kind, filing_id, reference, note, created_at").eq("partner_id", ctx.partner.id).eq("livemode", true).order("created_at", { ascending: false }).limit(Math.min(100, Number(url.searchParams.get("limit")) || 20)),
    ]);
    const balance = (rows || []).reduce((s, r) => s + Number(r.amount_ngn), 0);
    return [{ object: "wallet", balance, currency: "NGN", charged_in_this_mode: ctx.live, top_up_url: TOP_UP_URL,
      note: ctx.live ? "Live submissions are paid from this balance." : "Test keys never charge the wallet. This is your live balance.",
      transactions: (recent || []).map((t) => ({ object: "wallet_transaction", id: t.id, type: t.kind, amount: Number(t.amount_ngn), incorporation_id: t.filing_id, reference: t.reference, description: t.note, created_at: t.created_at })) }, 200];
  }

  // GET /v1/prices
  if (a === "prices" && m === "GET") {
    const { data } = await db.from("enc_filing_prices").select("slug, service, total_ngn, typical_time").eq("published", true).order("sort");
    return [{ object: "list", data: (data || []).map((p) => ({ object: "price", service: p.slug, name: p.service, amount: p.total_ngn, currency: "NGN", includes: "Government fees, Encirco fee and VAT", typical_time: p.typical_time })), has_more: false, next_cursor: null,
      notes: { share_capital: "Companies: price includes up to ₦1,000,000 share capital; each extra ₦1,000,000 (or part) adds ₦20,000." } }, 200];
  }

  // POST /v1/names/check
  if (a === "names" && b === "check" && m === "POST") {
    const type = TYPE_IN[str(body.type || "company")]; if (!type) throw bad("parameter_invalid", "type must be company or business_name.", "type");
    const names = Array.isArray(body.names) ? body.names.map((n: unknown) => str(n, 160)).filter(Boolean).slice(0, 5) : [];
    if (!names.length) throw bad("parameter_missing", "names is required: an array of 1–5 names.", "names");
    const out = [];
    for (const n of names) {
      const reasons: { code: string; message: string }[] = [];
      const core = n.replace(WEAK, "").replace(/\s+/g, " ").trim();
      if (n.length < 3) reasons.push({ code: "too_short", message: "Use at least 3 letters." });
      if (type === "company" && !hasLtd(n)) reasons.push({ code: "missing_limited", message: "A company name must end with “Limited”." });
      if (core.length < 3) reasons.push({ code: "too_generic", message: "The name is only generic words. Add a distinctive word." });
      const consent = CONSENT.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(n));
      const famous = knownHit(n);
      if (famous) reasons.push({ code: "well_known_name", message: `Too close to ${famous}, a well-known business. CAC refuses names that copy an existing business.` });
      const { data: taken } = await db.rpc("enc_api_name_taken", { p_name: n });
      if (taken) reasons.push({ code: "already_registered", message: "A business with this name is already registered or reserved." });
      const verdict = reasons.some((r) => ["already_registered", "too_short", "missing_limited", "well_known_name"].includes(r.code)) ? "unavailable" : reasons.length ? "unlikely" : consent.length ? "needs_consent" : "likely_available";
      out.push({ object: "name_check", name: n, result: verdict, reasons, consent_words: consent, register_searched: false });
    }
    return [{ object: "list", data: out, has_more: false, next_cursor: null, note: "Checked against Encirco records, well-known business names and CAC naming rules. The CAC register is not searched here: likely_available is not a guarantee. The register is searched after payment, and if CAC refuses the name the customer picks another for free or gets a refund." }, 200];
  }

  // Webhook endpoints
  if (a === "webhook_endpoints") {
    partnerOnly(ctx);
    const EVENTS = ["*", "incorporation.submitted", "incorporation.paid", "incorporation.filed", "incorporation.action_required", "incorporation.registered", "incorporation.rejected", "incorporation.updated", "query.created", "query.answered", "query.resolved", "person.submitted"];
    const shape = (w: Any, withKey = false) => ({ id: w.id, object: "webhook_endpoint", url: w.url, events: w.events, enabled: w.active, livemode: w.livemode !== false, created_at: w.created_at, ...(withKey ? { signing_secret: w.secret } : {}) });
    if (!b && m === "GET") { const { data } = await db.from("enc_webhooks").select("*").eq("partner_id", ctx.partner.id).eq("livemode", ctx.live).order("created_at"); return [{ object: "list", data: (data || []).map((w) => shape(w)), has_more: false, next_cursor: null }, 200]; }
    if (!b && m === "POST") {
      const u = str(body.url, 500); if (!/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u)) throw bad("parameter_invalid", "url must be an https URL.", "url");
      const ev = Array.isArray(body.events) && body.events.length ? body.events.map(String) : ["*"];
      const unk = ev.find((x: string) => !EVENTS.includes(x)); if (unk) throw bad("parameter_invalid", `Unknown event “${unk}”.`, "events");
      const { data, error } = await db.from("enc_webhooks").insert({ partner_id: ctx.partner.id, url: u, events: ev, active: true, livemode: ctx.live }).select("*").single(); if (error) throw error;
      return [shape(data, true), 201];
    }
    if (b && uuidRe.test(b)) {
      const { data: w } = await db.from("enc_webhooks").select("*").eq("id", b).eq("partner_id", ctx.partner.id).maybeSingle(); if (!w) throw notFound("webhook endpoint");
      if (!c && m === "GET") return [shape(w), 200];
      if (!c && m === "PATCH") {
        const upd: Any = {};
        if (body.url !== undefined) { const u = str(body.url, 500); if (!/^https:\/\//i.test(u)) throw bad("parameter_invalid", "url must be an https URL.", "url"); upd.url = u; }
        if (body.events !== undefined) { if (!Array.isArray(body.events)) throw bad("parameter_invalid", "events must be an array.", "events"); upd.events = body.events.map(String); }
        if (body.enabled !== undefined) upd.active = Boolean(body.enabled);
        const { data, error } = await db.from("enc_webhooks").update(upd).eq("id", w.id).select("*").single(); if (error) throw error; return [shape(data), 200];
      }
      if (!c && m === "DELETE") { await db.from("enc_webhooks").delete().eq("id", w.id); return [{ id: w.id, object: "webhook_endpoint", deleted: true }, 200]; }
      if (c === "deliveries" && m === "GET") { const { data } = await db.from("enc_webhook_deliveries").select("id, event, event_id, status_code, duration_ms, attempt, at").eq("webhook_id", w.id).order("at", { ascending: false }).limit(Math.min(100, Number(url.searchParams.get("limit")) || 20)); return [{ object: "list", data: (data || []).map((x) => ({ object: "webhook_delivery", ...x, delivered: x.status_code >= 200 && x.status_code < 300 })), has_more: false, next_cursor: null }, 200]; }
      if (c === "test" && m === "POST") { const r = await deliver(w, { id: "evt_test_" + crypto.randomUUID().slice(0, 12), object: "event", type: "ping", created: Math.floor(Date.now() / 1000), livemode: ctx.live, data: { object: { message: "Hello from Encirco" } } }); return [{ object: "webhook_delivery", delivered: r.ok, status_code: r.status }, 200]; }
    }
    throw notFound("route");
  }

  // Test helpers
  if (a === "test" && b === "incorporations" && c && d2 === "advance" && m === "POST") {
    partnerOnly(ctx);
    if (ctx.live) throw new ApiError(403, "permission_error", "test_mode_only", "This endpoint only works with test keys.");
    const f = await getFiling(ctx, c);
    const to = str(body.status, 30);
    const map: Record<string, Any> = {
      submitted: { status: "submitted", submitted_at: f.submitted_at || new Date().toISOString() },
      paid: { payment_status: "paid" },
      filed: { status: "in_review", payment_status: "paid", registry_ref: f.registry_ref || "TEST-" + f.id.slice(0, 8).toUpperCase() },
      action_required: { status: "query" },
      registered: { status: "approved", payment_status: "paid", rc_number: str(body.rc_number, 30) || String(9000000 + Math.floor(Math.random() * 999999)) },
      rejected: { status: "rejected" },
    };
    if (!map[to]) throw bad("parameter_invalid", "status must be one of submitted, paid, filed, action_required, registered, rejected.", "status");
    if (to === "action_required") {
      await db.from("enc_filing_queries").insert({ filing_id: f.id, section: "details", field: "description", label: "Business description", message: str(body.query_message, 500) || "Test query: please describe what the business does in more detail.", need: "text" });
      await db.from("enc_filings").update({ query_text: "Test query" }).eq("id", f.id);
    }
    const { data, error } = await db.from("enc_filings").update(map[to]).eq("id", f.id).select("*").single(); if (error) throw error;
    if (to === "registered") await db.from("enc_name_checks").update({ status: "reserved", reserved_name: (f.data?.names || [])[0] || null }).eq("filing_id", f.id);
    await event(f.id, "test", `Test mode: moved to ${to}`);
    return [await full(data), 200];
  }

  // Incorporations
  if (a !== "incorporations") throw notFound("route");

  if (!b && m === "GET") {
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 20));
    let q = scoped(ctx, db.from("enc_filings").select("*")).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
    const st = url.searchParams.get("status"); if (st) { const inv = Object.entries(STATUS_OUT).find(([, v]) => v === st)?.[0]; if (!inv) throw bad("parameter_invalid", "Unknown status filter.", "status"); q = q.eq("status", inv); }
    const ref = url.searchParams.get("external_ref"); if (ref) q = q.eq("external_ref", ref);
    const cur = url.searchParams.get("cursor"); if (cur) { let ts = ""; try { ts = atob(cur).split("|")[0]; } catch { throw bad("parameter_invalid", "cursor isn’t valid.", "cursor"); } q = q.lt("created_at", ts); }
    const { data, error } = await q; if (error) throw error;
    const rows = (data || []).slice(0, limit);
    const last = rows[rows.length - 1];
    return [{ object: "list", data: rows.map((f) => incOut(f)), has_more: (data || []).length > limit, next_cursor: (data || []).length > limit && last ? btoa(`${last.created_at}|${last.id}`) : null }, 200];
  }

  if (!b && m === "POST") {
    if (!ctx.owner) throw new ApiError(403, "permission_error", "partner_not_ready", "Your partner account has no owner yet. Ask Encirco to finish setting it up.");
    if (ctx.partner && ctx.partner.status !== "active" && ctx.live) throw new ApiError(403, "permission_error", "partner_not_active", "Your partner account isn’t active for live registrations yet. Use a test key, or contact Encirco.");
    const type = TYPE_IN[str(body.type)]; if (!type) throw bad("parameter_missing", "type is required: company or business_name.", "type");
    const data = applyIncorporation(body, type, { address: { mode: "own" }, witness: { by: "encirco" }, ...(type === "company" ? { share_capital: 1000000 } : {}) });
    if (!data.names?.length) throw bad("parameter_missing", "names is required.", "names");
    data.type = type;
    if (ctx.portal) {
      const cu = isObj(body.customer) ? body.customer : {};
      const ce = str(cu.email, 120).toLowerCase();
      if (str(cu.name, 120).length < 2) throw bad("parameter_missing", "Add the customer’s name.", "customer.name");
      if (!/^\S+@\S+\.\S+$/.test(ce)) throw bad("parameter_missing", "Add the customer’s email so they get updates.", "customer.email");
      if (body.consent !== true) throw bad("consent_missing", "Confirm the customer asked you to register this business for them.", "consent");
      data.customer = { name: str(cu.name, 120), email: ce, phone: str(cu.phone, 20) || null, consent_at: new Date().toISOString() };
    }
    if (body.people !== undefined) {
      if (!Array.isArray(body.people) || body.people.length > 20) throw bad("parameter_invalid", "people must be an array of up to 20 people.", "people");
      data.directors = body.people.map((p: Any) => personIn(p, type));
    } else data.directors = [];
    if (type === "company") syncShares(data);
    const meta = isObj(body.metadata) ? body.metadata : {};
    if (JSON.stringify(meta).length > 4000) throw bad("parameter_invalid", "metadata is too large (max 4 KB).", "metadata");
    const ext = body.external_ref ? str(body.external_ref, 120) : null;
    if (ext) { const { data: dup } = await scoped(ctx, db.from("enc_filings").select("id")).eq("external_ref", ext).maybeSingle(); if (dup) throw conflict("external_ref_taken", `external_ref “${ext}” is already used by incorporation ${dup.id}.`); }
    const { data: biz, error: be } = await db.from("enc_businesses").insert({ owner_id: ctx.owner, name: data.names[0], kind: type === "company" ? "company" : "business_name", status: "pending", partner_id: ctx.partner?.id ?? null, state: data.address?.state || null }).select("id").single();
    if (be) throw be;
    const amount = (await db.rpc("enc_filing_total", { p_slug: type, p_data: data })).data ?? null;
    const { data: f, error } = await db.from("enc_filings").insert({
      owner_id: ctx.owner, business_id: biz.id, filing_slug: type, status: "draft", step: "review", title: `Register ${data.names[0]}`.slice(0, 120),
      data, partner_id: ctx.partner?.id ?? null, livemode: ctx.live, external_ref: ext, metadata: meta, amount_ngn: amount,
      ...(ctx.portal ? { referred_by: ctx.partner!.id } : {}),
    }).select("*").single();
    if (error) throw error;
    await event(f.id, "created", ctx.portal ? `Started by ${ctx.partner!.name} (referral partner) for ${data.customer.name}` : ctx.partner ? `Created through the API by ${ctx.partner.name}` : `Started in ${via(ctx)}`);
    // Optional: send invites straight away for people with invite:true
    for (const [i, p] of (Array.isArray(body.people) ? body.people : []).entries()) {
      if (p?.invite === true) {
        const per = data.directors[i];
        if (!per.email) throw bad("parameter_missing", "A person with invite:true needs an email.", `people[${i}].email`);
        await invitePerson(ctx, f.id, per.id, per.email);
      }
    }
    const { data: fresh } = await db.from("enc_filings").select("*").eq("id", f.id).single();
    return [await full(fresh), 201];
  }

  const f = await getFiling(ctx, b);

  if (!c) {
    if (m === "GET") return [await full(f), 200];
    if (m === "PATCH") {
      editable(f);
      const type = f.filing_slug;
      const data = applyIncorporation(body, type, f.data || {});
      if (type === "company") syncShares(data);
      if (ctx.portal && isObj(body.customer)) {
        const cu = body.customer, ce = str(cu.email ?? data.customer?.email, 120).toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(ce)) throw bad("parameter_invalid", "The customer’s email isn’t valid.", "customer.email");
        data.customer = { ...(data.customer || {}), name: str(cu.name ?? data.customer?.name, 120), email: ce, phone: str(cu.phone ?? data.customer?.phone, 20) || null };
      }
      const more: Any = {};
      if (body.metadata !== undefined) { if (!isObj(body.metadata)) throw bad("parameter_invalid", "metadata must be an object.", "metadata"); more.metadata = { ...(f.metadata || {}), ...body.metadata }; for (const k of Object.keys(more.metadata)) if (more.metadata[k] === null) delete more.metadata[k]; }
      if (body.external_ref !== undefined) more.external_ref = body.external_ref ? str(body.external_ref, 120) : null;
      if (data.names?.[0]) more.title = `Register ${data.names[0]}`.slice(0, 120);
      more.amount_ngn = (await db.rpc("enc_filing_total", { p_slug: type, p_data: data })).data ?? f.amount_ngn;
      const row = await saveData(f, data, more);
      if (data.names?.[0]) await db.from("enc_businesses").update({ name: data.names[0], state: data.address?.state || null }).eq("id", f.business_id);
      return [await full(row), 200];
    }
    if (m === "DELETE") {
      if (f.status !== "draft") throw conflict("incorporation_not_deletable", "Only drafts can be deleted. Contact Encirco to cancel a submitted registration.");
      await db.from("enc_filings").delete().eq("id", f.id);
      if (f.business_id) { let q = db.from("enc_businesses").delete().eq("id", f.business_id).eq("status", "pending"); q = ctx.partner ? q.eq("partner_id", ctx.partner.id) : q.eq("owner_id", ctx.user).is("partner_id", null); await q; }
      return [{ id: f.id, object: "incorporation", deleted: true }, 200];
    }
  }

  // GET /v1/incorporations/:id/readiness
  if (c === "readiness" && m === "GET") { const p = readiness(f); return [{ object: "readiness", ready: !p.length, problems: p }, 200]; }

  // POST /v1/incorporations/:id/submit
  if (c === "submit" && m === "POST") {
    if (f.status !== "draft") return [await full(f), 200]; // already submitted: idempotent
    const p = readiness(f);
    if (p.length) { const er = new ApiError(422, "invalid_request_error", "incorporation_incomplete", "This incorporation isn’t ready to submit. See `problems`."); er.extra = { problems: p }; throw er; }
    const amount = (await db.rpc("enc_filing_total", { p_slug: f.filing_slug, p_data: f.data })).data ?? f.amount_ngn;
    if (ctx.portal) {
      // A marketer: submit, then they pay by card or transfer in the portal. Queen starts once it's paid.
      if (!f.data?.customer?.email) throw bad("parameter_missing", "Add the customer’s email first.", "customer.email");
      const { data: rows, error: se } = await db.from("enc_filings").update({ status: "submitted", submitted_at: new Date().toISOString(), amount_ngn: amount }).eq("id", f.id).eq("status", "draft").eq("updated_at", f.updated_at).select("id");
      if (se) throw se;
      if (!rows?.length) throw new Busy();
      const { error: pe } = await db.rpc("enc_api_request_payment_p", { p_owner: f.owner_id, p_partner: ctx.partner!.id, p_filing: f.id }); if (pe) console.error("payment setup", pe);
      const names = (f.data?.names || []).map((n: string) => n.toUpperCase()).slice(0, 2);
      await db.from("enc_name_checks").insert({ filing_id: f.id, owner_id: f.owner_id, names, suffix: f.filing_slug === "company" ? "LIMITED" : "", status: "awaiting_payment", attempts: 1 });
      await event(f.id, "submitted", `Submitted by ${ctx.partner!.name} for ${f.data.customer.name}`, "Waiting for the partner’s payment");
      const { data: row } = await db.from("enc_filings").select("*").eq("id", f.id).single();
      return [{ ...(await full(row)), next_step: { type: "pay", message: `Pay ${naira(row.amount_ngn)} to start. Queen starts as soon as it is paid.` } }, 200];
    }
    if (!ctx.partner) {
      // A signed-in customer: submit, then set up their payment like the app does. They pay on encir.co; Queen starts once it's paid.
      const { data: rows, error: se } = await db.from("enc_filings").update({ status: "submitted", submitted_at: new Date().toISOString(), amount_ngn: amount }).eq("id", f.id).eq("status", "draft").eq("updated_at", f.updated_at).select("id");
      if (se) throw se;
      if (!rows?.length) throw new Busy();
      const { error: pe } = await db.rpc("enc_api_request_payment_c", { p_owner: ctx.user, p_filing: f.id }); if (pe) console.error("payment setup", pe);
      const names = (f.data?.names || []).map((n: string) => n.toUpperCase()).slice(0, 2);
      await db.from("enc_name_checks").insert({ filing_id: f.id, owner_id: f.owner_id, names, suffix: f.filing_slug === "company" ? "LIMITED" : "", status: "awaiting_payment", attempts: 1 });
      await event(f.id, "submitted", `Submitted from ${via(ctx)}`, "Pay on encir.co to start");
      const { data: row } = await db.from("enc_filings").select("*").eq("id", f.id).single();
      return [{ ...(await full(row)), next_step: { type: "pay", url: payUrl(row), message: `Pay ${naira(row.amount_ngn)} on encir.co by card, bank transfer or USSD. Queen starts as soon as it is paid.` } }, 200];
    }
    // Charge the prepaid wallet and submit in one database step (test mode never charges).
    const { data: w, error: we } = await db.rpc("enc_api_wallet_submit", { p_partner: ctx.partner!.id, p_filing: f.id, p_updated_at: f.updated_at, p_amount: amount, p_live: ctx.live });
    if (we) throw we;
    if (w?.reason === "busy") throw new Busy(); // changed or submitted by another request meanwhile: re-run with fresh data
    if (w?.reason === "insufficient_funds") {
      const er = new ApiError(402, "payment_error", "insufficient_funds", `Your Encirco wallet has ${naira(w.balance)}. This registration costs ${naira(amount)}. Top up in the Partner portal, then submit again.`);
      er.extra = { balance: Number(w.balance), amount: Number(amount), shortfall: Number(amount) - Number(w.balance), currency: "NGN", top_up_url: TOP_UP_URL };
      throw er;
    }
    const { data: row } = await db.from("enc_filings").select("*").eq("id", f.id).single();
    const names = (f.data?.names || []).map((n: string) => n.toUpperCase()).slice(0, 2);
    await db.from("enc_name_checks").insert({ filing_id: f.id, owner_id: f.owner_id, names, suffix: f.filing_slug === "company" ? "LIMITED" : "", status: "queued", timer_started_at: new Date().toISOString(), attempts: 1 });
    await event(f.id, "submitted", `Submitted through the API by ${ctx.partner!.name}`, ctx.live ? `${naira(amount)} paid from the partner wallet` : "Test mode");
    await db.rpc("enc_api_emit", { p_type: "incorporation.submitted", p_filing: f.id, p_extra: {} });
    return [await full(row), 200];
  }

  // People
  if (c === "people") {
    const ppl: Any[] = [...(f.data?.directors || [])];
    const docs = (await extras(f)).docs;
    if (!d2 && m === "GET") return [{ object: "list", data: ppl.map((p) => personOut(p, docs)), has_more: false, next_cursor: null }, 200];
    if (!d2 && m === "POST") {
      editable(f);
      if (ppl.length >= 20) throw bad("too_many_people", "An incorporation can have up to 20 people through the API.");
      const p = personIn(body, f.filing_slug);
      ppl.push(p);
      const data = { ...f.data, directors: ppl }; if (f.filing_slug === "company") syncShares(data);
      let row = await saveData(f, data);
      if (body.invite === true) {
        if (!p.email) throw bad("parameter_missing", "invite:true needs an email.", "email");
        await invitePerson(ctx, f.id, p.id, p.email);
        row = (await db.from("enc_filings").select("*").eq("id", f.id).single()).data;
      }
      return [personOut((row.data.directors || []).find((x: Any) => x.id === p.id), docs), 201];
    }
    const i = ppl.findIndex((x) => x.id === d2);
    if (i < 0) throw notFound("person");
    if (!e && m === "GET") return [personOut(ppl[i], docs), 200];
    if (!e && m === "PATCH") {
      editable(f);
      if (ppl[i].invite?.status === "invited" && Object.keys(body).some((k) => !["roles", "ownership_percent"].includes(k))) throw conflict("person_invited", "This person was invited to add their own details. You can change roles and ownership_percent only.");
      ppl[i] = personIn(body, f.filing_slug, ppl[i]);
      const data = { ...f.data, directors: ppl }; if (f.filing_slug === "company") syncShares(data);
      const row = await saveData(f, data);
      return [personOut(row.data.directors[i], docs), 200];
    }
    if (!e && m === "DELETE") {
      editable(f);
      ppl.splice(i, 1);
      const data = { ...f.data, directors: ppl }; if (f.filing_slug === "company") syncShares(data);
      await saveData(f, data);
      await db.from("enc_person_invites").update({ status: "revoked" }).eq("filing_id", f.id).eq("person_id", d2).eq("status", "invited");
      return [{ id: d2, object: "person", deleted: true }, 200];
    }
    if (e === "invite" && m === "POST") {
      if (["approved", "rejected"].includes(f.status)) throw conflict("incorporation_closed", "This incorporation is finished.");
      const email = str(body.email || ppl[i].email, 120).toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) throw bad("parameter_missing", "Give an email to send the invite to.", "email");
      await invitePerson(ctx, f.id, d2, email);
      const row = (await db.from("enc_filings").select("*").eq("id", f.id).single()).data;
      const me = row.data.directors.find((x: Any) => x.id === d2);
      return [{ ...personOut(me, docs), invite_url: `https://encir.co/dashboard/director/${me?.invite?.id}/`, email_sent: ctx.live || !ctx.partner }, 200];
    }
  }

  // Documents
  if (c === "documents") {
    const KIND: Record<string, string> = { nin_slip: "nin", signature: "signature", passport_photo: "photo", other: "other" };
    const KIND_OUT: Record<string, string> = { nin: "nin_slip", signature: "signature", photo: "passport_photo", certificate: "certificate" };
    const shape = (x: Any) => ({ id: x.id, object: "document", type: KIND_OUT[x.kind] || "other", person_name: x.person || null, filename: x.name, content_type: x.mime, size: x.size_bytes, verified: x.verified ?? false, created_at: x.created_at });
    if (!d2 && m === "GET") { const { data } = await db.from("enc_documents").select("*").eq("filing_id", f.id).order("created_at"); return [{ object: "list", data: (data || []).map(shape), has_more: false, next_cursor: null }, 200]; }
    if (!d2 && m === "POST") {
      if (["approved", "rejected"].includes(f.status)) throw conflict("incorporation_closed", "This incorporation is finished.");
      const type = str(body.type, 30); const kind = KIND[type]; if (!kind) throw bad("parameter_invalid", "type must be nin_slip, signature, passport_photo or other.", "type");
      let person: string | null = null;
      if (kind !== "other" || body.person_id) {
        const p = (f.data?.directors || []).find((x: Any) => x.id === body.person_id);
        if (!p) throw bad("parameter_invalid", "person_id must be one of this incorporation’s people.", "person_id");
        person = [p.first, p.last].filter(Boolean).join(" ") || null;
      }
      const ct = str(body.content_type, 100) || "application/octet-stream";
      if (!/^(application\/pdf|image\/(png|jpeg|jpg|webp))$/.test(ct)) throw bad("parameter_invalid", "content_type must be application/pdf, image/png, image/jpeg or image/webp.", "content_type");
      let bytes: Uint8Array;
      try { bytes = Uint8Array.from(atob(String(body.data || "").replace(/^data:[^,]+,/, "")), (ch) => ch.charCodeAt(0)); } catch { throw bad("parameter_invalid", "data must be the file encoded as base64.", "data"); }
      if (!bytes.length) throw bad("parameter_missing", "data is required (base64 file contents).", "data");
      if (bytes.length > MAX_UPLOAD) throw bad("file_too_large", "Files can be up to 10 MB.", "data");
      const fn = (str(body.filename, 120) || `${type}.${ct.split("/")[1]}`).replace(/[^\w.-]+/g, "_");
      const path = `${f.owner_id}/${f.id}/api-${kind}-${Date.now()}-${fn}`;
      const up = await db.storage.from("enc-vault").upload(path, bytes, { contentType: ct, upsert: false }); if (up.error) throw up.error;
      if (kind !== "other" && person) await db.from("enc_documents").delete().eq("filing_id", f.id).eq("kind", kind).eq("person", person);
      const { data: doc, error } = await db.from("enc_documents").insert({ owner_id: f.owner_id, business_id: f.business_id, filing_id: f.id, folder: "Registration", name: person ? `${person}, ${type.replace("_", " ")}` : fn, path, size_bytes: bytes.length, mime: ct, kind, person }).select("*").single();
      if (error) throw error;
      return [shape(doc), 201];
    }
    if (d2 && m === "GET") {
      if (!uuidRe.test(d2)) throw notFound("document");
      const { data: doc } = await db.from("enc_documents").select("*").eq("id", d2).eq("filing_id", f.id).maybeSingle(); if (!doc) throw notFound("document");
      const s = await db.storage.from("enc-vault").createSignedUrl(doc.path, 300);
      return [{ ...shape(doc), download_url: s.data?.signedUrl || null, download_url_expires_in: 300 }, 200];
    }
  }

  // Queries raised by Encirco on any part of the incorporation
  if (c === "queries") {
    const shape = (q: Any) => ({ id: q.id, object: "query", status: q.status, about: { section: q.section, field: q.field, label: q.label, person_id: q.person_id }, message: q.message, answer_with: q.need === "upload" ? "document" : "text", answer: q.status === "open" ? null : { text: q.answer_text, document_id: q.answer_doc, answered_at: q.answered_at }, created_at: q.created_at });
    if (!d2 && m === "GET") {
      let q = db.from("enc_filing_queries").select("*").eq("filing_id", f.id).order("created_at");
      const st = url.searchParams.get("status"); if (st) q = q.eq("status", st);
      const { data } = await q; return [{ object: "list", data: (data || []).map(shape), has_more: false, next_cursor: null }, 200];
    }
    if (d2 && e === "answer" && m === "POST") {
      if (!uuidRe.test(d2)) throw notFound("query");
      const text = body.text != null ? str(body.text, 500) : null;
      const doc = body.document_id && uuidRe.test(String(body.document_id)) ? String(body.document_id) : null;
      const { error } = ctx.partner ? await db.rpc("enc_api_answer_query", { p_partner: ctx.partner.id, p_query: d2, p_text: text, p_doc: doc }) : await db.rpc("enc_api_answer_query_c", { p_owner: ctx.user, p_query: d2, p_text: text, p_doc: doc });
      if (error) {
        const msg = String(error.message || "");
        if (msg.includes("not_found") && !msg.includes("document_not_found")) throw notFound("query");
        if (msg.includes("query_not_open")) throw conflict("query_not_open", "This query is already answered.");
        if (msg.includes("document_required")) throw bad("parameter_missing", "This query needs a document. Upload it first, then send document_id.", "document_id");
        if (msg.includes("text_required")) throw bad("parameter_missing", "This query needs a typed answer in text.", "text");
        if (msg.includes("document_not_found")) throw bad("parameter_invalid", "document_id must be a document on this incorporation.", "document_id");
        throw error;
      }
      const { data } = await db.from("enc_filing_queries").select("*").eq("id", d2).single();
      return [shape(data), 200];
    }
  }

  // Timeline
  if (c === "events" && m === "GET") {
    const { data } = await db.from("enc_filing_events").select("id, kind, title, detail, created_at").eq("filing_id", f.id).order("created_at", { ascending: false }).limit(100);
    return [{ object: "list", data: (data || []).map((x) => ({ object: "timeline_entry", ...x })), has_more: false, next_cursor: null }, 200];
  }

  throw notFound("route");
}

// ---------------------------------------------------------------- webhooks (called by the database)
export async function deliver(w: Any, evt: Any) {
  const body = JSON.stringify(evt);
  const t = Math.floor(Date.now() / 1000);
  const sig = await hmac256(w.secret, `${t}.${body}`);
  let status = 0; const started = Date.now(); let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    try {
      const r = await fetch(w.url, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "Encirco-Webhooks/1.0", "Encirco-Signature": `t=${t},v1=${sig}`, "Encirco-Event": evt.type }, body, signal: AbortSignal.timeout(10000) });
      status = r.status; ok = r.ok;
    } catch { status = 0; }
    await db.from("enc_webhook_deliveries").insert({ webhook_id: w.id, event: evt.type, event_id: evt.id, status_code: status, duration_ms: Date.now() - started, payload: evt, attempt });
    if (!ok && attempt < 3) await new Promise((r) => setTimeout(r, attempt * 2000));
  }
  return { ok, status };
}
// Business account requests for bank partners: account_request.created / account_request.updated.
// Documents go out as signed links that work for 7 days.
async function handoffEvent(body: Any) {
  const { data: h } = await db.from("enc_handoffs").select("*").eq("id", body.handoff_id).maybeSingle();
  if (!h) return;
  const d: Any = h.data || {};
  const live = d.livemode !== false;
  const documents = await Promise.all((Array.isArray(d.documents) ? d.documents : []).map(async (x: Any) => ({
    name: x.name, kind: x.kind, url: x.path ? (await db.storage.from("enc-vault").createSignedUrl(x.path, 7 * 86400)).data?.signedUrl || null : null,
  })));
  const { documents: _docs, livemode: _lm, bank_key: _bk, ...rest } = d;
  const type = String(body.type || "account_request.updated");
  const evt: Any = { id: "evt_" + crypto.randomUUID().replace(/-/g, "").slice(0, 24), object: "event", api_version: API_VERSION, type, created: Math.floor(Date.now() / 1000), livemode: live,
    data: { object: { object: "account_request", id: h.ref, status: h.status, due_at: h.due_at, created_at: h.created_at, updated_at: h.updated_at, ...rest, documents } } };
  const { data: hooks } = await db.from("enc_webhooks").select("*").eq("partner_id", h.partner_id).eq("active", true).eq("livemode", live);
  await Promise.all((hooks || []).filter((w) => (w.events || []).some((x: string) => x === "*" || x === type || (x.endsWith(".*") && type.startsWith(x.slice(0, -1))))).map((w) => deliver(w, evt)));
}
export async function internalEvent(body: Any) {
  if (body.handoff_id) return handoffEvent(body);
  const { data: f } = await db.from("enc_filings").select("*").eq("id", body.filing_id).maybeSingle();
  if (!f?.partner_id) return;
  let type = String(body.type || "");
  type = type.replace("incorporation.approved", "incorporation.registered").replace("incorporation.query_raised", "incorporation.action_required");
  const obj = await full(f);
  const evt: Any = { id: "evt_" + crypto.randomUUID().replace(/-/g, "").slice(0, 24), object: "event", api_version: API_VERSION, type, created: Math.floor(Date.now() / 1000), livemode: f.livemode !== false, data: { object: obj } };
  if (body.extra?.query_id) { const { data: q } = await db.from("enc_filing_queries").select("*").eq("id", body.extra.query_id).maybeSingle(); if (q) evt.data.query = { id: q.id, status: q.status, about: { section: q.section, field: q.field, label: q.label, person_id: q.person_id }, message: q.message }; }
  if (body.extra?.person_id) evt.data.person_id = body.extra.person_id;
  const { data: hooks } = await db.from("enc_webhooks").select("*").eq("partner_id", f.partner_id).eq("active", true).eq("livemode", f.livemode !== false);
  await Promise.all((hooks || []).filter((w) => (w.events || []).some((x: string) => x === "*" || x === type || (x.endsWith(".*") && type.startsWith(x.slice(0, -1))))).map((w) => deliver(w, evt)));
}

// ---------------------------------------------------------------- server
