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
import { authHeader, verifyHook } from "./http.ts";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
// Created on first use, so the templates can be imported for previews without credentials.
// deno-lint-ignore no-explicit-any
let client: any;
const db = new Proxy({}, { get: (_t, k) => {
  client ??= createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  return client[k];
} }) as ReturnType<typeof createClient>;

export const SITE = "https://encir.co";

// Figma tokens
const C = {
  accent: "#0061fe",
  title: "#0b0f19",
  subtitle: "#6b7280",
  hairline: "#e9ebef",
  tagBg: "#e8f1ff",
  tagFg: "#0a3a8c",
  text: "#111111",
  text2: "#6b6b6b",
  text3: "#9b9b9b",
  panel: "#f8f8f8",
  border: "#e6e6e6",
  borderSubtle: "#f0f0f0",
};
const FONT = "Calamantus,Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
// Apple Mail and iOS load the brand font; other clients fall back to Inter or the system font.
const FONT_FACE = [["Regular", 400], ["Medium", 500]]
  .map(([n, w]) => `@font-face{font-family:Calamantus;src:url(${SITE}/fonts/Calamantus-${n}.woff2) format("woff2");font-weight:${w};font-style:normal}`)
  .join("");
const MONO = "'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace";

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

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const naira = (n: number) => "₦" + Number(n).toLocaleString("en-NG");
const first = (name?: string | null) => (name || "").trim().split(/\s+/)[0] || "";
const hiLine = (name?: string | null) => (first(name) ? `Hi ${esc(first(name))},` : "Hi,");

// ---------- building blocks (all inline styles, table layout for email clients) ----------
type Block = string;
const row = (html: string, pad = 16) => `<tr><td style="padding:0 0 ${pad}px">${html}</td></tr>`;

export const p = (html: string) =>
  row(`<div style="font-size:16px;line-height:1.55;color:${C.text}">${html}</div>`);

export const subhead = (text: string) =>
  row(`<div style="font-size:15px;line-height:22px;font-weight:500;letter-spacing:-0.3px;color:${C.text}">${esc(text)}</div>`);

export const checks = (items: string[]) =>
  row(`<table role="presentation" cellpadding="0" cellspacing="0" width="100%">${items
    .map((t, i) => `<tr><td width="26" valign="top" style="padding:${i ? 16 : 0}px 0 0;color:${C.accent};font-size:14px;line-height:20px">&#10003;</td><td style="padding:${i ? 16 : 0}px 0 0;font-size:14px;line-height:20px;letter-spacing:-0.2px;color:${C.text}">${t}</td></tr>`)
    .join("")}</table>`);

export const summary = (rows: [string, string][]) =>
  row(`<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid ${C.border};border-radius:10px;border-collapse:separate"><tr><td style="padding:14px 16px"><table role="presentation" cellpadding="0" cellspacing="0" width="100%">${rows
    .filter(([, v]) => v)
    .map(([k, v], i) => `<tr><td style="padding:${i ? 8 : 0}px 12px 0 0;font-size:14px;line-height:20px;letter-spacing:-0.2px;color:${C.text2}">${esc(k)}</td><td align="right" style="padding:${i ? 8 : 0}px 0 0;font-size:14px;line-height:20px;letter-spacing:-0.2px;color:${C.text}">${esc(v)}</td></tr>`)
    .join("")}</table></td></tr></table>`);

export const codeBox = (token: string) =>
  row(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${C.panel};border:1px solid ${C.border};border-radius:10px;padding:16px 20px;font-family:${MONO};font-size:34px;line-height:1.1;letter-spacing:10.2px;color:${C.text};white-space:nowrap">${esc(token.length === 6 ? token.slice(0, 3) + " " + token.slice(3) : token)}</td></tr></table>`);

export const button = (label: string, url: string) =>
  row(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${C.accent};border-radius:999px"><a href="${esc(url)}" style="display:inline-block;padding:8px 22px;font-family:${FONT};font-size:14px;line-height:20px;font-weight:400;letter-spacing:-0.2px;color:#ffffff;text-decoration:none">${esc(label)}</a></td></tr></table>`);

export const footnote = (html: string) =>
  row(`<div style="font-size:13px;line-height:18px;letter-spacing:-0.1px;color:${C.text3}">${html}</div>`);

// Queen signs the onboarding and filing emails (Figma: 40px photo, name, one line).
export const queenSign = () =>
  row(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="52" valign="middle"><img src="${SITE}/assets/img/queen.jpg" width="40" height="40" alt="Queen" style="display:block;border:0;border-radius:20px"></td><td valign="middle" style="font-size:14px;line-height:20px;letter-spacing:-0.2px"><div style="font-weight:500;color:${C.text}">Queen</div><div style="color:${C.text2}">Your agent at Encirco. Just reply to this email.</div></td></tr></table>`, 0);

export const signoff = (text = "The Encirco team") =>
  row(`<div style="font-size:14px;line-height:20px;letter-spacing:-0.2px;color:${C.text2}">${esc(text)}</div>`, 0);

const pill = (label: string) =>
  `<span style="display:inline-block;background:${C.tagBg};color:${C.tagFg};font-size:13px;line-height:18px;font-weight:500;letter-spacing:-0.1px;padding:3px 8px;border-radius:6px;white-space:nowrap">${esc(label)}</span>`;
const logo = `<img src="${SITE}/assets/email/logo-black.png" width="104" height="23" alt="encirco" style="display:block;border:0;outline:none">`;

type Hero = { label: string; title: string; subtitle?: string; progress?: { steps: string[]; done: number } };

function progressBar(pr: NonNullable<Hero["progress"]>) {
  // Figma: 400px row of 4px bars, radius 2, gap 6; finished steps in accent, the rest in the hairline grey.
  const cells = pr.steps
    .map((s, i) => `<td width="${Math.floor(100 / pr.steps.length)}%" valign="top" style="padding:0 ${i < pr.steps.length - 1 ? 6 : 0}px 0 0"><div title="${esc(s)}" style="height:4px;line-height:4px;font-size:0;background:${i < pr.done ? C.accent : C.hairline};border-radius:2px">&nbsp;</div></td>`)
    .join("");
  return `<tr><td style="padding:12px 0 0"><table role="presentation" cellpadding="0" cellspacing="0" width="400" style="max-width:100%"><tr>${cells}</tr></table></td></tr>`;
}

function header(h: { compact: string } | Hero) {
  if ("compact" in h) {
    return `<tr><td style="background:#ffffff;padding:36px 40px 36px;height:24px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="middle">${logo}</td><td align="right" valign="middle">${pill(h.compact)}</td>
  </tr></table></td></tr>`;
  }
  // Tall header: wordmark at 36px, text block from 92px, 1px hairline inset 40px at the bottom.
  return `<tr><td style="background:#ffffff;padding:36px 40px 0">
  ${logo}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:33px">
    <tr><td>${pill(h.label)}</td></tr>
    <tr><td style="padding:12px 0 0;font-size:30px;line-height:1.12;font-weight:500;letter-spacing:-0.6px;color:${C.title}">${esc(h.title)}</td></tr>
    ${h.subtitle ? `<tr><td style="padding:12px 0 0;font-size:14px;line-height:20px;letter-spacing:-0.2px;color:${C.subtitle};opacity:0.7">${esc(h.subtitle)}</td></tr>` : ""}
    ${h.progress ? progressBar(h.progress) : ""}
  </table>
  <div style="height:33px;line-height:33px;font-size:0">&nbsp;</div>
  <div style="height:1px;line-height:1px;font-size:0;background:${C.hairline}">&nbsp;</div></td></tr>`;
}

export function layout(opts: { preheader: string; subject: string; header: { compact: string } | Hero; blocks: Block[]; marketing?: boolean; unsub?: string }) {
  const link = (href: string, t: string) => `<a href="${href}" style="color:${C.text2};text-decoration:underline">${t}</a>`;
  const links = opts.marketing
    ? `${link(opts.unsub || "mailto:hello@encir.co?subject=Unsubscribe", "Unsubscribe")} <span style="color:${C.text3}">&middot;</span> ${link(`${SITE}/cookies/`, "Update preferences")}`
    : `${link(`${SITE}/`, "encir.co")} <span style="color:${C.text3}">&middot;</span> ${link(`${SITE}/privacy/`, "Privacy")}`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><style>${FONT_FACE}</style><title>${esc(opts.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.panel};font-family:${FONT};color:${C.text};-webkit-font-smoothing:antialiased">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.panel};padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid ${C.border};border-radius:12px;overflow:hidden;border-collapse:separate;font-family:${FONT}">
${header(opts.header)}
<tr><td style="padding:32px 40px 36px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${opts.blocks.join("\n")}
</table></td></tr>
<tr><td style="border-top:1px solid ${C.borderSubtle};padding:24px 40px;font-size:12px;line-height:16px;color:${C.text3}">8 The Green, Suite R<br>Dover, DE 19901, United States<div style="padding-top:8px">${links}</div></td></tr>
</table></td></tr></table></body></html>`;
}

function textOf(html: string) {
  return html
    .replace(/<head>[^]*?<\/head>/, "")
    .replace(/<span style="display:none[^]*?<\/span>/, "")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, (_m, href, t) => (href.startsWith("mailto:") ? t : `${t}: ${href}`))
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<\/(p|tr|div|h\d|li)>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#10003;/g, "- ").replace(/&mdash;/g, "—").replace(/&middot;/g, "·").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// The address part of the configured sender, so the welcome email can use a different name.
const senderAddress = (from: string) => (from.match(/<([^>]+)>/)?.[1] || from).trim();

async function send(msg: { to: string[]; subject: string; html: string; reply_to?: string[]; tag: string; idempotencyKey?: string; fromName?: string; from?: string }) {
  const [key, s] = await Promise.all([secret("enc_delivrie_api_key"), settings()]);
  if (!key) throw new Error("Delivrie API key missing: add the enc_delivrie_api_key secret to Vault");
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

// ---------- templates (pure: data in, subject + html out, so they can be previewed) ----------
type Mail = { subject: string; html: string };
const IGNORE = "If you didn’t ask for this, you can ignore this email.";
const QUEEN = "Queen from Encirco <queen@encir.co>";
const CODE_NOTE = "Expires in an hour. Encirco will never ask you for this code by phone or message.";

// ---------- newsletter issues (written in the admin) ----------
// Body rules: a blank line starts a new paragraph; "## " is a subheading; lines starting "- " are a tick list;
// a line that is only [Label](https://link) is a button; **bold** and [text](https://link) work inside paragraphs.
const unsubUrl = (token?: string) => (token ? `${SITE}/unsubscribe/?t=${encodeURIComponent(token)}` : undefined);
const inline = (t: string) =>
  esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<span style="font-weight:500">$1</span>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, `<a href="$2" style="color:${C.accent};text-decoration:underline">$1</a>`);
export function issueBlocks(body: string): Block[] {
  const out: Block[] = [];
  for (const chunk of body.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const btn = lines.length === 1 && lines[0].match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (btn) { out.push(button(btn[1], btn[2])); continue; }
    if (lines.length === 1 && lines[0].startsWith("## ")) { out.push(subhead(lines[0].slice(3))); continue; }
    if (lines.every((l) => /^[-*] /.test(l))) { out.push(checks(lines.map((l) => inline(l.slice(2))))); continue; }
    out.push(p(lines.map(inline).join("<br>")));
  }
  return out;
}
const issue = (n: { subject: string; preheader?: string; title?: string; body: string }, unsub?: string): Mail => ({
  subject: n.subject,
  html: layout({ subject: n.subject, marketing: true, unsub, preheader: n.preheader || n.title || n.subject,
    header: { label: "Newsletter", title: n.title || n.subject, subtitle: n.preheader || undefined },
    blocks: [...issueBlocks(n.body), queenSign()] }),
});

export const T = {
  signupCode: (o: { name?: string; code: string }): Mail => {
    const subject = "Your Encirco verification code";
    return { subject, html: layout({ subject, preheader: "Enter this code on encir.co to finish creating your account.", header: { compact: "Verify email" }, blocks: [
      p(hiLine(o.name)),
      p("Use this code to confirm your email and finish creating your Encirco account."),
      codeBox(o.code),
      footnote(`${CODE_NOTE} ${IGNORE}`).replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  signinCode: (o: { name?: string; code: string }): Mail => {
    const subject = "Your Encirco sign-in code";
    return { subject, html: layout({ subject, preheader: "Enter this code on encir.co to sign in.", header: { compact: "Sign-in code" }, blocks: [
      p(hiLine(o.name)),
      p("Use this code to sign in to Encirco."),
      codeBox(o.code),
      footnote(`${CODE_NOTE} ${IGNORE}`).replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  reauthCode: (o: { name?: string; code: string }): Mail => {
    const subject = "Your Encirco verification code";
    return { subject, html: layout({ subject, preheader: "Enter this code to confirm it’s you.", header: { compact: "Verification code" }, blocks: [
      p(hiLine(o.name)),
      p("Enter this code to confirm it’s you."),
      codeBox(o.code),
      footnote(`${CODE_NOTE} ${IGNORE}`).replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  passwordReset: (o: { name?: string; email: string; url: string }): Mail => {
    const subject = "Reset your Encirco password";
    return { subject, html: layout({ subject, preheader: "Choose a new password for your Encirco account.", header: { compact: "Password reset" }, blocks: [
      p(hiLine(o.name)),
      p(`We got a request to reset the password for ${esc(o.email)}.`),
      button("Reset password", o.url),
      footnote("This link expires in an hour. If you didn’t ask for a reset, you can ignore this email and your password won’t change.").replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  invite: (o: { name?: string; url: string }): Mail => {
    const subject = "You’re invited to Encirco";
    return { subject, html: layout({ subject, preheader: "Accept your invitation to Encirco.", header: { label: "Team invite", title: "You’re invited to Encirco", subtitle: "Help manage a business’s filings, documents and deadlines." }, blocks: [
      p(hiLine(o.name)),
      p("You’ve been invited to manage a business on Encirco. Accept the invitation to set up your account."),
      button("Accept invitation", o.url),
      footnote(IGNORE),
      signoff(),
    ] }) };
  },
  emailChangeNew: (o: { name?: string; newEmail: string; url: string }): Mail => {
    const subject = "Confirm your new email for Encirco";
    return { subject, html: layout({ subject, preheader: "Confirm the new email on your Encirco account.", header: { compact: "Verify email" }, blocks: [
      p(hiLine(o.name)),
      p(`Confirm that you want to use ${esc(o.newEmail)} for your Encirco account.`),
      button("Confirm new email", o.url),
      footnote(IGNORE).replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  emailChangeOld: (o: { name?: string; email: string; newEmail: string; url: string }): Mail => {
    const subject = "Confirm your email change on Encirco";
    return { subject, html: layout({ subject, preheader: "Someone asked to change the email on your Encirco account.", header: { label: "Security alert", title: "Your sign-in email is changing", subtitle: `From ${o.email} to ${o.newEmail}` }, blocks: [
      p(hiLine(o.name)),
      p(`We got a request to change your Encirco email from ${esc(o.email)} to ${esc(o.newEmail)}. Confirm it below if it was you.`),
      button("Confirm change", o.url),
      footnote("If this wasn’t you, don’t confirm it. Reply to this email and we’ll secure your account."),
      signoff(),
    ] }) };
  },
  welcome: (o: { name?: string; fromPrice?: number }): Mail => {
    const subject = "Welcome to Encirco";
    return { subject, html: layout({ subject, preheader: "Here’s where to start with Encirco.", header: { label: "Welcome", title: "Your business, sorted.", subtitle: "Let’s get your business registered this week." }, blocks: [
      p(hiLine(o.name)),
      p("Thanks for joining. Encirco registers your business, keeps you compliant and stores every document in one place."),
      subhead("Start with one of these"),
      checks([
        `Register a company or business name${o.fromPrice ? ` from ${naira(o.fromPrice)}` : ""}`,
        "Import a business you already own from the Corporate Affairs Commission register",
        "Ask Compass anything about running a business in Nigeria",
      ]),
      button("Open Encirco", `${SITE}/dashboard/`),
      queenSign(),
    ] }) };
  },
  contactAlert: (o: { topic: string; name: string; email: string; phone?: string; company?: string; message?: string }): Mail => {
    const subject = `New contact request: ${o.topic} from ${o.name}`;
    return { subject, html: layout({ subject, preheader: `${o.name} sent a message through encir.co`, header: { label: "Contact request", title: "New contact request", subtitle: `${o.name} · ${o.topic}` }, blocks: [
      summary([["Topic", o.topic], ["Name", o.name], ["Email", o.email], ["Phone", o.phone || ""], ["Company", o.company || ""]]),
      ...(o.message ? [p(esc(o.message).replace(/\n/g, "<br>"))] : []),
      footnote("Reply to this email to answer them directly.").replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  chatAlert: (o: { name: string; email: string; business?: string; last?: string; url: string }): Mail => {
    const subject = `Live chat: ${o.name} wants a person`;
    return { subject, html: layout({ subject, preheader: `${o.name} asked to talk to a person after Compass`, header: { label: "Live chat", title: "A customer is waiting", subtitle: `${o.name}${o.business ? " · " + o.business : ""}` }, blocks: [
      summary([["Customer", o.name], ["Email", o.email], ["Business", o.business || ""]]),
      ...(o.last ? [p(`Their last message: “${esc(o.last)}”`)] : []),
      button("Open the chat", o.url),
      footnote("Reply from the admin Inbox. The customer sees your reply straight away, as Queen.").replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  personInvite: (o: { name?: string; inviter: string; company: string; role: string; kind?: string; url: string }): Mail => {
    const subject = `${o.inviter} invited you to add your details for ${o.company}`;
    const what = o.kind === "business-name" ? "proprietor" : (o.role || "director").toLowerCase();
    return { subject, html: layout({ subject, preheader: `Add your details as ${what} so ${o.company} can be registered`, header: { label: "Registration", title: "Add your details", subtitle: o.company }, blocks: [
      p(`Hi${o.name ? " " + esc(o.name.split(" ")[0]) : ""}, ${esc(o.inviter)} is registering <b>${esc(o.company)}</b> with the Corporate Affairs Commission and added you as ${esc(what)}.`),
      p("Sign in with this email address to fill in your own details, and upload your NIN slip and signature. It takes about 5 minutes. You only see your own information until you submit."),
      button("Add my details", o.url),
      footnote("Not expecting this? You can ignore this email and nothing will be filed for you.").replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  marketerAlert: (r: { full_name: string; email: string; phone: string; bank: string; role?: string; city?: string; volume?: string; note?: string }): Mail => {
    const subject = `New marketer application: ${r.full_name} (${r.bank})`;
    return { subject, html: layout({ subject, preheader: `${r.full_name} from ${r.bank} wants to refer customers`, header: { label: "Marketer application", title: "Someone wants to refer customers", subtitle: `${r.full_name} · ${r.bank}` }, blocks: [
      summary([["Name", r.full_name], ["Email", r.email], ["Phone", r.phone], ["Bank or company", r.bank], ["Role", r.role || ""], ["City", r.city || ""], ["Customers a month", r.volume || ""]]),
      ...(r.note ? [p(esc(r.note).replace(/\n/g, "<br>"))] : []),
      button("Review in the admin", `${SITE}/dashboard/ops/partners/#applications`),
      footnote("Approving them sets their commission, creates their referral link and emails them a sign-in for the Partner portal.").replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  marketerReply: (r: { full_name: string }): Mail => {
    const subject = "We’ve got your application";
    return { subject, html: layout({ subject, preheader: "We’ll review it within two working days.", header: { label: "Encirco referrals", title: `Thanks, ${first(r.full_name) || "there"}`, subtitle: "We’ll review your application within two working days." }, blocks: [
      p(hiLine(r.full_name)),
      p("Thanks for applying to refer customers to Encirco. Once you’re approved you’ll get:"),
      checks(["Your own referral link to share with customers", "A sign-in for the Encirco Partner portal, where you can start registrations for customers and follow their progress", "Commission on every paid business name, company and SCUML filing you bring"]),
      p("We’ll email you as soon as you’re approved. Reply to this email if you have a question."),
      signoff(),
    ] }) };
  },
  marketerWelcome: (o: { full_name: string; code: string }): Mail => {
    const subject = "Your Encirco referral link is ready";
    const link = `${SITE}/r/${o.code}`;
    return { subject, html: layout({ subject, preheader: `Share ${link.replace("https://", "")} with customers who need to register.`, header: { label: "Encirco referrals", title: `Welcome, ${first(o.full_name) || "there"}`, subtitle: "Your referral link is ready to share." }, blocks: [
      p(hiLine(o.full_name)),
      p(`Here’s your referral link: <b>${esc(link.replace("https://", ""))}</b>. Customers who sign up through it are yours, with every business name, company and SCUML filing they start.`),
      checks(["Share it on WhatsApp, in emails or on your flyers", "Or start a registration for a customer from your Partner portal and we email them the next step", "Your portal shows each customer’s progress and the commission you’ve earned"]),
      button("Open your Partner portal", `${SITE}/partners/`),
      p("Add your bank account in the portal so we can pay your commission. Reply to this email if you have a question."),
      signoff(),
    ] }) };
  },
  // A registration a marketer filed for this customer: they never sign in, so every email stands on its own.
  filingCustomer: (o: { status: string; submitted: boolean; customer?: string; marketer: string; bank?: string; service?: string; business?: string; rc?: string; certUrl?: string; scuml?: boolean }): Mail => {
    const by = `${esc(o.marketer)}${o.bank ? ` from ${esc(o.bank)}` : ""}`;
    const what = (o.service || "registration").toLowerCase();
    const LINES: Record<string, [string, string, string]> = o.scuml ? {
      submitted: [`${o.marketer} is getting ${o.business || "your business"} its SCUML certificate`, "SCUML started", `${by} has started the SCUML registration for <b>${esc(o.business || "your business")}</b> through Encirco. You don’t need to do anything. I’ll email you at each step.`],
      in_review: [`${o.business || "Your business"} is with the SCUML office`, "Filed with SCUML", `The SCUML registration for <b>${esc(o.business || "your business")}</b> has been filed and is in review. This usually takes 3 to 5 working days.`],
      query: [`A quick question about ${o.business || "your SCUML registration"}`, "A quick question", `The SCUML office asked a question about <b>${esc(o.business || "your business")}</b>. ${by} and I are sorting it out.`],
      approved: [`${o.business || "Your business"} has its SCUML certificate`, "Certified", `Good news: <b>${esc(o.business || "your business")}</b> now has its SCUML certificate.`],
      rejected: [`${o.business || "Your SCUML registration"} wasn’t accepted`, "Not accepted", `The SCUML office didn’t accept this registration. ${by} will talk you through what happens next.`],
    } : {
      submitted: [`${o.marketer} is registering ${o.business || "your business"}`, "Registration started", `${by} has started registering <b>${esc(o.business || "your business")}</b> with the Corporate Affairs Commission through Encirco. You don’t need to do anything. I’ll email you at each step.`],
      in_review: [`${o.business || "Your business"} is with the Corporate Affairs Commission`, "Filed with CAC", `Your ${esc(what)} for <b>${esc(o.business || "your business")}</b> has been filed with the Corporate Affairs Commission and is in review. This usually takes a few working days.`],
      query: [`A quick question about ${o.business || "your registration"}`, "A quick question", `The Corporate Affairs Commission asked a question about <b>${esc(o.business || "your registration")}</b>. ${by} and I are sorting it out. If we need anything from you, ${esc(o.marketer.split(" ")[0])} will be in touch.`],
      approved: [`${o.business || "Your business"} is registered`, "Registered", `Good news: <b>${esc(o.business || "your business")}</b> is now registered with the Corporate Affairs Commission${o.rc ? `, registration number <b>${esc(o.rc)}</b>` : ""}.`],
      rejected: [`${o.business || "Your registration"} wasn’t accepted`, "Not accepted", `The Corporate Affairs Commission didn’t accept this registration. ${by} will talk you through what happens next.`],
    };
    const [subject, label, line] = LINES[o.status] || LINES.submitted;
    const done = { submitted: 1, in_review: 2, query: 2, approved: 3, rejected: 2 }[o.status as "submitted"] ?? 1;
    return { subject, html: layout({ subject, preheader: o.status === "approved" ? "Your certificate is ready." : `Registered for you by ${o.marketer}.`, header: {
      label, title: subject, subtitle: [o.business, o.service].filter(Boolean).join(" · ") || undefined,
      progress: o.status === "rejected" ? undefined : { steps: o.scuml ? ["Started", "Filed with SCUML", "Certified"] : ["Started", "Filed with CAC", "Registered"], done },
    }, blocks: [
      p(hiLine(o.customer)),
      p(line),
      summary([["Business", o.business || ""], ["Registration", o.service || ""], ["Registered by", o.bank ? `${o.marketer}, ${o.bank}` : o.marketer], ...(o.rc ? [["Registration number", o.rc] as [string, string]] : [])]),
      ...(o.status === "approved" && o.certUrl ? [button("Download your certificate", o.certUrl), footnote("This download link works for 30 days. Save the certificate somewhere safe; your bank will ask for it.")] : []),
      ...(o.status === "approved" && !o.certUrl ? [p(`${by} has your certificate and documents.`)] : []),
      queenSign(),
      footnote(`Didn’t ask for this? Reply to this email or write to hello@encir.co and we’ll stop it.${o.scuml ? "" : " Registrations are filed by The Firm &amp; Exists Partners, CAC-accredited agent no. 4858701."}`).replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  contactReply: (o: { name: string; topic: string }): Mail => {
    const subject = "We’ve got your message";
    return { subject, html: layout({ subject, preheader: "A member of the Encirco team will reply within one working day.", header: { label: "Message received", title: `Thanks, ${first(o.name) || "there"}`, subtitle: "We’ll reply within one working day." }, blocks: [
      p(hiLine(o.name)),
      p(`We’ve received your message about <span style="font-weight:500">${esc(o.topic.toLowerCase())}</span>. A member of the team will reply within one working day, usually within the hour on weekdays.`),
      footnote("You can reply to this email to add anything else."),
      signoff(),
    ] }) };
  },
  newsletter: (o: { unsub?: string } = {}): Mail => {
    const subject = "You’re subscribed to Encirco updates";
    return { subject, html: layout({ subject, marketing: true, unsub: o.unsub, preheader: "Guides and compliance updates for Nigerian businesses.", header: { label: "Welcome", title: "You’re subscribed", subtitle: "Plain-English guides, once a month." }, blocks: [
      p("Thanks for subscribing. Once a month you’ll get plain-English guides on running a compliant business in Nigeria, compliance updates and Encirco product news."),
      button("Read the latest guides", `${SITE}/blog/`),
      footnote("Not what you wanted? Use the unsubscribe link below and you won’t hear from us again."),
      signoff(),
    ] }) };
  },
  meetQueen: (o: { name?: string; service?: string; business?: string }): Mail => {
    const subject = "I’m Queen, I’ll handle your filings";
    return { subject, html: layout({ subject, preheader: "One person at Encirco looks after every filing you send.", header: { label: "Your agent", title: "Meet Queen, your agent", subtitle: "One person for every filing, from start to certificate." }, blocks: [
      p(hiLine(o.name)),
      p(`I’m Queen, and I’ll be handling ${o.service ? `your ${esc(o.service.toLowerCase())}` : "your filings"}${o.business ? ` for ${esc(o.business)}` : ""} at Encirco.`),
      subhead("What happens now"),
      checks([
        "I check your details and documents before anything is filed",
        "I file for you and answer any questions about your filing",
        "I email you at every step, so you always know where things stand",
      ]),
      button("Track your filing", `${SITE}/dashboard/`),
      footnote("You can reply to this email any time. I usually reply in about 10 minutes."),
      queenSign(),
    ] }) };
  },
  // One email per interaction on a filing: payment received, a question from Queen, a question sorted, a message.
  filingEvent: (o: { kind: string; name?: string; service?: string; business?: string; label?: string; message?: string; amount?: number; url: string; forCustomer?: string; test?: boolean }): Mail => {
    const biz = o.business || "your filing";
    const who = o.forCustomer ? ` for ${o.forCustomer}` : "";
    const M: Record<string, [string, string, string, string]> = {
      paid: [`Payment received for ${biz}`, "Payment received", `We’ve received ${o.amount ? `<b>${naira(o.amount)}</b>` : "your payment"} for <b>${esc(biz)}</b>${esc(who)}. Queen is starting on it now and emails you at each step.`, "Track filing"],
      query: [`Queen needs something for ${biz}`, "A quick question", `Before we can carry on with <b>${esc(biz)}</b>${esc(who)}, Queen needs one thing fixed.`, "Answer the question"],
      query_answered: [`Thanks, we’ve got your answer for ${biz}`, "Answer received", `Your answer on <b>${esc(o.label || "the question")}</b> for <b>${esc(biz)}</b> is with Queen. She checks it and carries on, usually within a working day.`, "Track filing"],
      query_resolved: [`Sorted: ${o.label || "the question"} on ${biz}`, "Question sorted", `Queen has checked your answer on <b>${esc(o.label || "the question")}</b> for <b>${esc(biz)}</b>. Nothing else is needed from you for it.`, "Track filing"],
      message: [`New message from Queen about ${biz}`, "New message", `Queen sent you a message about <b>${esc(biz)}</b>${esc(who)}:`, "Reply to Queen"],
    };
    const [subject0, label, line, cta] = M[o.kind] || M.message;
    const subject = `${o.test ? "[Test] " : ""}${subject0}`;
    return { subject, html: layout({ subject, preheader: o.message ? o.message.slice(0, 110) : label, header: { label, title: subject0, subtitle: [o.business, o.service].filter(Boolean).join(" · ") || undefined }, blocks: [
      p(hiLine(o.name)),
      p(line),
      ...(o.kind === "query" ? [summary([["What", o.label || ""], ["Needed", o.message || ""]])] : []),
      ...(o.kind === "message" && o.message ? [p(`<span style="display:block;border-left:3px solid #e5e7eb;padding-left:12px;white-space:pre-wrap">${esc(o.message)}</span>`)] : []),
      button(cta, o.url),
      ...(o.test ? [footnote("This is a test filing. No real money moved and nothing is filed.")] : []),
      queenSign(),
    ] }) };
  },
  // The customer of a marketer: only the moments that matter to them.
  customerEvent: (o: { kind: string; customer?: string; marketer: string; bank?: string; business?: string; label?: string; scuml?: boolean; test?: boolean }): Mail => {
    const by = `${esc(o.marketer)}${o.bank ? ` from ${esc(o.bank)}` : ""}`;
    const biz = o.business || "your business";
    const M: Record<string, [string, string, string]> = {
      paid: [`${biz}: payment received`, "Paid", `${by} has paid for the ${o.scuml ? "SCUML registration" : "registration"} of <b>${esc(biz)}</b>. Queen is starting on it now. You don’t need to do anything.`],
      query: [`A quick question about ${biz}`, "A quick question", `Queen needs one detail checked on <b>${esc(biz)}</b>${o.label ? ` (${esc(o.label)})` : ""}. ${by} is sorting it out and will contact you if they need anything from you.`],
      query_resolved: [`${biz}: question sorted`, "Sorted", `The question on <b>${esc(biz)}</b>${o.label ? ` (${esc(o.label)})` : ""} has been sorted. Your registration is moving again.`],
    };
    const [subject0, label, line] = M[o.kind] || M.query;
    const subject = `${o.test ? "[Test] " : ""}${subject0}`;
    return { subject, html: layout({ subject, preheader: label, header: { label, title: subject0 }, blocks: [
      p(hiLine(o.customer)), p(line),
      summary([["Business", o.business || ""], ["Registered by", o.bank ? `${o.marketer}, ${o.bank}` : o.marketer]]),
      queenSign(),
      footnote("Didn’t ask for this? Reply to this email or write to hello@encir.co and we’ll stop it.").replace("padding:0 0 16px", "padding:0"),
    ] }) };
  },
  queryAnsweredAlert: (o: { business?: string; label?: string; answer?: string; url: string }): Mail => {
    const subject = `Query answered: ${o.label || "a question"} on ${o.business || "a filing"}`;
    return { subject, html: layout({ subject, preheader: o.answer?.slice(0, 110) || "A customer answered a query.", header: { label: "Query answered", title: subject }, blocks: [
      p(`The customer answered the query on <b>${esc(o.label || "")}</b>.`),
      summary([["Business", o.business || ""], ["Answer", o.answer || "Uploaded a document"]]),
      button("Open in the admin", o.url),
    ] }) };
  },
  // For the Encirco team: every new submission and every payment, with a link to the case in the admin console.
  adminFiling: (o: { kind: "submitted" | "paid"; service?: string; business?: string; owner?: string; email?: string; customer?: string; marketer?: string; amount?: number; paid?: boolean; test?: boolean; url: string }): Mail => {
    const what = o.service || "Filing";
    const subject = `${o.test ? "[Test] " : ""}${o.kind === "paid" ? "Paid" : "New submission"}: ${what}${o.business ? ` for ${o.business}` : ""}`;
    return { subject, html: layout({ subject, preheader: o.kind === "paid" ? "Payment is in. Ready to work on." : "A filing was just submitted.", header: { label: o.kind === "paid" ? "Payment received" : "New submission", title: `${what}${o.business ? ` · ${o.business}` : ""}` }, blocks: [
      summary([["Service", what], ["Business", o.business || ""], ["Submitted by", [o.owner, o.email].filter(Boolean).join(", ")], ...(o.marketer ? [["Marketer", o.marketer] as [string, string]] : []), ...(o.customer ? [["For customer", o.customer] as [string, string]] : []), ["Amount", o.amount ? naira(o.amount) : ""], ["Payment", o.paid ? "Paid" : "Waiting for payment"], ...(o.test ? [["Mode", "Test, no real money"] as [string, string]] : [])]),
      button("Open the case", o.url),
    ] }) };
  },
  // For the Encirco team: a new partner or a partner application.
  partnerAlert: (o: { title: string; label: string; line: string; rows: [string, string][]; url: string; cta: string }): Mail => {
    const subject = o.title;
    return { subject, html: layout({ subject, preheader: o.line, header: { label: o.label, title: o.title }, blocks: [p(o.line), summary(o.rows), button(o.cta, o.url)] }) };
  },
  filing: (o: { submitted: boolean; status: string; name?: string; service?: string; business?: string; total?: number; typical?: string; url?: string; cta?: string }): Mail => {
    const st = STATUS[o.status] || { label: o.status, line: "", title: `Filing ${o.status}` };
    const what = o.service || "Your filing";
    const subject = o.submitted ? `We’ve received your ${o.service || "filing"}` : `${what}: ${st.label}`;
    const done = { submitted: 1, in_review: 2, query: 2, approved: 3, rejected: 2 }[o.status as "submitted"] ?? 1;
    return { subject, html: layout({ subject, preheader: st.line, header: {
      label: o.status === "query" ? "A quick question" : o.status === "approved" ? "Certificate ready" : "Filing update",
      title: o.submitted ? `We’ve received your ${(o.service || "filing").toLowerCase()}` : st.title,
      subtitle: [o.business, o.service].filter(Boolean).join(" · ") || undefined,
      progress: o.status === "rejected" ? undefined : { steps: ["Submitted", "In review", "Approved"], done },
    }, blocks: [
      p(hiLine(o.name)),
      p(esc(st.line)),
      summary([["Filing", o.service || ""], ["Business", o.business || ""], ["Status", st.label], ...(o.submitted && o.total ? [["Total", naira(o.total)] as [string, string]] : []), ...(o.submitted && o.typical ? [["Usually takes", o.typical] as [string, string]] : [])]),
      button(o.cta || (o.status === "approved" ? "Open your Vault" : "Track filing"), o.url || `${SITE}/dashboard/`),
      ...(o.submitted && o.total ? [footnote("The total is all in, including VAT. You don’t pay anything else for this filing.")] : [footnote("If there is a question about your filing, Queen sorts it out and tells you, usually without needing anything from you.")]),
      queenSign(),
    ] }) };
  },
};

const STATUS: Record<string, { label: string; title: string; line: string }> = {
  submitted: { label: "Submitted", title: "Filing received", line: "We’ve received your filing. Queen checks your details within one working day." },
  in_review: { label: "In review", title: "Your filing is in review", line: "Your filing is in review. Queen tells you as soon as anything changes." },
  query: { label: "A quick question", title: "A quick question about your filing", line: "There is a quick question about your filing. Queen tells you exactly what’s needed. Reply within 30 days to keep your application moving." },
  approved: { label: "Approved", title: "Your filing is approved", line: "Your filing has been approved. The certificate will appear in your Vault." },
  rejected: { label: "Not accepted", title: "Your filing wasn’t accepted", line: "This filing wasn’t accepted. Queen explains why and what to do next." },
};

const TOPICS: Record<string, string> = {
  call: "Book a call", sales: "Plans and pricing", migrate: "Move filings to Encirco", enterprise: "Enterprise", general: "Something else",
};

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
    const hookSecret = await secret("enc_auth_hook_secret");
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
