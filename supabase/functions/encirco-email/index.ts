// Sends every Encirco email through Delivrie.
//  1. Supabase Auth "Send Email" hook (signed with Standard Webhooks): sign-up code, sign-in code,
//     password reset, email change, invites, reauthentication codes.
//  2. Database triggers (header x-enc-secret): account welcome, contact form, newsletter welcome,
//     filing updates.
//
// Every email is built from the Figma "Email headers" page (file "Encirco New 2027"):
//  - Compact header (96px, white, black wordmark left, blue Kit tag right) for codes and resets.
//  - Tall header (white, black wordmark, blue Kit tag, 30px title, grey subtitle, optional
//    progress bar, hairline under it) for everything else.
//  - White body: 16/1.55 text, 15/22 medium subheads, check lists, a bordered summary box,
//    a 36px pill accent button (14/20 regular), 13/18 grey footnote and a sign-off.
//  - Footer: Delaware address and two underlined links.
import { bankMail } from "./bank.ts";
import { invoiceMail } from "./invoice.ts";
import { bookingMail } from "./booking.ts";
import { kybMail } from "./kyb.ts";
import { authHeader, verifyHook, serviceKey, MAIL_KEY, MAIL_KEY_MISSING, HOOK_KEY } from "./http.ts";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
// Created on first use, so the templates can be imported for previews without credentials.
// deno-lint-ignore no-explicit-any
let client: any;
const db = new Proxy({}, { get: (_t, k) => {
  client ??= createClient(SUPABASE_URL, serviceKey(), { auth: { persistSession: false } });
  return client[k];
} }) as ReturnType<typeof createClient>;

import { SITE, T, QUEEN, TOPICS, textOf, unsubUrl, issue, naira, type Mail } from "./templates.ts";


// ---------- helpers ----------
const cache = new Map<string, string | null>();
async function secret(name: string): Promise<string | null> {
  if (cache.has(name)) return cache.get(name)!;
  const { data, error } = await db.rpc("enc_secret", { secret_name: name });
  if (error) throw new Error(`secret ${name}: ${error.message}`);
  if (data) cache.set(name, data); // don't cache a missing secret, so adding it takes effect at once
  return data ?? null;
}

async function settings(): Promise<Record<string, string>> {
  const { data } = await db.from("enc_site_settings").select("key,value");
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
}


// The address part of the configured sender, so the welcome email can use a different name.
const senderAddress = (from: string) => (from.match(/<([^>]+)>/)?.[1] || from).trim();

async function send(msg: { to: string[]; cc?: string[]; subject: string; html: string; reply_to?: string[]; tag: string; idempotencyKey?: string; fromName?: string; from?: string }) {
  const [key, s] = await Promise.all([secret(MAIL_KEY), settings()]);
  if (!key) throw new Error(MAIL_KEY_MISSING);
  const from = s.email_from || "Encirco <hello@encir.co>";
  const res = await fetch("https://delivrie.io/api/emails", {
    method: "POST",
    headers: {
      ...authHeader(key),
      "Content-Type": "application/json",
      ...(msg.idempotencyKey ? { "Idempotency-Key": msg.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: msg.from || (msg.fromName ? `${msg.fromName} <${senderAddress(from)}>` : from),
      to: msg.to,
      ...(msg.cc?.length ? { cc: msg.cc } : {}),
      subject: msg.subject,
      html: msg.html,
      text: textOf(msg.html),
      reply_to: msg.reply_to ?? (s.email_reply_to ? [s.email_reply_to] : undefined),
      tags: [{ name: "category", value: msg.tag }],
    }),
  });
  if (!res.ok) throw new Error(`Delivrie ${res.status}: ${await res.text()}`);
  return res.json();
}


// ---------- 1. account emails ----------
type HookPayload = {
  user: { id: string; email: string; new_email?: string; user_metadata?: Record<string, unknown> };
  email_data: {
    token: string; token_hash: string; redirect_to: string; email_action_type: string; site_url: string;
    token_new?: string; token_hash_new?: string;
  };
};

function verifyUrl(tokenHash: string, type: string, redirectTo: string) {
  const u = new URL(`${SUPABASE_URL}/auth/v1/verify`);
  u.searchParams.set("token", tokenHash);
  u.searchParams.set("type", type);
  u.searchParams.set("redirect_to", redirectTo || `${SITE}/dashboard/`);
  return u.toString();
}

async function authEmail(p: HookPayload) {
  const { user, email_data: d } = p;
  const name = user.user_metadata?.full_name as string | undefined;
  const key = `auth-${d.email_action_type}-${d.token_hash || d.token}`;
  const go = (m: Mail, tag: string, to = user.email, k = key) => send({ to: [to], tag, idempotencyKey: k, subject: m.subject, html: m.html });

  switch (d.email_action_type) {
    // Code only, no link: a sign-in link pointing at a different domain looks like phishing to spam filters.
    case "signup":
      return go(T.signupCode({ name, code: d.token }), "auth-signup");
    case "magiclink":
      return go(T.signinCode({ name, code: d.token }), "auth-magiclink");
    case "recovery":
      return go(T.passwordReset({ name, email: user.email, url: verifyUrl(d.token_hash, "recovery", d.redirect_to || `${SITE}/reset/`) }), "auth-recovery");
    case "invite":
      return go(T.invite({ name, url: verifyUrl(d.token_hash, "invite", d.redirect_to) }), "auth-invite");
    case "email_change": {
      // Secure email change sends one link to each address.
      const jobs = [];
      if (user.new_email && (d.token_hash_new || d.token_hash)) {
        jobs.push(go(T.emailChangeNew({ name, newEmail: user.new_email, url: verifyUrl(d.token_hash_new || d.token_hash, "email_change", d.redirect_to) }), "auth-email-change", user.new_email, key + "-new"));
      }
      if (d.token_hash_new && d.token_hash) {
        jobs.push(go(T.emailChangeOld({ name, email: user.email, newEmail: user.new_email || "", url: verifyUrl(d.token_hash, "email_change", d.redirect_to) }), "auth-email-change", user.email, key + "-old"));
      }
      return Promise.all(jobs);
    }
    case "reauthentication":
      return go(T.reauthCode({ name, code: d.token }), "auth-reauth");
    default:
      throw new Error(`Unsupported email action: ${d.email_action_type}`);
  }
}

// The Encirco team's inboxes: every admin, plus the team address in settings.
async function teamInboxes(): Promise<string[]> {
  const s = await settings();
  const out = new Set<string>();
  if (s.team_notify_email) out.add(s.team_notify_email.toLowerCase());
  const { data } = await db.from("enc_staff").select("user_id").eq("role", "admin");
  for (const r of data ?? []) { const { data: u } = await db.auth.admin.getUserById(r.user_id); if (u?.user?.email) out.add(u.user.email.toLowerCase()); }
  return [...out];
}
// deno-lint-ignore no-explicit-any
async function alertTeam(kind: "submitted" | "paid", r: any, c: any) {
  const to = await teamInboxes(); if (!to.length) return;
  const m = T.adminFiling({ kind, service: c.service || r.filing_slug, business: c.business, owner: c.full_name, email: c.email, customer: c.customer_name, marketer: c.marketer, amount: r.amount_ngn || c.total_ngn, paid: r.payment_status === "paid", test: r.livemode === false, url: `${SITE}/dashboard/ops/case/${r.id}/` });
  return Promise.all(to.map((x) => send({ to: [x], tag: `team-${kind}`, idempotencyKey: `team-${kind}-${r.id}-${x}`, ...m })));
}
// ---------- 2. database events ----------
// deno-lint-ignore no-explicit-any
async function dbEvent(e: { type: string; record: any; context?: any; kind?: string; extra?: any }) {
  const r = e.record;
  switch (e.type) {
    case "account_welcome": {
      const { data } = await db.from("enc_filing_prices").select("total_ngn").eq("published", true).order("total_ngn").limit(1);
      const m = T.welcome({ name: r.full_name, fromPrice: data?.[0]?.total_ngn });
      return send({ to: [r.email], tag: "account-welcome", idempotencyKey: `welcome-${r.id}`, from: QUEEN, subject: m.subject, html: m.html });
    }
    case "chat_waiting": {
      const s = await settings();
      const team = s.team_notify_email || s.contact_email;
      if (!team) return;
      const c = (e.context || {}) as Record<string, string>;
      const m = T.chatAlert({ name: c.full_name || c.email || "A customer", email: c.email || "", business: c.business || "", last: c.last || "", url: `${SITE}/dashboard/ops/inbox/chat/${r.id}/` });
      return send({ to: [team], tag: "chat-alert", idempotencyKey: `chat-alert-${r.id}-${String(r.handed_off_at || "")}`, ...m });
    }
    case "person_invite": {
      const c = (e.context || {}) as Record<string, string>;
      if (!c.to) return;
      const m = T.personInvite({ name: c.name, inviter: c.inviter || "Your co-founder", company: c.company || "a new company", role: c.role, kind: c.kind, url: `${SITE}/login/?next=${encodeURIComponent(new URL(c.url).pathname)}&email=${encodeURIComponent(c.to)}` });
      return send({ to: [c.to], tag: "person-invite", idempotencyKey: `person-invite-${r.id}`, ...m });
    }
    case "contact_request": {
      const s = await settings();
      const team = s.team_notify_email || s.contact_email;
      const topic = TOPICS[r.topic] || r.topic;
      const jobs = [];
      if (team) {
        const m = T.contactAlert({ topic, name: r.name, email: r.email, phone: r.phone, company: r.company, message: r.message });
        jobs.push(send({ to: [team], reply_to: [r.email], tag: "contact-alert", idempotencyKey: `contact-alert-${r.id}`, ...m }));
      }
      const m = T.contactReply({ name: r.name, topic });
      jobs.push(send({ to: [r.email], tag: "contact-autoreply", idempotencyKey: `contact-reply-${r.id}`, ...m }));
      return Promise.all(jobs);
    }
    case "marketer_application": {
      const jobs: Promise<unknown>[] = [];
      const joined = r.status === "approved";
      let code = "";
      if (joined && r.partner_id) { const { data: pt } = await db.from("enc_partners").select("slug").eq("id", r.partner_id).maybeSingle(); code = pt?.slug || ""; }
      if (!joined) {
        const m = T.marketerAlert(r);
        for (const to of await teamInboxes()) jobs.push(send({ to: [to], reply_to: [r.email], tag: "marketer-alert", idempotencyKey: `marketer-alert-${r.id}-${to}`, ...m }));
      }
      jobs.push(send({ to: [r.email], from: QUEEN, tag: joined ? "marketer-welcome" : "marketer-reply", idempotencyKey: `marketer-reply-${r.id}`, ...(joined && code ? T.marketerWelcome({ full_name: r.full_name, code }) : T.marketerReply(r)) }));
      return Promise.all(jobs);
    }
    case "newsletter_welcome":
      return send({ to: [r.email], from: QUEEN, tag: "newsletter-welcome", idempotencyKey: `newsletter-${r.id}`, ...T.newsletter({ unsub: unsubUrl(r.unsub_token) }) });
    case "filing_submitted":
    case "filing_status": {
      const c = e.context || {};
      if (!c.email) return;
      // Field queries send their own, more specific email (filing_event "query").
      if (r.status === "query") {
        const { count } = await db.from("enc_filing_queries").select("id", { count: "exact", head: true }).eq("filing_id", r.id).eq("status", "open");
        if ((count ?? 0) > 0) return;
      }
      const test = r.livemode === false;
      const stamp = String(r.updated_at || "").replace(/\D/g, "").slice(0, 14);
      // A draft becoming "submitted" is the submission email, not a status change.
      const submitted = e.type === "filing_submitted" || r.status === "submitted";
      const viaMarketer = Boolean(c.customer_email && c.marketer);
      const m = T.filing({ submitted, status: r.status, name: c.full_name, service: c.service || r.filing_slug, business: c.business, total: r.amount_ngn || c.total_ngn, typical: c.typical_time,
        ...(viaMarketer ? { url: `${SITE}/partners/filings/`, cta: "Open in the Partner portal" } : {}) });
      if (test) m.subject = `[Test] ${m.subject}`;
      const jobs: Promise<unknown>[] = [];
      if (submitted) jobs.push(alertTeam("submitted", r, c).catch((err) => console.error("team alert failed", err)));
      jobs.push(send({ to: [c.email], from: QUEEN, tag: submitted ? "filing-submitted" : "filing-status", idempotencyKey: `filing-${r.id}-${r.status}-${stamp}`, ...m }));
      if (viaMarketer && c.customer_email.toLowerCase() !== String(c.email).toLowerCase()) {
        // The customer only ever hears from us by email: started, each status, and the certificate.
        let certUrl: string | undefined;
        if (r.status === "approved") {
          const { data: cert } = await db.from("enc_documents").select("path").eq("filing_id", r.id).in("kind", ["cert", "certificate"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (cert?.path) certUrl = (await db.storage.from("enc-vault").createSignedUrl(cert.path, 30 * 864e2)).data?.signedUrl || undefined;
        }
        const cm = T.filingCustomer({ status: r.status, submitted, customer: c.customer_name, marketer: c.marketer, bank: c.bank || undefined, service: c.service, business: c.business, rc: r.rc_number || undefined, certUrl, scuml: r.filing_slug === "scuml" });
        if (test) cm.subject = `[Test] ${cm.subject}`;
        jobs.push(send({ to: [c.customer_email], reply_to: ["hello@encir.co"], from: QUEEN, tag: "customer-filing", idempotencyKey: `customer-filing-${r.id}-${r.status}-${stamp}`, ...cm }));
      }
      if (submitted && !viaMarketer) {
        // Introduce Queen once, with the customer's first filing.
        const { count } = await db.from("enc_filings").select("id", { count: "exact", head: true }).eq("owner_id", r.owner_id).neq("status", "draft");
        if ((count ?? 0) <= 1) {
          const q = T.meetQueen({ name: c.full_name, service: c.service, business: c.business });
          jobs.push(send({ to: [c.email], from: QUEEN, tag: "meet-queen", idempotencyKey: `meet-queen-${r.owner_id}`, ...q }));
        }
      }
      return Promise.all(jobs);
    }
    case "filing_event": {
      // e.kind: paid | query | query_answered | query_resolved | message; e.extra has the details.
      // deno-lint-ignore no-explicit-any
      const c = e.context || {}, x: any = (e as any).extra || {}, kind = String((e as any).kind || "");
      if (!c.email) return;
      const test = r.livemode === false;
      const viaMarketer = Boolean(c.customer_email && c.marketer);
      const section = r.filing_slug === "scuml" ? "scuml" : ["company", "business-name"].includes(r.filing_slug) ? "registrations" : "";
      const path = section ? `/dashboard/${section}/${r.id}/` : "/dashboard/";
      const url = viaMarketer ? `${SITE}/partners/new/?open=${encodeURIComponent(path)}` : `${SITE}${path}`;
      const key = `ev-${kind}-${x.id || r.id}-${String(x.at || "").replace(/\D/g, "").slice(0, 14)}`;
      const jobs: Promise<unknown>[] = [];
      if (kind === "paid") jobs.push(alertTeam("paid", r, c).catch((err) => console.error("team alert failed", err)));
      const m = T.filingEvent({ kind, name: c.full_name, service: c.service, business: c.business, label: x.label, message: x.message, amount: r.amount_ngn, url, forCustomer: viaMarketer ? c.customer_name : undefined, test });
      jobs.push(send({ to: [c.email], from: QUEEN, tag: `filing-${kind.replace(/_/g, "-")}`, idempotencyKey: key, ...m }));
      if (viaMarketer && ["paid", "query", "query_resolved"].includes(kind) && c.customer_email.toLowerCase() !== String(c.email).toLowerCase()) {
        const cm = T.customerEvent({ kind, customer: c.customer_name, marketer: c.marketer, bank: c.bank || undefined, business: c.business, label: x.label, scuml: r.filing_slug === "scuml", test });
        jobs.push(send({ to: [c.customer_email], reply_to: ["hello@encir.co"], from: QUEEN, tag: `customer-${kind.replace(/_/g, "-")}`, idempotencyKey: `c${key}`, ...cm }));
      }
      if (kind === "query_answered") {
        const s = await settings();
        const team = s.team_notify_email || s.contact_email;
        if (team) jobs.push(send({ to: [team], tag: "query-answered-alert", idempotencyKey: `t${key}`, ...T.queryAnsweredAlert({ business: c.business, label: x.label, answer: x.message, url: `${SITE}/dashboard/ops/case/${r.id}/` }) }));
      }
      return Promise.all(jobs);
    }
    case "partner_joined": {
      const KIND: Record<string, string> = { reseller: "Reseller / marketer", bank: "Bank", developer: "Developer" };
      const rows: [string, string][] = [["Name", r.name || ""], ["Type", KIND[r.kind] || r.kind || ""], ["Contact", r.contact_email || ""], ["Status", r.status || ""]];
      if (r.kind === "reseller") {
        const { data: a } = await db.from("enc_marketer_applications").select("full_name, email, phone, bank, role, city, volume").eq("partner_id", r.id).maybeSingle();
        if (a) rows.push(["Person", a.full_name || ""], ["Email", a.email || ""], ["Phone", a.phone || ""], ["Bank or company", a.bank || ""], ["Role", a.role || ""], ["City", a.city || ""], ["Expected filings", a.volume || ""]);
        const { data: pt } = await db.from("enc_partners").select("slug").eq("id", r.id).maybeSingle();
        if (pt?.slug) rows.push(["Referral link", `encir.co/r/${pt.slug}`]);
      }
      const m = T.partnerAlert({ title: `New partner: ${r.name || "a partner"}`, label: "New partner", line: `${r.name || "A new partner"} just joined Encirco as a ${(KIND[r.kind] || r.kind || "partner").toLowerCase()}.`, rows, url: `${SITE}/dashboard/ops/partners/${r.id}/`, cta: "Open in the admin" });
      return Promise.all((await teamInboxes()).map((to) => send({ to: [to], tag: "partner-joined", idempotencyKey: `partner-joined-${r.id}-${to}`, ...m })));
    }
    case "partner_application": {
      const m = T.partnerAlert({ title: `Partner application: ${r.company || "a company"}`, label: "Partner application", line: `${r.company || "Someone"} applied to become a ${r.kind || ""} partner. Approve or decline it in Partners & API.`, rows: [["Company", r.company || ""], ["Type", r.kind || ""], ["Work email", r.work_email || ""], ["Clients", String(r.clients ?? "")]], url: `${SITE}/dashboard/ops/partners/`, cta: "Review the application" });
      return Promise.all((await teamInboxes()).map((to) => send({ to: [to], reply_to: r.work_email ? [r.work_email] : undefined, tag: "partner-application", idempotencyKey: `partner-app-${r.id}-${to}`, ...m })));
    }
    case "payout_requested":
    case "payout_decided": {
      const { data: pt } = await db.from("enc_partners").select("name").eq("id", r.partner_id).maybeSingle();
      const acct = `${r.account_name || ""}, ${r.bank || ""} ••••${String(r.account_number || "").slice(-4)}`;
      if (e.type === "payout_requested") {
        const m = T.partnerAlert({ title: `Payout request: ${naira(r.amount_ngn)} for ${pt?.name || "a partner"}`, label: "Payout request", line: `${pt?.name || "A partner"} asked for ${naira(r.amount_ngn)} commission. Pay it by transfer, then approve it in Partners & API.`, rows: [["Partner", pt?.name || ""], ["Amount", naira(r.amount_ngn)], ["Pay to", acct]], url: `${SITE}/dashboard/ops/partners/${r.partner_id}/`, cta: "Review the payout" });
        return Promise.all((await teamInboxes()).map((to) => send({ to: [to], tag: "payout-request", idempotencyKey: `payout-req-${r.id}-${to}`, ...m })));
      }
      const paid = r.status === "paid";
      const m = T.partnerAlert({ title: paid ? `Your ${naira(r.amount_ngn)} payout is on its way` : "Your payout request wasn’t approved", label: paid ? "Payout sent" : "Payout declined", line: paid ? `We’ve paid ${naira(r.amount_ngn)} commission to ${acct}. It usually lands within a few hours.` : `We didn’t approve the ${naira(r.amount_ngn)} payout${r.note ? `: ${r.note}` : "."} Your commission is still available to request again.`, rows: [["Amount", naira(r.amount_ngn)], ["Account", acct], ...(r.note ? [["Note", r.note] as [string, string]] : [])], url: `${SITE}/partners/commissions/`, cta: "Open Commissions" });
      const { data: mem } = await db.from("enc_partner_members").select("user_id").eq("partner_id", r.partner_id);
      const to = (await Promise.all((mem ?? []).map(async (x) => (await db.auth.admin.getUserById(x.user_id)).data?.user?.email))).filter(Boolean) as string[];
      return Promise.all(to.map((x) => send({ to: [x], from: QUEEN, tag: "payout-decided", idempotencyKey: `payout-dec-${r.id}-${x}`, ...m })));
    }
    case "new_signup": {
      const m = T.partnerAlert({ title: `New sign-up: ${r.email || "someone"}`, label: "New sign-up", line: `${r.name || r.email || "Someone"} just created an Encirco account.`, rows: [["Email", r.email || ""], ["Name", r.name || ""], ["Signed up with", r.provider === "email" ? "Email" : String(r.provider || "")]], url: `${SITE}/dashboard/ops/signups/`, cta: "See all sign-ups" });
      return Promise.all((await teamInboxes()).map((to) => send({ to: [to], tag: "new-signup", idempotencyKey: `signup-${r.id}-${to}`, ...m })));
    }
    case "newsletter_send": {
      const { data: n, error } = await db.from("enc_newsletters").select("*").eq("id", r.id).single();
      if (error || !n) throw new Error("newsletter not found");
      const c = (e.context || {}) as { test?: boolean; to?: string };
      if (c.test) {
        if (!c.to) throw new Error("no test address");
        const m = issue(n);
        await send({ to: [c.to], from: QUEEN, tag: "newsletter-test", subject: `[Test] ${m.subject}`, html: m.html });
        await db.from("enc_newsletters").update({ test_sent_at: new Date().toISOString(), test_sent_to: c.to }).eq("id", n.id);
        return;
      }
      if (n.status !== "sending") return;
      // Send in the background so the database call returns at once; each subscriber gets their own unsubscribe link.
      const job = (async () => {
        const subs: { id: number; email: string; unsub_token: string }[] = [];
        for (let from = 0; ; from += 1000) {
          const { data } = await db.from("enc_newsletter_subscribers").select("id,email,unsub_token").is("unsubscribed_at", null).order("id").range(from, from + 999);
          subs.push(...(data ?? []));
          if (!data || data.length < 1000) break;
        }
        let ok = 0, bad = 0;
        for (const s of subs) {
          try {
            const m = issue(n, unsubUrl(s.unsub_token));
            await send({ to: [s.email], from: QUEEN, tag: "newsletter", idempotencyKey: `nl-${n.id}-${s.id}`, ...m });
            ok++;
          } catch (err) { bad++; console.error("newsletter send failed", s.id, (err as Error).message); }
          await new Promise((res) => setTimeout(res, 120));
        }
        await db.from("enc_newsletters").update({ status: ok ? "sent" : "failed", recipients: ok, failed: bad, sent_at: new Date().toISOString() }).eq("id", n.id);
      })();
      // deno-lint-ignore no-explicit-any
      (globalThis as any).EdgeRuntime?.waitUntil ? (globalThis as any).EdgeRuntime.waitUntil(job) : await job;
      return;
    }
    case "bank_lead":
    case "bank_needs":
    case "bank_unrouted":
      return bankMail(e, { db, send, T, SITE, QUEEN, teamInboxes });
    case "invoice":
      return invoiceMail(e, { send });
    case "booking":
      return bookingMail(e, { send });
    case "kyb":
      return kybMail(e as { kind: string; record: unknown }, { db, send, T, SITE, QUEEN, teamInboxes });
    default:
      throw new Error(`Unknown event ${e.type}`);
  }
}

// ---------- server ----------
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const raw = await req.text();
  const headers = Object.fromEntries(req.headers);

  // Database trigger
  if (headers["x-enc-secret"]) {
    const expected = await secret("enc_notify_secret");
    if (!expected || headers["x-enc-secret"] !== expected) return json({ error: "unauthorized" }, 401);
    try {
      await dbEvent(JSON.parse(raw));
      return json({ ok: true });
    } catch (err) {
      console.error("db event failed", err);
      return json({ error: (err as Error).message }, 500);
    }
  }

  // Auth hook
  if (headers["webhook-signature"]) {
    const hookSecret = await secret(HOOK_KEY);
    if (!hookSecret) return json({ error: { http_code: 500, message: "Email hook secret not configured" } }, 500);
    let payload: HookPayload;
    try {
      payload = verifyHook(hookSecret, raw, headers) as HookPayload;
    } catch {
      return json({ error: { http_code: 401, message: "Invalid signature" } }, 401);
    }
    try {
      await authEmail(payload);
      return json({});
    } catch (err) {
      console.error("auth email failed", err);
      return json({ error: { http_code: 500, message: "We couldn’t send the email. Try again in a minute." } }, 500);
    }
  }

  return json({ error: "unauthorized" }, 401);
});
