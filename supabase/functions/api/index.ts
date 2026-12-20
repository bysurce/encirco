// Encirco API v1 — embed Nigerian company and business-name registration in your own product.
// Base URL: https://encir.co/v1  (also https://fgppaqohseolxvskmymf.supabase.co/functions/v1/api/v1)
// Auth:     Authorization: Bearer enc_live_… | enc_test_…   (keys from the Partner portal → API keys)
// Test keys create sandbox registrations: nothing is filed, nobody is emailed, and you can move them through
// every status with POST /v1/test/incorporations/:id/advance.
//
// Every response is JSON. Errors look like { "error": { "type", "code", "message", "param" } }.
// Lists look like { "object": "list", "data": [...], "has_more": bool, "next_cursor": string|null }.
// POST requests accept an Idempotency-Key header; the first response is replayed for 24 hours.
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(SB_URL, SRK, { auth: { persistSession: false } });
const API_VERSION = "2026-12-20";
const RATE_PER_MIN = 120;
const MAX_UPLOAD = 10 * 1024 * 1024;
const TOP_UP_URL = "https://encir.co/partners/wallet/";
const naira = (n: unknown) => "₦" + Math.round(Number(n) || 0).toLocaleString("en-NG");

// ---------------------------------------------------------------- helpers
// Two ways in: a partner API key (enc_live_/enc_test_), or "Sign in with Encirco" (enc_at_ OAuth token) from an app like
// Claude, which acts as that customer: their own registrations, paid by them on encir.co.
type Ctx = { partner: { id: string; name: string; kind: string; status: string } | null; key: { id: string | null; scopes: string[]; env: string }; live: boolean; owner: string | null; rid: string; user: string | null; app: string | null };
const isCustomer = (ctx: Ctx) => !ctx.partner;
const partnerOnly = (ctx: Ctx) => { if (isCustomer(ctx)) throw new ApiError(403, "permission_error", "partner_only", "This needs a partner API key. Signed-in customers can check names, register, add people and track their own registrations."); };
// Which registrations a caller can see: a partner's (in this mode), or a customer's own (not made through a partner).
const scoped = (ctx: Ctx, q: Any) => ctx.partner ? q.eq("partner_id", ctx.partner.id).eq("livemode", ctx.live) : q.eq("owner_id", ctx.user).is("partner_id", null);
const via = (ctx: Ctx) => ctx.partner ? ctx.partner.name : ctx.app || "a connected app";
const payUrl = (f: Any) => `https://encir.co/dashboard/${({ company: "registrations", "business-name": "registrations" } as Record<string, string>)[f.filing_slug] || "registrations"}/${f.id}/`;
class ApiError extends Error {
  // deno-lint-ignore no-explicit-any
  extra?: any;
  constructor(public status: number, public type: string, public code: string, message: string, public param?: string) { super(message); }
}
const bad = (code: string, message: string, param?: string) => new ApiError(400, "invalid_request_error", code, message, param);
const notFound = (what = "resource") => new ApiError(404, "invalid_request_error", "resource_missing", `No such ${what}.`);
const conflict = (code: string, message: string) => new ApiError(409, "invalid_request_error", code, message);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, idempotency-key, encirco-version",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "request-id, encirco-version, idempotent-replayed, ratelimit-limit, ratelimit-remaining",
};
const send = (body: unknown, status: number, rid: string, extra: Record<string, string> = {}) =>
  new Response(status === 204 ? null : JSON.stringify(body, null, 2), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "request-id": rid, "encirco-version": API_VERSION, ...extra },
  });
const rid = () => "req_" + crypto.randomUUID().replace(/-/g, "").slice(0, 24);
const sha256 = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hmac256(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const str = (v: unknown, max = 200) => (v == null ? "" : String(v).trim().slice(0, max));
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const newPersonId = () => "per_" + crypto.randomUUID().replace(/-/g, "").slice(0, 20);

const NG_STATES = ["Abia", "Abuja (FCT)", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];
const toState = (v: unknown) => {
  const k = String(v || "").toLowerCase().replace(/state|[^a-z]/g, "");
  if (!k) return "";
  if (["fct", "abuja", "abujafct", "fctabuja"].includes(k)) return "Abuja (FCT)";
  return NG_STATES.find((s) => s.toLowerCase().replace(/[^a-z]/g, "") === k) || "";
};
const hasLtd = (n: string) => /\b(limited|ltd\.?)\s*$/i.test(n.trim());
const CONSENT = ["bank", "insurance", "federal", "national", "state", "government", "university", "polytechnic", "church", "mosque", "foundation", "microfinance", "mortgage", "pharmacy", "security", "investment", "oil", "gas", "petroleum", "chartered", "nigeria", "nigerian"];
const WEAK = /\b(global|nigeria|nig|services|enterprises?|ventures?|international|limited|ltd)\b/gi;

// ---------------------------------------------------------------- public shapes
const STATUS_OUT: Record<string, string> = { draft: "draft", submitted: "submitted", in_review: "filed", query: "action_required", approved: "registered", rejected: "rejected" };
const TYPE_OUT: Record<string, string> = { company: "company", "business-name": "business_name" };
const TYPE_IN: Record<string, string> = { company: "company", business_name: "business-name", "business-name": "business-name" };
// deno-lint-ignore no-explicit-any
type Any = any;

function personOut(p: Any, docs: Any[] = []) {
  const roles = [/director/i.test(p.role || "") ? "director" : null, /shareholder/i.test(p.role || "") ? "shareholder" : null, /proprietor/i.test(p.role || "") ? "proprietor" : null].filter(Boolean);
  const full = [p.first, p.other, p.last].filter(Boolean).join(" ");
  const has = (k: string) => docs.some((d) => d.person === [p.first, p.last].filter(Boolean).join(" ") && d.kind === k);
  const need = ["first", "last", "dob", "gender", "nationality", "origin", "occupation", "phone", "nin", "house", "street", "city", "res_state"];
  const complete = need.every((k) => String(p[k] || "").trim()) && /^\d{11}$/.test(String(p.nin || ""));
  return {
    id: p.id, object: "person", roles,
    ownership_percent: roles.includes("shareholder") ? Number(p.pct) || 0 : null,
    first_name: p.first || null, last_name: p.last || null, other_names: p.other || null, full_name: full || null,
    date_of_birth: p.dob || null, gender: p.gender ? String(p.gender).toLowerCase() : null, nationality: p.nationality || null,
    state_of_origin: p.origin || null, occupation: p.occupation || null, email: p.email || null, phone: p.phone || null,
    nin_last4: p.nin ? String(p.nin).slice(-4) : null,
    address: { house_number: p.house || null, street: p.street || null, city: p.city || null, state: p.res_state || null, country: p.country || null },
    details_status: p.invite?.status === "invited" ? "invited" : complete ? "complete" : "incomplete",
    invite: p.invite ? { id: p.invite.id, status: p.invite.status === "submitted" ? "completed" : p.invite.status, sent_at: p.invite.at || null } : null,
    documents: { nin_slip: has("nin"), signature: has("signature"), passport_photo: has("photo") },
  };
}
function incOut(f: Any, extra: { docs?: Any[]; openQueries?: number; nameCheck?: Any } = {}) {
  const d = f.data || {};
  const co = f.filing_slug === "company";
  const w = d.witness || { by: "encirco" };
  const sec = d.secretary && typeof d.secretary === "object" ? d.secretary : null;
  return {
    id: f.id, object: "incorporation", livemode: f.livemode !== false,
    type: TYPE_OUT[f.filing_slug] || f.filing_slug, status: STATUS_OUT[f.status] || f.status,
    names: d.names || [],
    reserved_name: extra.nameCheck?.status === "reserved" ? extra.nameCheck.reserved_name : null,
    name_check: extra.nameCheck ? { status: extra.nameCheck.status, reserved_name: extra.nameCheck.reserved_name || null, reason: extra.nameCheck.reason || null } : null,
    business: {
      nature_of_business: d.activity || null, description: d.description || null,
      registered_address: { street: d.address?.street || null, city: d.address?.city || null, state: d.address?.state || null },
      email: d.email || null, phone: d.phone || null,
    },
    share_capital: co ? Number(d.share_capital) || 1000000 : null,
    people: (d.directors || []).map((p: Any) => personOut(p, extra.docs || [])),
    witness: w.by === "own" ? { provided_by: "you", name: w.name || null, phone: w.phone || null, email: w.email || null, address: w.address || null, occupation: w.occupation || null } : { provided_by: "encirco" },
    secretary: sec ? (sec.kind === "director" ? { type: "director", person_id: sec.person_id } : { type: "individual", name: sec.name || null, phone: sec.phone || null, email: sec.email || null, address: sec.address || null }) : null,
    payment: { amount: f.amount_ngn ?? null, currency: "NGN", status: f.payment_status === "awaiting" ? "pending" : f.payment_status, method: f.payment_method === "partner" ? "partner_account" : f.payment_method || null, paid_at: f.paid_at || null,
      ...(!f.partner_id && f.status !== "draft" && f.payment_status !== "paid" ? { pay_url: payUrl(f) } : {}) },
    registration: { rc_number: f.rc_number || null, registry_reference: f.registry_ref || null },
    open_queries: extra.openQueries ?? null,
    external_ref: f.external_ref || null,
    metadata: f.metadata || {},
    created_at: f.created_at, updated_at: f.updated_at, submitted_at: f.submitted_at || null,
  };
}

// ---------------------------------------------------------------- input mapping
const ROLE_FROM = (roles: string[], type: string) => {
  if (type === "business-name") return "Proprietor";
  const dir = roles.includes("director"), sh = roles.includes("shareholder");
  if (dir && sh) return "Director and shareholder";
  if (dir) return "Director";
  if (sh) return "Shareholder";
  return "";
};
function personIn(body: Any, type: string, prev: Any = {}) {
  if (!isObj(body)) throw bad("parameter_invalid", "Each person must be an object.");
  const p: Any = { ...prev };
  const set = (k: string, v: unknown, max = 120) => { if (v !== undefined) p[k] = v === null ? "" : str(v, max); };
  set("first", body.first_name, 60); set("last", body.last_name, 60); set("other", body.other_names, 60);
  if (body.date_of_birth !== undefined) {
    const v = str(body.date_of_birth, 10);
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw bad("parameter_invalid", "date_of_birth must be YYYY-MM-DD.", "date_of_birth");
    if (v && Date.now() - Date.parse(v) < 18 * 365.25 * 864e5) throw bad("person_underage", "Directors and shareholders must be at least 18.", "date_of_birth");
    p.dob = v;
  }
  if (body.gender !== undefined) { const g = str(body.gender, 10).toLowerCase(); if (g && !["female", "male"].includes(g)) throw bad("parameter_invalid", "gender must be female or male.", "gender"); p.gender = g ? g[0].toUpperCase() + g.slice(1) : ""; }
  set("nationality", body.nationality, 40); set("origin", body.state_of_origin, 40); set("occupation", body.occupation, 60);
  set("phone", body.phone, 20);
  if (body.email !== undefined) { const e = str(body.email, 120).toLowerCase(); if (e && !/^\S+@\S+\.\S+$/.test(e)) throw bad("parameter_invalid", "email isn’t a valid email address.", "email"); p.email = e; }
  if (body.nin !== undefined) { const n = String(body.nin ?? "").replace(/\D/g, ""); if (n && n.length !== 11) throw bad("parameter_invalid", "nin must be 11 digits.", "nin"); p.nin = n; }
  if (body.address !== undefined) {
    if (!isObj(body.address)) throw bad("parameter_invalid", "address must be an object.", "address");
    const a = body.address;
    if (a.house_number !== undefined) p.house = str(a.house_number, 20);
    if (a.street !== undefined) p.street = str(a.street, 120);
    if (a.city !== undefined) p.city = str(a.city, 60);
    if (a.state !== undefined) p.res_state = toState(a.state) || str(a.state, 40);
    if (a.country !== undefined) p.country = str(a.country, 40);
  }
  if (!p.nationality) p.nationality = "Nigerian";
  if (!p.country) p.country = "Nigeria";
  if (body.roles !== undefined || !p.role) {
    const roles = Array.isArray(body.roles) ? body.roles.map((r: unknown) => String(r).toLowerCase()) : type === "business-name" ? ["proprietor"] : [];
    const bad1 = roles.find((r: string) => !["director", "shareholder", "proprietor"].includes(r));
    if (bad1) throw bad("parameter_invalid", `Unknown role “${bad1}”. Use director, shareholder or proprietor.`, "roles");
    p.role = ROLE_FROM(roles, type);
    if (!p.role) throw bad("parameter_missing", "roles is required: [\"director\"], [\"shareholder\"] or both.", "roles");
  }
  if (body.ownership_percent !== undefined) {
    const v = Number(body.ownership_percent);
    if (!(v > 0 && v <= 100)) throw bad("parameter_invalid", "ownership_percent must be more than 0 and at most 100.", "ownership_percent");
    p.pct = Math.round(v * 100) / 100;
  }
  if (/shareholder/i.test(p.role) && !(Number(p.pct) > 0)) throw bad("parameter_missing", "Shareholders need ownership_percent.", "ownership_percent");
  if (!/shareholder/i.test(p.role)) p.pct = 0;
  if (!p.id) p.id = newPersonId();
  return p;
}
function applyIncorporation(body: Any, type: string, prev: Any = {}) {
  const d: Any = { ...prev };
  if (body.names !== undefined) {
    if (!Array.isArray(body.names) || !body.names.length || body.names.length > 2) throw bad("parameter_invalid", "names must be an array of one or two proposed names (first choice first).", "names");
    d.names = body.names.map((n: unknown) => str(n, 120)).filter(Boolean);
    if (type === "company") { const nl = d.names.find((n: string) => !hasLtd(n)); if (nl) throw bad("name_missing_limited", `A limited company’s name must end with “Limited”, e.g. “${nl} Limited”.`, "names"); }
  }
  if (body.business !== undefined) {
    if (!isObj(body.business)) throw bad("parameter_invalid", "business must be an object.", "business");
    const b = body.business;
    if (b.nature_of_business !== undefined) d.activity = str(b.nature_of_business, 160);
    if (b.description !== undefined) d.description = str(b.description, 500);
    if (b.email !== undefined) d.email = str(b.email, 120);
    if (b.phone !== undefined) d.phone = str(b.phone, 20);
    if (b.registered_address !== undefined) {
      if (!isObj(b.registered_address)) throw bad("parameter_invalid", "business.registered_address must be an object.", "business.registered_address");
      const a = b.registered_address;
      d.address = { ...(d.address || {}), mode: "own" };
      if (a.street !== undefined) d.address.street = [str(a.street, 160), a.city ? str(a.city, 60) : ""].filter(Boolean).join(", ");
      if (a.city !== undefined) d.address.city = str(a.city, 60);
      if (a.state !== undefined) { const s = toState(a.state); if (!s) throw bad("parameter_invalid", `“${a.state}” isn’t a Nigerian state. Use one of the 36 states or Abuja (FCT).`, "business.registered_address.state"); d.address.state = s; }
    }
  }
  if (body.share_capital !== undefined) {
    if (type !== "company") throw bad("parameter_invalid", "share_capital only applies to companies.", "share_capital");
    const v = Math.round(Number(body.share_capital));
    if (!(v >= 100000 && v <= 1e12)) throw bad("parameter_invalid", "share_capital must be at least 100000 (₦100,000).", "share_capital");
    d.share_capital = v;
  }
  if (body.witness !== undefined) {
    const w = body.witness;
    if (!isObj(w)) throw bad("parameter_invalid", "witness must be an object.", "witness");
    if (w.provided_by === "encirco" || !w.provided_by) d.witness = { by: "encirco" };
    else if (w.provided_by === "you") {
      d.witness = { by: "own", name: str(w.name, 120), phone: str(w.phone, 20), email: str(w.email, 120), address: str(w.address, 200), occupation: str(w.occupation, 60) };
      if (!d.witness.name || !d.witness.phone || !d.witness.address || !d.witness.occupation) throw bad("parameter_missing", "Your witness needs name, phone, address and occupation.", "witness");
    } else throw bad("parameter_invalid", "witness.provided_by must be encirco or you.", "witness.provided_by");
  }
  if (body.secretary !== undefined) {
    const s = body.secretary;
    if (s === null) d.secretary = null;
    else if (!isObj(s)) throw bad("parameter_invalid", "secretary must be an object or null.", "secretary");
    else if (s.type === "director") d.secretary = { kind: "director", person_id: str(s.person_id, 60) };
    else { d.secretary = { kind: "other", name: str(s.name, 120), phone: str(s.phone, 20), email: str(s.email, 120), address: str(s.address, 200) }; if (!d.secretary.name || !d.secretary.phone || !d.secretary.address) throw bad("parameter_missing", "secretary needs name, phone and address.", "secretary"); }
  }
  return d;
}
function syncShares(d: Any) {
  const tot = Number(d.share_capital) || 1000000;
  for (const x of d.directors || []) x.shares = /shareholder/i.test(x.role || "") ? Math.round((tot * (Number(x.pct) || 0)) / 100) : 0;
  d.shareholders = (d.directors || []).filter((x: Any) => /shareholder/i.test(x.role || "")).map((x: Any) => ({ name: [x.first, x.last].filter(Boolean).join(" "), shares: x.shares, pct: x.pct }));
}
// Everything CAC needs before we can file. Returns a list of problems (empty = ready).
function readiness(f: Any) {
  const d = f.data || {}, co = f.filing_slug === "company", out: { code: string; message: string; param?: string }[] = [];
  const ppl = d.directors || [];
  if (!d.names?.length) out.push({ code: "names_missing", message: "Add at least one proposed name.", param: "names" });
  if (co && (d.names || []).some((n: string) => !hasLtd(n))) out.push({ code: "name_missing_limited", message: "Company names must end with “Limited”.", param: "names" });
  if (!d.activity) out.push({ code: "nature_of_business_missing", message: "Add business.nature_of_business.", param: "business.nature_of_business" });
  if (String(d.description || "").length < 20) out.push({ code: "description_too_short", message: "business.description needs a sentence or two (at least 20 characters).", param: "business.description" });
  if (!d.address?.street) out.push({ code: "address_missing", message: "Add business.registered_address.street.", param: "business.registered_address" });
  if (!d.address?.state) out.push({ code: "address_state_missing", message: "Add business.registered_address.state.", param: "business.registered_address.state" });
  if (!ppl.length) out.push({ code: "people_missing", message: co ? "Add at least one director." : "Add at least one proprietor.", param: "people" });
  if (co) {
    if (ppl.length && !ppl.some((p: Any) => /director/i.test(p.role || ""))) out.push({ code: "director_missing", message: "Add at least one director.", param: "people" });
    const shs = ppl.filter((p: Any) => /shareholder/i.test(p.role || ""));
    const tot = Math.round(shs.reduce((s: number, p: Any) => s + (Number(p.pct) || 0), 0) * 100) / 100;
    if (ppl.length && !shs.length) out.push({ code: "shareholder_missing", message: "Add at least one shareholder (a director can also be one).", param: "people" });
    else if (shs.length && Math.abs(tot - 100) > 0.05) out.push({ code: "ownership_not_100", message: `Ownership adds up to ${tot}%. It must add up to 100%.`, param: "people" });
  }
  for (const p of ppl) {
    if (p.invite?.status === "invited") continue;
    const po = personOut(p);
    if (po.details_status !== "complete") out.push({ code: "person_incomplete", message: `${po.full_name || "A person"} is missing details. Fill them in, or invite them to add their own.`, param: `people.${p.id}` });
  }
  if (d.witness?.by === "own" && (!d.witness.name || !d.witness.address)) out.push({ code: "witness_incomplete", message: "Your witness needs name, phone, address and occupation.", param: "witness" });
  return out;
}

// ---------------------------------------------------------------- data access
async function getFiling(ctx: Ctx, id: string) {
  if (!uuidRe.test(id)) throw notFound("incorporation");
  const { data, error } = await scoped(ctx, db.from("enc_filings").select("*").eq("id", id)).maybeSingle();
  if (error) throw error;
  if (!data) throw notFound("incorporation");
  return data;
}
async function extras(f: Any) {
  const [docs, q, nc] = await Promise.all([
    db.from("enc_documents").select("id, kind, person, name, mime, size_bytes, created_at").eq("filing_id", f.id),
    db.from("enc_filing_queries").select("id", { count: "exact", head: true }).eq("filing_id", f.id).eq("status", "open"),
    db.from("enc_name_checks").select("status, reserved_name, reason").eq("filing_id", f.id).order("created_at", { ascending: false }).limit(1),
  ]);
  return { docs: docs.data || [], openQueries: q.count || 0, nameCheck: nc.data?.[0] || null };
}
const full = async (f: Any) => incOut(f, await extras(f));
// Saves only if nobody changed the incorporation since we read it (updated_at is bumped by a trigger on every write).
// If two calls race (AI agents often call tools in parallel), the loser is re-run from fresh data by the handler.
class Busy extends Error {}
async function saveData(f: Any, data: Any, more: Any = {}) {
  let q = db.from("enc_filings").update({ data, ...more }).eq("id", f.id);
  if (f.updated_at) q = q.eq("updated_at", f.updated_at);
  const { data: rows, error } = await q.select("*");
  if (error) throw error;
  if (!rows?.length) throw new Busy();
  return rows[0];
}
const editable = (f: Any) => { if (f.status !== "draft") throw conflict("incorporation_not_editable", "This incorporation has been submitted, so it can’t be changed through the API. Answer its queries instead, or contact Encirco."); };
async function invitePerson(ctx: Ctx, filing: string, person: string, email: string) {
  const { error } = ctx.partner ? await db.rpc("enc_api_invite_person", { p_partner: ctx.partner.id, p_filing: filing, p_person: person, p_email: email, p_send: ctx.live })
    : await db.rpc("enc_api_invite_person_c", { p_owner: ctx.user, p_filing: filing, p_person: person, p_email: email });
  if (error) throw error;
}
async function event(fid: string, kind: string, title: string, detail?: string) { await db.from("enc_filing_events").insert({ filing_id: fid, kind, title: title.slice(0, 200), detail: detail?.slice(0, 2000) || null }); }

// ---------------------------------------------------------------- handlers
async function routes(req: Request, ctx: Ctx, parts: string[], body: Any, url: URL): Promise<[unknown, number]> {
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
      const { data: taken } = await db.rpc("enc_api_name_taken", { p_name: n });
      if (taken) reasons.push({ code: "already_registered", message: "A business with this name is already registered or reserved." });
      const verdict = reasons.some((r) => ["already_registered", "too_short", "missing_limited"].includes(r.code)) ? "unavailable" : reasons.length ? "unlikely" : consent.length ? "needs_consent" : "likely_available";
      out.push({ object: "name_check", name: n, result: verdict, reasons, consent_words: consent });
    }
    return [{ object: "list", data: out, has_more: false, next_cursor: null, note: "Checked against Encirco records and CAC naming rules. The Corporate Affairs Commission makes the final decision when we reserve the name." }, 200];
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
    }).select("*").single();
    if (error) throw error;
    await event(f.id, "created", ctx.partner ? `Created through the API by ${ctx.partner.name}` : `Started in ${via(ctx)}`);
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
async function deliver(w: Any, evt: Any) {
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
async function internalEvent(body: Any) {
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
Deno.serve(async (req) => {
  const id = rid();
  const started = Date.now();
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  // Path arrives as /api/v1/... (Supabase) — strip everything before /v1.
  const path = url.pathname.replace(/^.*?\/(v1|internal)(?=\/|$)/, "/$1").replace(/\/+$/, "");
  const parts = path.split("/").filter(Boolean);

  // Database → webhook fan-out
  if (parts[0] === "internal") {
    const want = (await db.rpc("enc_secret", { secret_name: "enc_notify_secret" })).data;
    if (!want || req.headers.get("x-enc-secret") !== want) return send({ error: { type: "authentication_error", code: "unauthorized", message: "Unauthorized" } }, 401, id);
    const body = await req.json().catch(() => ({}));
    try { await internalEvent(body); } catch (e) { console.error("event", e); }
    return send({ ok: true }, 200, id);
  }
  if (parts[0] !== "v1") return send({ error: { type: "invalid_request_error", code: "resource_missing", message: "Use /v1. Docs: https://encir.co/docs/api/" } }, 404, id);

  let ctx: Ctx | null = null; let status = 500; let code: string | null = null;
  try {
    const auth = req.headers.get("authorization") || "";
    const key = auth.replace(/^Bearer\s+/i, "").trim();
    if (/^enc_at_[A-Za-z0-9_-]{20,80}$/.test(key)) {
      // Signed in with Encirco (OAuth): act as this customer.
      const { data: t } = await db.from("enc_oauth_tokens").select("id, user_id, client_id, expires_at, revoked_at, kind").eq("token_hash", await sha256(key)).maybeSingle();
      if (!t || t.kind !== "access" || t.revoked_at || new Date(t.expires_at).getTime() < Date.now()) throw new ApiError(401, "authentication_error", "invalid_token", "This sign-in has expired or was disconnected. Sign in with Encirco again.");
      const { data: app } = await db.from("enc_oauth_clients").select("name").eq("client_id", t.client_id).maybeSingle();
      db.from("enc_oauth_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", t.id).then(() => {});
      ctx = { partner: null, key: { id: null, scopes: ["full"], env: "live" }, live: true, owner: t.user_id, rid: id, user: t.user_id, app: app?.name || null };
    } else {
      if (!/^enc_(live|test)_[A-Za-z0-9]{32}$/.test(key)) throw new ApiError(401, "authentication_error", "invalid_api_key", "Send your API key in the Authorization header as a Bearer token.");
      const { data: k } = await db.from("enc_api_keys").select("id, partner_id, env, scopes, revoked_at").eq("key_hash", await sha256(key)).maybeSingle();
      if (!k || k.revoked_at) throw new ApiError(401, "authentication_error", "invalid_api_key", "This API key is invalid or has been revoked.");
      const { data: p } = await db.from("enc_partners").select("id, name, kind, status").eq("id", k.partner_id).single();
      const { data: mem } = await db.from("enc_partner_members").select("user_id, role, created_at").eq("partner_id", p.id).order("created_at");
      const owner = (mem || []).find((x) => x.role === "owner")?.user_id || (mem || [])[0]?.user_id || null;
      if (p.status === "paused") throw new ApiError(403, "permission_error", "partner_paused", "Your partner account is paused. Contact Encirco.");
      ctx = { partner: p, key: { id: k.id, scopes: k.scopes?.length ? k.scopes : ["full"], env: k.env }, live: key.startsWith("enc_live_"), owner, rid: id, user: null, app: null };
    }
    const p = ctx.partner;

    // Rate limit per key, or per signed-in customer
    const since = new Date(Date.now() - 60000).toISOString();
    const { count } = ctx.partner ? await db.from("enc_api_requests").select("id", { count: "exact", head: true }).eq("key_id", ctx.key.id).gte("at", since)
      : await db.from("enc_api_requests").select("id", { count: "exact", head: true }).eq("user_id", ctx.user).gte("at", since);
    if ((count || 0) >= RATE_PER_MIN) throw new ApiError(429, "rate_limit_error", "rate_limited", `Too many requests. The limit is ${RATE_PER_MIN} a minute per key.`);
    if (ctx.key.id) db.from("enc_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", ctx.key.id).then(() => {});

    let body: Any = {};
    if (["POST", "PATCH"].includes(req.method)) {
      const raw = await req.text();
      if (raw) { try { body = JSON.parse(raw); } catch { throw bad("invalid_json", "The request body isn’t valid JSON."); } }
      if (!isObj(body)) throw bad("invalid_json", "The request body must be a JSON object.");
    }

    // Idempotency for POST
    const ik = req.method === "POST" && p ? req.headers.get("idempotency-key") : null;
    if (ik) {
      const { data: prev } = await db.from("enc_api_idempotency").select("*").eq("partner_id", p!.id).eq("livemode", ctx.live).eq("key", ik.slice(0, 255)).maybeSingle();
      if (prev) {
        if (prev.path !== path) throw bad("idempotency_key_reused", "This Idempotency-Key was used for a different request.");
        status = prev.status;
        return send(prev.response, prev.status, id, { "idempotent-replayed": "true" });
      }
    }

    let res: [unknown, number] | null = null;
    for (let t = 0; !res; t++) {
      try { res = await routes(req, ctx, parts.slice(1), body, url); }
      catch (x) {
        if (!(x instanceof Busy)) throw x;
        if (t >= 4) throw new ApiError(409, "conflict_error", "concurrent_update", "This incorporation was changed by another request at the same time. Try again.");
        await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
      }
    }
    const [out, st] = res;
    status = st;
    if (ik && st < 500 && p) await db.from("enc_api_idempotency").insert({ partner_id: p.id, livemode: ctx.live, key: ik.slice(0, 255), method: req.method, path, status: st, response: out }).then(() => {}, () => {});
    if (Math.random() < 0.01) db.rpc("enc_api_housekeeping").then(() => {});
    return send(out, st, id, { "ratelimit-limit": String(RATE_PER_MIN), "ratelimit-remaining": String(Math.max(0, RATE_PER_MIN - 1 - (count || 0))) });
  } catch (err) {
    // deno-lint-ignore no-explicit-any
    const e = err as any;
    if (e instanceof ApiError) {
      status = e.status; code = e.code;
      return send({ error: { type: e.type, code: e.code, message: e.message, ...(e.param ? { param: e.param } : {}), ...(e.extra || {}), request_id: id } }, e.status, id);
    }
    console.error(id, e);
    status = 500; code = "api_error";
    const msg = String(e?.message || "");
    if (/duplicate key|unique/i.test(msg)) { status = 409; return send({ error: { type: "invalid_request_error", code: "conflict", message: "That conflicts with an existing record.", request_id: id } }, 409, id); }
    if (/check constraint|violates/i.test(msg)) { status = 400; return send({ error: { type: "invalid_request_error", code: "parameter_invalid", message: "One of the values isn’t allowed. Check the docs for that field.", request_id: id } }, 400, id); }
    return send({ error: { type: "api_error", code: "api_error", message: "Something went wrong on our side. Try again; if it keeps happening, send us the request_id.", request_id: id } }, 500, id);
  } finally {
    if (ctx) db.from("enc_api_requests").insert({ request_id: id, partner_id: ctx.partner?.id ?? null, user_id: ctx.user, key_id: ctx.key.id, livemode: ctx.live, method: req.method, path: path.slice(0, 300), status, duration_ms: Date.now() - started, error_code: code }).then(() => {}, () => {});
  }
});
