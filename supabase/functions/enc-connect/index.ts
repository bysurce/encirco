// Google Meet (Google Calendar) and Zoom connections for Bookings.
//  POST {action:'start', provider, back} with the user's session → { url } to the provider's sign-in page.
//  GET  ?code&state                      → the provider sends the owner back here; we keep the tokens and return them to Bookings.
//  POST {action:'disconnect', provider} with the user's session → revokes and forgets the connection.
//  POST {action:'create'|'move'|'cancel', booking_id} or {action:'sync'} with x-enc-secret (from the database):
//       makes, moves or deletes the meeting for a booking, then sends the booking emails; sync copies busy times
//       from each connected Google Calendar so they come off the booking page.
// App credentials live in Vault: enc_google_client_id, enc_google_client_secret, enc_zoom_client_id, enc_zoom_client_secret.
// Tokens are stored in enc_cal_tokens, which no client can read.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SELF = `${URL_}/functions/v1/enc-connect`;
const SITE = "https://encir.co";
const TZ = "Africa/Lagos";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "content-type": "application/json" } });
const back = (to: string) => new Response(null, { status: 302, headers: { location: to } });

const cache = new Map<string, string>();
async function secret(name: string): Promise<string> {
  if (cache.has(name)) return cache.get(name)!;
  const { data } = await db.rpc("enc_secret", { secret_name: name });
  if (data) cache.set(name, data);
  return data || "";
}
const creds = async (p: string) => ({ id: await secret(`enc_${p}_client_id`), secret: await secret(`enc_${p}_client_secret`) });

// Signed state, so the callback knows who connected and can't be forged.
const enc = new TextEncoder();
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function hmac(s: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(await secret("enc_notify_secret") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", k, enc.encode(s)));
}
async function sign(o: Record<string, unknown>) { const p = b64u(enc.encode(JSON.stringify(o))); return `${p}.${await hmac(p)}`; }
async function unsign(s: string) {
  const [p, sig] = String(s || "").split(".");
  if (!p || !sig || sig !== await hmac(p)) return null;
  const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
  return o.exp > Date.now() ? o : null;
}
const safeBack = (b: unknown) => (typeof b === "string" && /^\/dashboard\/[\w\-/?=&.]*$/.test(b) ? b : "/dashboard/bookings/setup/");

// ---------- OAuth ----------
const GOOGLE_SCOPES = "openid email https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.freebusy";
async function startUrl(provider: string, state: string) {
  const c = await creds(provider);
  if (!c.id || !c.secret) return null;
  if (provider === "google") return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: c.id, redirect_uri: SELF, response_type: "code", scope: GOOGLE_SCOPES, access_type: "offline", prompt: "consent", include_granted_scopes: "true", state })}`;
  return `https://zoom.us/oauth/authorize?${new URLSearchParams({ response_type: "code", client_id: c.id, redirect_uri: SELF, state })}`;
}
async function tokenCall(provider: string, params: Record<string, string>) {
  const c = await creds(provider);
  const r = provider === "google"
    ? await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ...params, client_id: c.id, client_secret: c.secret }) })
    : await fetch("https://zoom.us/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", authorization: `Basic ${btoa(`${c.id}:${c.secret}`)}` }, body: new URLSearchParams(params) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${provider} token: ${j.error_description || j.reason || j.error || r.status}`);
  return j as { access_token: string; refresh_token?: string; expires_in: number; scope?: string; id_token?: string };
}
async function emailOf(provider: string, t: { access_token: string; id_token?: string }) {
  try {
    if (provider === "google" && t.id_token) return JSON.parse(atob(t.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || null;
    if (provider === "zoom") { const r = await fetch("https://api.zoom.us/v2/users/me", { headers: { authorization: `Bearer ${t.access_token}` } }); return (await r.json()).email || null; }
  } catch { /* not needed to work */ }
  return null;
}
type Row = { owner_id: string; provider: string; access_token: string; refresh_token: string; expires_at: string };
// A fresh access token for this owner and provider (refreshing it when it's about to expire).
async function access(owner: string, provider: string): Promise<string> {
  const { data: t } = await db.from("enc_cal_tokens").select("*").eq("owner_id", owner).eq("provider", provider).maybeSingle() as { data: Row | null };
  if (!t?.refresh_token) throw new Error("not_connected");
  if (t.access_token && new Date(t.expires_at).getTime() > Date.now() + 90e3) return t.access_token;
  const n = await tokenCall(provider, { grant_type: "refresh_token", refresh_token: t.refresh_token });
  await db.from("enc_cal_tokens").update({ access_token: n.access_token, refresh_token: n.refresh_token || t.refresh_token, expires_at: new Date(Date.now() + n.expires_in * 1000).toISOString(), error: null }).eq("owner_id", owner).eq("provider", provider);
  return n.access_token;
}
async function api(provider: string, token: string, method: string, url: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 204 || (method === "DELETE" && (r.status === 404 || r.status === 410))) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${provider} ${method} ${r.status}: ${j?.error?.message || j?.message || ""}`.slice(0, 300));
  return j;
}

// ---------- Meetings ----------
// deno-lint-ignore no-explicit-any
async function booking(id: string): Promise<any> { const { data } = await db.from("enc_bookings").select("*").eq("id", id).maybeSingle(); return data; }
const GCAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
// deno-lint-ignore no-explicit-any
async function createMeeting(b: any) {
  const provider = b.location?.kind === "meet" ? "google" : "zoom";
  const token = await access(b.owner_id, provider);
  const summary = `${b.title} with ${b.name}`;
  const description = [`Booked through Encirco.`, b.email && `Email: ${b.email}`, b.phone && `Phone: ${b.phone}`, b.notes && `Notes: ${b.notes}`].filter(Boolean).join("\n");
  if (provider === "google") {
    let ev = await api("google", token, "POST", `${GCAL}?conferenceDataVersion=1&sendUpdates=none`, {
      summary, description, start: { dateTime: b.start_at, timeZone: TZ }, end: { dateTime: b.end_at, timeZone: TZ },
      attendees: [b.email, ...(b.guests || [])].filter(Boolean).map((email: string) => ({ email })),
      conferenceData: { createRequest: { requestId: b.id, conferenceSolutionKey: { type: "hangoutsMeet" } } },
      reminders: { useDefault: true },
    });
    if (!ev.hangoutLink) { await new Promise((r) => setTimeout(r, 1500)); ev = await api("google", token, "GET", `${GCAL}/${ev.id}`); }
    return { provider, meeting_id: ev.id, link: ev.hangoutLink || ev.conferenceData?.entryPoints?.find((p: { entryPointType: string }) => p.entryPointType === "video")?.uri || null };
  }
  const m = await api("zoom", token, "POST", "https://api.zoom.us/v2/users/me/meetings", {
    topic: summary, type: 2, start_time: new Date(b.start_at).toISOString().replace(/\.\d{3}Z$/, "Z"), duration: b.duration_min, timezone: TZ, agenda: description.slice(0, 1900),
    settings: { join_before_host: false, waiting_room: true, mute_upon_entry: true },
  });
  return { provider, meeting_id: String(m.id), link: m.join_url };
}
// deno-lint-ignore no-explicit-any
async function moveMeeting(b: any) {
  const l = b.location || {}, provider = l.provider || (l.kind === "meet" ? "google" : "zoom");
  const token = await access(b.owner_id, provider);
  if (provider === "google") await api("google", token, "PATCH", `${GCAL}/${encodeURIComponent(l.meeting_id)}?sendUpdates=none`, { start: { dateTime: b.start_at, timeZone: TZ }, end: { dateTime: b.end_at, timeZone: TZ } });
  else await api("zoom", token, "PATCH", `https://api.zoom.us/v2/meetings/${encodeURIComponent(l.meeting_id)}`, { start_time: new Date(b.start_at).toISOString().replace(/\.\d{3}Z$/, "Z"), duration: b.duration_min, timezone: TZ });
}
// deno-lint-ignore no-explicit-any
async function cancelMeeting(b: any) {
  const l = b.location || {}, provider = l.provider || (l.kind === "meet" ? "google" : "zoom");
  const token = await access(b.owner_id, provider);
  if (provider === "google") await api("google", token, "DELETE", `${GCAL}/${encodeURIComponent(l.meeting_id)}?sendUpdates=none`);
  else await api("zoom", token, "DELETE", `https://api.zoom.us/v2/meetings/${encodeURIComponent(l.meeting_id)}`);
}
const noteError = (owner: string, provider: string, e: unknown) => db.from("enc_cal_tokens").update({ error: String((e as Error).message || e).slice(0, 300) }).eq("owner_id", owner).eq("provider", provider);

// Busy times for the next 60 days from one Google Calendar.
async function syncOne(owner: string) {
  const token = await access(owner, "google");
  const timeMin = new Date().toISOString(), timeMax = new Date(Date.now() + 62 * 864e5).toISOString();
  const r = await api("google", token, "POST", "https://www.googleapis.com/calendar/v3/freeBusy", { timeMin, timeMax, timeZone: TZ, items: [{ id: "primary" }] });
  const busy = (r.calendars?.primary?.busy || []) as { start: string; end: string }[];
  await db.from("enc_cal_busy").delete().eq("owner_id", owner);
  if (busy.length) await db.from("enc_cal_busy").insert(busy.slice(0, 2000).map((x) => ({ owner_id: owner, start_at: x.start, end_at: x.end })));
  await db.from("enc_cal_tokens").update({ synced_at: new Date().toISOString(), error: null }).eq("owner_id", owner).eq("provider", "google");
}

// ---------- server ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const u = new URL(req.url);

  // The provider sends the owner back here.
  if (req.method === "GET") {
    const st = await unsign(u.searchParams.get("state") || "");
    const to = (q: string) => back(`${SITE}${st ? safeBack(st.back) : "/dashboard/bookings/setup/"}${(st?.back || "").includes("?") ? "&" : "?"}${q}`);
    if (!st) return to("connect_error=expired");
    if (u.searchParams.get("error") || !u.searchParams.get("code")) return to(`connect_error=${encodeURIComponent(u.searchParams.get("error") || "cancelled")}`);
    try {
      const t = await tokenCall(st.p, { grant_type: "authorization_code", code: u.searchParams.get("code")!, redirect_uri: SELF });
      if (!t.refresh_token) {
        // Google only sends a refresh token on the first consent; keep the one we have, if any.
        const { data: old } = await db.from("enc_cal_tokens").select("refresh_token").eq("owner_id", st.uid).eq("provider", st.p).maybeSingle();
        if (!old?.refresh_token) throw new Error("no refresh token");
        t.refresh_token = old.refresh_token;
      }
      await db.from("enc_cal_tokens").upsert({ owner_id: st.uid, provider: st.p, account_email: await emailOf(st.p, t), access_token: t.access_token, refresh_token: t.refresh_token,
        expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(), scope: t.scope || null, connected_at: new Date().toISOString(), error: null });
      if (st.p === "google") await syncOne(st.uid).catch((e) => noteError(st.uid, "google", e));
      return to(`connected=${st.p}`);
    } catch (e) { console.error("enc-connect callback", (e as Error).message); return to("connect_error=failed"); }
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);
  // deno-lint-ignore no-explicit-any
  let body: any; try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }

  // From the database (booking flows and the 15-minute sync).
  if (req.headers.get("x-enc-secret")) {
    if (req.headers.get("x-enc-secret") !== await secret("enc_notify_secret")) return json({ error: "unauthorized" }, 401);
    if (body.action === "sync") {
      const { data } = await db.from("enc_cal_tokens").select("owner_id").eq("provider", "google").not("refresh_token", "is", null).limit(500);
      let ok = 0;
      for (const r of data || []) { try { await syncOne(r.owner_id); ok++; } catch (e) { await noteError(r.owner_id, "google", e); } }
      return json({ ok });
    }
    const b = await booking(body.booking_id); if (!b) return json({ error: "not_found" }, 404);
    const event = body.action === "move" ? "moved" : "created";
    try {
      if (body.action === "create") {
        const m = await createMeeting(b);
        await db.from("enc_bookings").update({ location: { ...(b.location || {}), ...m } }).eq("id", b.id);
      } else if (body.action === "move") await moveMeeting(b);
      else if (body.action === "cancel") { await cancelMeeting(b); return json({ ok: true }); }
    } catch (e) {
      console.error("enc-connect meeting", (e as Error).message);
      await noteError(b.owner_id, b.location?.kind === "meet" ? "google" : "zoom", e);
      if (body.action === "cancel") return json({ ok: false });
    }
    // The emails go out either way; with the meeting link when it was made.
    await db.rpc("enc_booking_after", { p_id: b.id, p_event: event });
    return json({ ok: true });
  }

  // From the app, with the owner's session.
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = await db.auth.getUser(token);
  const uid = who?.user?.id; if (!uid) return json({ error: "signin" }, 401);
  if (body.action === "status") return json({ google: !!(await creds("google")).id, zoom: !!(await creds("zoom")).id });
  const provider = body.provider === "zoom" ? "zoom" : body.provider === "google" ? "google" : null;
  if (!provider) return json({ error: "provider" }, 400);
  if (body.action === "start") {
    const url = await startUrl(provider, await sign({ uid, p: provider, back: safeBack(body.back), exp: Date.now() + 15 * 60e3 }));
    return url ? json({ url }) : json({ error: "not_configured" }, 503);
  }
  if (body.action === "disconnect") {
    const { data: t } = await db.from("enc_cal_tokens").select("access_token, refresh_token").eq("owner_id", uid).eq("provider", provider).maybeSingle();
    try {
      if (t?.refresh_token) {
        if (provider === "google") await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t.refresh_token)}`, { method: "POST" });
        else { const c = await creds("zoom"); await fetch(`https://zoom.us/oauth/revoke?token=${encodeURIComponent(t.access_token || t.refresh_token)}`, { method: "POST", headers: { authorization: `Basic ${btoa(`${c.id}:${c.secret}`)}` } }); }
      }
    } catch { /* forget it anyway */ }
    await db.from("enc_cal_tokens").delete().eq("owner_id", uid).eq("provider", provider);
    if (provider === "google") await db.from("enc_cal_busy").delete().eq("owner_id", uid);
    return json({ ok: true });
  }
  return json({ error: "action" }, 400);
});
