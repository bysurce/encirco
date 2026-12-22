// Invoices a customer of an Encirco user receives: the invoice itself, reminders (sent by the owner or the daily
// schedule) and the receipt. Sent from Encirco in the seller's name; replies go to the seller. Split from index.ts.
// deno-lint-ignore-file no-explicit-any
import { button, esc, footnote, layout, p, summary, SITE, type Mail } from "./templates.ts";

const ng = (n: unknown, d = 2) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const day = (s?: string) => (s ? new Date(s + (s.length === 10 ? "T12:00:00Z" : "")).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }) : "");
const clean = (s: unknown) => String(s || "").replace(/[<>"\r\n]/g, "").trim().slice(0, 70);
// "SWEET CRUMBS BAKERY LIMITED" → "Sweet Crumbs Bakery Ltd", as on the invoice itself.
const co = (n: unknown) => { const v = String(n || ""); return (v && v === v.toUpperCase() ? v.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : v).replace(/ Limited$/i, " Ltd"); };

export function invoiceMailBody(e: { kind: string; doc: any; message?: string; when?: string }): Mail & { seller: string; reply?: string } {
  const d = e.doc || {}, inv = d.invoice || {}, t = inv.totals || {}, c = d.customer || {}, s = d.seller || {}, b = d.business || {};
  const seller = clean(co(b.name) || d.owner?.workspace || d.owner?.name || "Your supplier");
  const who = String(c.attn || c.name || "").trim().split(/[ ,]/)[0];
  const url = `${SITE}/i/?t=${encodeURIComponent(inv.public_token || "")}`;
  const no = String(inv.number || "");
  const pay: [string, string][] = s.account_no ? [["Pay to", `${s.bank || ""} ${s.account_no}`.trim()], ["Account name", s.account_name || seller], ["Reference", no]] : [];
  const note = e.message ? [p(esc(e.message).replace(/\n/g, "<br>"))] : [];
  const hi = p(who ? `Hi ${esc(who)},` : "Hello,");
  const foot = footnote(`${esc(seller)} sent this through Encirco. Reply to this email to reach ${esc(seller)} directly.`);
  let subject: string, label: string, title: string, line: string, rows: [string, string][], cta: string;
  if (e.kind === "receipt") {
    subject = `Receipt for ${no} from ${seller}`; label = "Receipt"; title = `Thank you, ${ng(t.paid)} received`;
    line = `${seller} has received your payment of ${ng(t.paid)} for ${no}.${Number(t.balance) > 0 ? ` ${ng(t.balance)} is still outstanding.` : " This invoice is now fully paid."}`;
    rows = [["Invoice", no], ["Paid", ng(t.paid)], ["Date", day(inv.paid_at)], ["Reference", inv.paid_ref || ""], ["Balance", ng(t.balance)]]; cta = "View receipt";
  } else if (e.kind === "send") {
    const owe = t.balance ?? t.due;
    subject = `Invoice ${no} from ${seller}: ${ng(owe, 0)} due ${day(inv.due_date)}`; label = "Invoice"; title = `${ng(owe)} due ${day(inv.due_date)}`;
    line = `${seller} has sent you invoice ${no}. You can view, print or save it as a PDF from the link below.`;
    rows = [["Invoice", no], ["Issued", day(inv.issue_date)], ["Due", day(inv.due_date)], ["Total", ng(t.total)], ...(Number(t.wht) ? [["Less WHT", `−${ng(t.wht)}`] as [string, string]] : []), ["Balance due", ng(t.balance || t.due)], ...pay]; cta = "View invoice";
  } else {
    const late = e.when === "late" || (e.kind === "reminder" && inv.due_date && new Date(inv.due_date) < new Date(new Date().toISOString().slice(0, 10)));
    const due = e.when === "due";
    subject = late ? `Overdue: ${no} from ${seller}` : due ? `${no} from ${seller} is due today` : `Reminder: ${no} from ${seller} is due ${day(inv.due_date)}`;
    label = late ? "Payment overdue" : "Payment reminder"; title = `${ng(t.balance || t.due)} ${late ? "is overdue" : due ? "is due today" : `due ${day(inv.due_date)}`}`;
    line = late ? `A friendly reminder that ${no} was due on ${day(inv.due_date)} and is still unpaid. If you’ve already paid, please reply with the reference so ${seller} can match it.` : `A friendly reminder that ${no} is ${due ? "due today" : `due on ${day(inv.due_date)}`}. If you’ve already paid, thank you, and you can ignore this email.`;
    rows = [["Invoice", no], ["Due", day(inv.due_date)], ["Balance due", ng(t.balance || t.due)], ...pay]; cta = "View invoice";
  }
  const html = layout({ subject, preheader: line, header: { label, title, subtitle: seller }, blocks: [hi, ...note, p(esc(line)), summary(rows), button(cta, url), foot] });
  return { subject, html, seller, reply: s.email || undefined };
}

export async function invoiceMail(e: any, x: { send: (m: any) => Promise<unknown> }) {
  const to = String(e.to || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return;
  const m = invoiceMailBody(e);
  const inv = e.doc?.invoice || {};
  const stamp = e.kind === "auto_reminder" ? `${e.when}-${new Date().toISOString().slice(0, 10)}` : String(Date.now()).slice(0, -4);
  return x.send({ to: [to], subject: m.subject, html: m.html, fromName: `${m.seller} via Encirco`, reply_to: m.reply ? [m.reply] : undefined, tag: `invoice-${e.kind}`, idempotencyKey: `invoice-${inv.id}-${e.kind}-${stamp}` });
}
