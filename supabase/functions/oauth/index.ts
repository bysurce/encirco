// Sign in with Encirco: the OAuth 2.1 authorization server behind the Encirco MCP server (and the API).
// Served on encir.co through rewrites:
//   GET  /.well-known/oauth-authorization-server   → metadata
//   GET  /.well-known/oauth-protected-resource(/mcp) → resource
//   POST /oauth/register/                          → register   (dynamic client registration, RFC 7591)
//   POST /oauth/token/                             → token      (authorization_code + PKCE S256, refresh_token)
//   POST /oauth/revoke/                            → revoke     (RFC 7009)
// The consent page is a normal encir.co page (/oauth/authorize/): the person signs in, clicks Allow, and the database
// issues a one-time code (enc_oauth_issue_code). Tokens act as that person on their own Encirco account.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ISS = "https://encir.co";
const ACCESS_TTL = 3600;
const REFRESH_TTL = 90 * 86400;

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store", ...extra } });
const oerr = (error: string, error_description: string, status = 400) => json({ error, error_description }, status);
const PUBLIC = { "Cache-Control": "public, max-age=300" };

const te = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256hex = async (s: string) => hex(await crypto.subtle.digest("SHA-256", te.encode(s)));
const b64url = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = (n = 30) => b64url(crypto.getRandomValues(new Uint8Array(n)));

const META = {
  issuer: ISS,
  authorization_endpoint: `${ISS}/oauth/authorize/`,
  token_endpoint: `${ISS}/oauth/token/`,
  registration_endpoint: `${ISS}/oauth/register/`,
  revocation_endpoint: `${ISS}/oauth/revoke/`,
  response_types_supported: ["code"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  code_challenge_methods_supported: ["S256"],
  token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
  revocation_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
  scopes_supported: ["encirco"],
  service_documentation: `${ISS}/docs/mcp/`,
};
const RESOURCE = {
  resource: `${ISS}/mcp`,
  authorization_servers: [ISS],
  scopes_supported: ["encirco"],
  bearer_methods_supported: ["header"],
  resource_name: "Encirco",
  resource_documentation: `${ISS}/docs/mcp/`,
};

async function form(req: Request): Promise<Record<string, string>> {
  const ct = req.headers.get("content-type") || "";
  const raw = await req.text();
  if (ct.includes("application/json")) { try { const o = JSON.parse(raw || "{}"); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])); } catch { return {}; } }
  return Object.fromEntries(new URLSearchParams(raw));
}
// Client authentication: public clients send only client_id; confidential ones add a secret (post or basic).
async function client(req: Request, f: Record<string, string>) {
  let id = f.client_id || "", secret = f.client_secret || "";
  const basic = (req.headers.get("authorization") || "").match(/^Basic\s+(.+)$/i);
  if (basic) { try { const [a, b] = atob(basic[1]).split(":"); id = decodeURIComponent(a || ""); secret = decodeURIComponent(b || ""); } catch { /* ignore */ } }
  if (!id) return { error: oerr("invalid_client", "client_id is required.", 401) };
  const { data: c } = await db.from("enc_oauth_clients").select("client_id, client_secret_hash").eq("client_id", id).maybeSingle();
  if (!c) return { error: oerr("invalid_client", "Unknown client.", 401) };
  if (c.client_secret_hash && (!secret || await sha256hex(secret) !== c.client_secret_hash)) return { error: oerr("invalid_client", "Client authentication failed.", 401) };
  return { id: c.client_id as string };
}
async function issue(clientId: string, userId: string, scope: string | null, family: string = crypto.randomUUID()) {
  const access = "enc_at_" + rand(30), refresh = "enc_rt_" + rand(36), now = Date.now();
  const { error } = await db.from("enc_oauth_tokens").insert([
    { token_hash: await sha256hex(access), kind: "access", client_id: clientId, user_id: userId, scope, family, expires_at: new Date(now + ACCESS_TTL * 1000).toISOString() },
    { token_hash: await sha256hex(refresh), kind: "refresh", client_id: clientId, user_id: userId, scope, family, expires_at: new Date(now + REFRESH_TTL * 1000).toISOString() },
  ]);
  if (error) throw error;
  return json({ access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token: refresh, scope: scope || "encirco" }, 200, { Pragma: "no-cache" });
}
const okRedirect = (u: unknown) => { try { const x = new URL(String(u)); return x.protocol === "https:" || (x.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(x.hostname)); } catch { return false; } };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const route = new URL(req.url).pathname.replace(/\/+$/, "").split("/").pop();
  try {
    if (req.method === "GET" && route === "metadata") return json(META, 200, PUBLIC);
    if (req.method === "GET" && route === "resource") return json(RESOURCE, 200, PUBLIC);
    if (req.method === "GET" && route === "resource-chatgpt") return json({ ...RESOURCE, resource: `${ISS}/chatgpt/mcp`, resource_documentation: `${ISS}/docs/mcp/#chatgpt` }, 200, PUBLIC);

    if (req.method === "POST" && route === "register") {
      let b: Record<string, unknown> = {};
      try { b = await req.json(); } catch { return oerr("invalid_client_metadata", "Send the client metadata as JSON."); }
      const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.map(String) : [];
      if (!uris.length || uris.length > 10 || !uris.every(okRedirect)) return oerr("invalid_redirect_uri", "redirect_uris must be 1–10 https URLs (http is allowed for localhost).");
      const method = String(b.token_endpoint_auth_method || "none");
      if (!["none", "client_secret_post", "client_secret_basic"].includes(method)) return oerr("invalid_client_metadata", "Unsupported token_endpoint_auth_method.");
      const name = String(b.client_name || "App").slice(0, 80);
      const client_id = "encid_" + rand(18);
      const secret = method === "none" ? null : "encsec_" + rand(30);
      const { error } = await db.from("enc_oauth_clients").insert({ client_id, client_secret_hash: secret ? await sha256hex(secret) : null, name, redirect_uris: uris });
      if (error) throw error;
      return json({ client_id, ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}), client_id_issued_at: Math.floor(Date.now() / 1000), client_name: name, redirect_uris: uris,
        grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: method, scope: "encirco" }, 201);
    }

    if (req.method === "POST" && route === "token") {
      const f = await form(req);
      const c = await client(req, f); if (c.error) return c.error;
      if (f.grant_type === "authorization_code") {
        if (!f.code || !f.code_verifier) return oerr("invalid_request", "code and code_verifier are required.");
        const hash = await sha256hex(f.code);
        const { data: rows } = await db.from("enc_oauth_codes").update({ used_at: new Date().toISOString() }).eq("code_hash", hash).is("used_at", null).select("*");
        const code = rows?.[0];
        if (!code || code.client_id !== c.id) return oerr("invalid_grant", "This code is invalid or was already used.");
        if (new Date(code.expires_at).getTime() < Date.now()) return oerr("invalid_grant", "This code has expired. Sign in again.");
        if (f.redirect_uri && f.redirect_uri !== code.redirect_uri) return oerr("invalid_grant", "redirect_uri doesn't match the one used to sign in.");
        if (b64url(await crypto.subtle.digest("SHA-256", te.encode(f.code_verifier))) !== code.code_challenge) return oerr("invalid_grant", "PKCE verification failed.");
        return await issue(c.id!, code.user_id, code.scope);
      }
      if (f.grant_type === "refresh_token") {
        if (!f.refresh_token) return oerr("invalid_request", "refresh_token is required.");
        const { data: t } = await db.from("enc_oauth_tokens").select("*").eq("token_hash", await sha256hex(f.refresh_token)).eq("kind", "refresh").maybeSingle();
        if (!t || t.client_id !== c.id) return oerr("invalid_grant", "Unknown refresh token.");
        if (t.revoked_at) { await db.from("enc_oauth_tokens").update({ revoked_at: new Date().toISOString() }).eq("family", t.family).is("revoked_at", null); return oerr("invalid_grant", "This refresh token was already used. Sign in again."); }
        if (new Date(t.expires_at).getTime() < Date.now()) return oerr("invalid_grant", "This sign-in has expired. Sign in again.");
        const { data: upd } = await db.from("enc_oauth_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", t.id).is("revoked_at", null).select("id");
        if (!upd?.length) return oerr("invalid_grant", "This refresh token was already used. Sign in again.");
        return await issue(c.id!, t.user_id, t.scope, t.family);
      }
      return oerr("unsupported_grant_type", "Use authorization_code or refresh_token.");
    }

    if (req.method === "POST" && route === "revoke") {
      const f = await form(req);
      const c = await client(req, f); if (c.error) return c.error;
      if (f.token) {
        const { data: t } = await db.from("enc_oauth_tokens").select("id, family, kind, client_id").eq("token_hash", await sha256hex(f.token)).maybeSingle();
        if (t && t.client_id === c.id) await db.from("enc_oauth_tokens").update({ revoked_at: new Date().toISOString() }).eq(t.kind === "refresh" ? "family" : "id", t.kind === "refresh" ? t.family : t.id).is("revoked_at", null);
      }
      return new Response(null, { status: 200, headers: CORS });
    }
    return json({ error: "not_found" }, 404);
  } catch (e) {
    console.error(e);
    return oerr("server_error", "Something went wrong on our side. Try again.", 500);
  }
});
