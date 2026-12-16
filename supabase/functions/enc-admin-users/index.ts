// Creates and manages sign-in for partner people and Encirco staff. Admins only.
// The caller's own session is checked with enc_is_admin() before anything runs.
//
// POST { action, ... }
//   add_person   { kind: "partner"|"staff", email, name, method: "invite"|"password",
//                  partner_id?, partner_role?: "owner"|"member", staff_role?, specialty? }
//                  New email: creates the account. "invite" emails a link to set a password;
//                  "password" sets one now and returns it once. Existing account: just gives access.
//   send_access  { user_id, method: "reset"|"password" }
//                  "reset" emails a link to set a new password; "password" sets one now and returns it.
// Removing access and changing roles go through database functions and RLS, not this function.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SITE = "https://encir.co";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "content-type": "application/json" } });
const fail = (error: string, status = 400) => json({ error }, status);

const STAFF_ROLES = ["admin", "agent", "finance", "support"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 16 characters from an alphabet without look-alikes (no 0/O, 1/l/I).
function newPassword() {
  const a = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const r = crypto.getRandomValues(new Uint32Array(16));
  const s = [...r].map((n) => a[n % a.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12)}`;
}

async function audit(actor: { id: string; name: string | null }, action: string) {
  await admin.from("enc_audit").insert({ actor: actor.id, actor_kind: "staff", actor_name: actor.name, action, ref: "Access" });
}

async function sendSetPasswordEmail(email: string) {
  // Same path as "Forgot password", so the branded reset email goes out through the email hook.
  const anon = createClient(URL_, ANON, { auth: { persistSession: false } });
  const { error } = await anon.auth.resetPasswordForEmail(email, { redirectTo: `${SITE}/reset/` });
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return fail("Use POST.", 405);
  try {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await admin.auth.getUser(token);
    if (!who?.user) return fail("Sign in again.", 401);
    const me = createClient(URL_, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
    const { data: isAdmin } = await me.rpc("enc_is_admin");
    if (isAdmin !== true) return fail("Only admins can manage sign-in.", 403);
    const { data: meRow } = await admin.from("enc_staff").select("name").eq("user_id", who.user.id).maybeSingle();
    const actor = { id: who.user.id, name: meRow?.name ?? null };

    const b = await req.json().catch(() => ({}));

    if (b.action === "add_person") {
      const email = String(b.email || "").trim().toLowerCase();
      const name = String(b.name || "").trim().slice(0, 80);
      const kind = b.kind === "staff" ? "staff" : b.kind === "partner" ? "partner" : null;
      const method = b.method === "password" ? "password" : "invite";
      if (!kind) return fail("Say whether this is a partner or a teammate.");
      if (!EMAIL.test(email)) return fail("Enter a valid email.");
      if (!name) return fail("Add their name.");

      let partner: { id: string; name: string } | null = null;
      let role = "";
      if (kind === "partner") {
        const { data } = await admin.from("enc_partners").select("id, name").eq("id", String(b.partner_id || "")).maybeSingle();
        if (!data) return fail("That partner wasn’t found.");
        partner = data;
        role = b.partner_role === "owner" ? "owner" : "member";
      } else {
        role = String(b.staff_role || "");
        if (!STAFF_ROLES.includes(role)) return fail("Pick a role.");
      }

      const { data: found, error: fe } = await admin.rpc("enc_user_id_by_email", { p_email: email });
      if (fe) throw fe;
      let uid = found as string | null;
      let created = false, password: string | null = null, emailed = false;
      const meta = { full_name: name, invited_as: kind, ...(partner ? { partner: partner.name } : {}) };

      if (!uid) {
        if (method === "password") {
          password = newPassword();
          const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: meta });
          if (error) throw error;
          uid = data.user.id;
        } else {
          const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: meta });
          if (error) throw error;
          uid = data.user.id;
          await sendSetPasswordEmail(email);
          emailed = true;
        }
        created = true;
      }

      if (kind === "partner") {
        const { error } = await admin.from("enc_partner_members").upsert(
          { partner_id: partner!.id, user_id: uid, name, role, email },
          { onConflict: "partner_id,user_id" },
        );
        if (error) throw error;
        if (created) await admin.from("enc_partners").update({ status: "active" }).eq("id", partner!.id).eq("status", "invited");
        await audit(actor, `${created ? "Created a login for" : "Gave portal access to"} ${name} at ${partner!.name} (${role})`);
      } else {
        const { error } = await admin.from("enc_staff").upsert(
          { user_id: uid, name, role, specialty: String(b.specialty || "").trim().slice(0, 120) || null },
          { onConflict: "user_id" },
        );
        if (error) throw error;
        await audit(actor, `${created ? "Created a login for" : "Added"} ${name} to the team as ${role}`);
      }
      return json({ ok: true, user_id: uid, created, emailed, password, email });
    }

    if (b.action === "send_access") {
      const uid = String(b.user_id || "");
      const { data: u, error } = await admin.auth.admin.getUserById(uid);
      if (error || !u?.user?.email) return fail("That account wasn’t found.");
      // Only for people who are partners or staff, so this can't be used on customers' accounts.
      const [{ data: pm }, { data: st }] = await Promise.all([
        admin.from("enc_partner_members").select("name").eq("user_id", uid).limit(1),
        admin.from("enc_staff").select("name").eq("user_id", uid).maybeSingle(),
      ]);
      const name = st?.name || pm?.[0]?.name;
      if (!name) return fail("You can only manage sign-in for partners and teammates.");
      if (b.method === "password") {
        const password = newPassword();
        const { error: ue } = await admin.auth.admin.updateUserById(uid, { password });
        if (ue) throw ue;
        await audit(actor, `Set a new password for ${name}`);
        return json({ ok: true, password, email: u.user.email });
      }
      await sendSetPasswordEmail(u.user.email);
      await audit(actor, `Emailed ${name} a link to set a password`);
      return json({ ok: true, emailed: true, email: u.user.email });
    }

    return fail("Unknown action.");
  } catch (e) {
    console.error(e);
    const msg = (e as { message?: string })?.message || "Something went wrong.";
    return fail(/already been registered|already registered/i.test(msg) ? "That email already has an account." : msg, 500);
  }
});
