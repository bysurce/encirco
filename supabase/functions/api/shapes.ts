// Shapes, validation and helpers for the Encirco API (split from index.ts to keep each file small).
// deno-lint-ignore-file no-explicit-any
export const API_VERSION = "2026-12-20";
export const payUrl = (f: Any) => `https://encir.co/dashboard/${({ company: "registrations", "business-name": "registrations" } as Record<string, string>)[f.filing_slug] || "registrations"}/${f.id}/`;
export class ApiError extends Error {
  // deno-lint-ignore no-explicit-any
  extra?: any;
  constructor(public status: number, public type: string, public code: string, message: string, public param?: string) { super(message); }
}
export const bad = (code: string, message: string, param?: string) => new ApiError(400, "invalid_request_error", code, message, param);
export const notFound = (what = "resource") => new ApiError(404, "invalid_request_error", "resource_missing", `No such ${what}.`);
export const conflict = (code: string, message: string) => new ApiError(409, "invalid_request_error", code, message);

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, idempotency-key, encirco-version, encirco-partner, apikey, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "request-id, encirco-version, idempotent-replayed, ratelimit-limit, ratelimit-remaining",
};
export const send = (body: unknown, status: number, rid: string, extra: Record<string, string> = {}) =>
  new Response(status === 204 ? null : JSON.stringify(body, null, 2), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "request-id": rid, "encirco-version": API_VERSION, ...extra },
  });
export const rid = () => "req_" + crypto.randomUUID().replace(/-/g, "").slice(0, 24);
export const sha256 = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
export async function hmac256(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const str = (v: unknown, max = 200) => (v == null ? "" : String(v).trim().slice(0, max));
export const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const newPersonId = () => "per_" + crypto.randomUUID().replace(/-/g, "").slice(0, 20);

export const NG_STATES = ["Abia", "Abuja (FCT)", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];
export const toState = (v: unknown) => {
  const k = String(v || "").toLowerCase().replace(/state|[^a-z]/g, "");
  if (!k) return "";
  if (["fct", "abuja", "abujafct", "fctabuja"].includes(k)) return "Abuja (FCT)";
  return NG_STATES.find((s) => s.toLowerCase().replace(/[^a-z]/g, "") === k) || "";
};
export const hasLtd = (n: string) => /\b(limited|ltd\.?)\s*$/i.test(n.trim());
export const CONSENT = ["bank", "insurance", "federal", "national", "state", "government", "university", "polytechnic", "church", "mosque", "foundation", "microfinance", "mortgage", "pharmacy", "security", "investment", "oil", "gas", "petroleum", "chartered", "nigeria", "nigerian"];
export const WEAK = /\b(global|nigeria|nig|services|enterprises?|ventures?|international|limited|ltd)\b/gi;

// ---------------------------------------------------------------- public shapes
export const STATUS_OUT: Record<string, string> = { draft: "draft", submitted: "submitted", in_review: "filed", query: "action_required", approved: "registered", rejected: "rejected" };
export const TYPE_OUT: Record<string, string> = { company: "company", "business-name": "business_name" };
export const TYPE_IN: Record<string, string> = { company: "company", business_name: "business-name", "business-name": "business-name" };
// deno-lint-ignore no-explicit-any
export type Any = any;

export function personOut(p: Any, docs: Any[] = []) {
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
export function incOut(f: Any, extra: { docs?: Any[]; openQueries?: number; nameCheck?: Any } = {}) {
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
    customer: d.customer ? { name: d.customer.name || null, email: d.customer.email || null, phone: d.customer.phone || null } : null,
    metadata: f.metadata || {},
    created_at: f.created_at, updated_at: f.updated_at, submitted_at: f.submitted_at || null,
  };
}

// ---------------------------------------------------------------- input mapping
export const ROLE_FROM = (roles: string[], type: string) => {
  if (type === "business-name") return "Proprietor";
  const dir = roles.includes("director"), sh = roles.includes("shareholder");
  if (dir && sh) return "Director and shareholder";
  if (dir) return "Director";
  if (sh) return "Shareholder";
  return "";
};
export function personIn(body: Any, type: string, prev: Any = {}) {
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
export function applyIncorporation(body: Any, type: string, prev: Any = {}) {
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
export function syncShares(d: Any) {
  const tot = Number(d.share_capital) || 1000000;
  for (const x of d.directors || []) x.shares = /shareholder/i.test(x.role || "") ? Math.round((tot * (Number(x.pct) || 0)) / 100) : 0;
  d.shareholders = (d.directors || []).filter((x: Any) => /shareholder/i.test(x.role || "")).map((x: Any) => ({ name: [x.first, x.last].filter(Boolean).join(" "), shares: x.shares, pct: x.pct }));
}
// Everything CAC needs before we can file. Returns a list of problems (empty = ready).
export function readiness(f: Any) {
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

