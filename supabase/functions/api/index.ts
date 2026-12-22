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
import type { Any } from "./shapes.ts";
import { API_VERSION, payUrl, ApiError, bad, notFound, conflict, CORS, send, rid, sha256, hmac256, str, isObj, uuidRe, newPersonId, NG_STATES, toState, hasLtd, CONSENT, WEAK, STATUS_OUT, TYPE_OUT, TYPE_IN, personOut, incOut, ROLE_FROM, personIn, applyIncorporation, syncShares, readiness } from "./shapes.ts";
import type { Ctx } from "./core.ts";
import { SB_URL, SRK, db, RATE_PER_MIN, MAX_UPLOAD, TOP_UP_URL, naira, isCustomer, partnerOnly, scoped, via, getFiling, extras, full, Busy, saveData, editable, invitePerson, event, routes, deliver, internalEvent } from "./core.ts";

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
    } else if (/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) {
      // Partner portal: a marketer signed in to encir.co/partners files for their customers with their own session.
      const { data: { user: u } } = await db.auth.getUser(key);
      if (!u) throw new ApiError(401, "authentication_error", "invalid_token", "Your session has expired. Sign in to the Partner portal again.");
      const want = req.headers.get("encirco-partner") || "";
      const { data: mems } = await db.from("enc_partner_members").select("partner_id, enc_partners(id, name, kind, status)").eq("user_id", u.id);
      const m = (mems || []).filter((x: Any) => ["reseller", "bank"].includes(x.enc_partners?.kind)).find((x: Any) => !want || x.partner_id === want);
      if (!m) throw new ApiError(403, "permission_error", "not_a_marketer", "Only Encirco referral partners can file from the Partner portal.");
      if (m.enc_partners.status !== "active") throw new ApiError(403, "permission_error", "partner_paused", "Your referral account is paused. Contact Encirco.");
      ctx = { partner: m.enc_partners, key: { id: null, scopes: ["full"], env: "live" }, live: true, owner: u.id, rid: id, user: u.id, app: "Partner portal", portal: true };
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
    const { count } = ctx.key.id ? await db.from("enc_api_requests").select("id", { count: "exact", head: true }).eq("key_id", ctx.key.id).gte("at", since)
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
