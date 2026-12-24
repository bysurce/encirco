// Booking emails (Figma "V1 · 11 Bookings"): to the guest, in the business's name, and to the owner.
// deno-lint-ignore-file no-explicit-any
import { button, esc, footnote, layout, p, summary, SITE, type Mail } from "./templates.ts";

const ng = (n: unknown) => `₦${Number(n || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const clean = (s: unknown) => String(s || "").replace(/[<>"\r\n]/g, "").trim().slice(0, 80);
const tz = (d: any) => d?.page?.tz || "Africa/Lagos";
const dayOf = (d: any) => new Date(d.start_at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz(d) });
const time = (s: string, d: any) => new Date(s).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: tz(d) }).replace(" ", "").toLowerCase();
const when = (d: any) => `${time(d.start_at, d)} to ${time(d.end_at, d)}, ${tz(d)}`;
const PLACE: Record<string, string> = { meet: "Google Meet", zoom: "Zoom", whatsapp: "WhatsApp call", phone: "Phone call", in_person: "In person" };
function where(d: any): string {
  const l = d.location || {}, k = String(l.kind || "");
  if (k === "meet" || k === "zoom") return [PLACE[k], l.link].filter(Boolean).join(" · ");
  if (k === "whatsapp") return `WhatsApp call to ${d.phone || "your number"}`;
  if (k === "phone") return l.detail ? `Phone call · ${l.detail}` : `Phone call to ${d.phone || "your number"}`;
  if (k === "in_person") return [PLACE[k], l.detail].filter(Boolean).join(" · ");
  return PLACE[k] || "";
}
const gcal = (d: any) => {
  const f = (s: string) => new Date(s).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: `${d.title} with ${d.page?.title || ""}`, dates: `${f(d.start_at)}/${f(d.end_at)}`, details: `${SITE}/b/booking/?t=${d.token}`, location: d.location?.link || d.location?.detail || "" });
  return `https://calendar.google.com/calendar/render?${q}`;
};

export function bookingMailBody(e: { kind: string; doc: any; note?: string }): Mail & { biz: string; toOwner: boolean } {
  const d = e.doc || {}, biz = clean(d.page?.title) || "Your host", guest = clean(d.name) || "Your guest";
  const link = `${SITE}/b/booking/?t=${encodeURIComponent(d.token || "")}`;
  const manage = `${SITE}/dashboard/bookings/`;
  const paid = d.pay_status === "paid", owes = d.pay_status === "waiting" || d.pay_status === "claimed";
  const pay: [string, string][] = owes && d.pay?.account_no ? [["Pay to", `${d.pay.bank || ""} ${d.pay.account_no}`.trim()], ["Account name", d.pay.account_name || biz], ["Reference", `${d.code}`]] : [];
  const rows: [string, string][] = [["What", `${d.title} with ${biz}`], ["When", `${dayOf(d)}, ${when(d)}`], ["Where", where(d)],
    ...(Number(d.price) > 0 ? [[paid ? "Paid" : owes ? "To pay" : "Price", ng(d.price)] as [string, string]] : []), ...pay];
  const ownerRows: [string, string][] = [["Who", `${guest} · ${clean(d.email)}`], ...(d.phone ? [["Phone", clean(d.phone)] as [string, string]] : []), ["What", d.title], ["When", `${dayOf(d)}, ${when(d)}`], ["Where", where(d)],
    ...(Number(d.price) > 0 ? [["Payment", paid ? `Paid ${ng(d.price)}` : d.pay_status === "claimed" ? `${guest} says they’ve sent ${ng(d.price)}` : `Waiting for ${ng(d.price)}`] as [string, string]] : [])];
  const fn = guest.split(" ")[0];
  const note = d.notes ? [p(`They wrote: “${esc(String(d.notes).slice(0, 600))}”`)] : [];
  const guestFoot = footnote(`${esc(biz)} uses Encirco for bookings. Reply to this email to reach ${esc(biz)} directly.`);
  const mk = (subject: string, label: string, title: string, blocks: string[]): Mail => ({ subject, html: layout({ subject, preheader: title, header: { label, title, subtitle: biz }, blocks }) });
  const g = (m: Mail) => ({ ...m, biz, toOwner: false });
  const o = (m: Mail) => ({ ...m, biz, toOwner: true });
  switch (e.kind) {
    case "confirmed":
      return g(mk(`Booked: ${d.title} on ${dayOf(d)}`, "You are booked in", `${dayOf(d)}`, [p(`Hi ${esc(fn)},`),
        p(owes ? `Your time with ${esc(biz)} is held. Pay ${ng(d.price)} by bank transfer to confirm it, using ${esc(d.code)} as the reference.` : `You’re booked in with ${esc(biz)}. Here are the details.`),
        summary(rows), button("Add to your calendar", gcal(d)), p(`<a href="${link}">Reschedule or cancel</a>`), guestFoot]));
    case "requested":
      return g(mk(`Request sent: ${d.title} on ${dayOf(d)}`, "Request sent", `${biz} will reply soon`, [p(`Hi ${esc(fn)},`),
        p(`${esc(biz)} confirms each booking themselves. We’ll email you as soon as they reply.`), summary(rows), button("View your booking", link), guestFoot]));
    case "accepted":
      return g(mk(`Confirmed: ${d.title} on ${dayOf(d)}`, "Booking confirmed", `${dayOf(d)}`, [p(`${esc(biz)} confirmed your booking.`), summary(rows), button("Add to your calendar", gcal(d)), p(`<a href="${link}">Reschedule or cancel</a>`), guestFoot]));
    case "declined":
    case "owner_cancelled_guest":
      return g(mk(`${e.kind === "declined" ? "Not available" : "Cancelled"}: ${d.title} on ${dayOf(d)}`, e.kind === "declined" ? "Booking declined" : "Booking cancelled", `${biz} can’t make this time`,
        [p(`${esc(biz)} ${e.kind === "declined" ? "can’t take" : "has cancelled"} your booking for ${esc(dayOf(d))}.${e.note ? ` They said: “${esc(String(e.note).slice(0, 300))}”` : ""}`),
          ...(paid ? [p(`You paid ${ng(d.price)}. ${esc(biz)} will refund you directly.`)] : []), button("Book another time", `${SITE}/b/${encodeURIComponent(d.page?.slug || "")}/`), guestFoot]));
    case "cancelled":
      return g(mk(`Cancelled: ${d.title} on ${dayOf(d)}`, "Booking cancelled", "Your booking is cancelled", [p(`You cancelled your booking with ${esc(biz)} for ${esc(dayOf(d))}.`), button("Book another time", `${SITE}/b/${encodeURIComponent(d.page?.slug || "")}/`), guestFoot]));
    case "moved":
      return g(mk(`Moved: ${d.title} is now ${dayOf(d)}`, "Booking moved", `${dayOf(d)}`, [p(`Your booking with ${esc(biz)} has moved to the new time below.`), summary(rows), button("Add to your calendar", gcal(d)), guestFoot]));
    case "paid":
      return g(mk(`Receipt: ${ng(d.price)} for ${d.title}`, "Payment received", `${ng(d.price)} received`, [p(`${esc(biz)} has received your payment of ${ng(d.price)}. Your booking is confirmed.`), summary(rows), button("View your booking", link), guestFoot]));
    case "owner_new":
      return o(mk(`New booking: ${guest}, ${dayOf(d)}`, "New booking", `${d.title} with ${guest}`, [p(`${esc(guest)} booked ${esc(d.title)}.`), ...note, summary(ownerRows), button("Open Bookings", manage)]));
    case "owner_request":
      return o(mk(`Booking request: ${guest}, ${dayOf(d)}`, "Needs a reply", `${guest} asked for ${dayOf(d)}`, [p(`${esc(guest)} asked to book ${esc(d.title)}. Accept or decline it in Bookings.`), ...note, summary(ownerRows), button("Reply to the request", `${manage}?tab=reply`)]));
    case "owner_cancelled":
      return o(mk(`Cancelled: ${guest}, ${dayOf(d)}`, "Booking cancelled", `${guest} cancelled`, [p(`${esc(guest)} cancelled ${esc(d.title)} on ${esc(dayOf(d))}.${e.note ? ` They said: “${esc(String(e.note).slice(0, 300))}”` : ""}`),
        ...(paid ? [p(`They had paid ${ng(d.price)}. Refund them by transfer if your cancellation rules say so.`)] : []), button("Open Bookings", manage)]));
    case "owner_moved":
      return o(mk(`Moved: ${guest} is now ${dayOf(d)}`, "Booking moved", `${guest} picked a new time`, [p(`${esc(guest)} moved ${esc(d.title)} to the time below.`), summary(ownerRows), button("Open Bookings", manage)]));
    case "owner_claimed":
      return o(mk(`${guest} says they’ve paid ${ng(d.price)}`, "Payment sent", `${ng(d.price)} on its way`, [p(`${esc(guest)} tapped “I’ve sent the money” for ${esc(d.title)} on ${esc(dayOf(d))}. Check your bank for a transfer with ${esc(d.code)} in the note, then mark it paid.`),
        button("Mark it paid", manage), footnote("Encirco doesn’t hold or move the money. The booking shows as waiting until you mark it paid.")]));
    default:
      throw new Error(`Unknown booking email ${e.kind}`);
  }
}

export async function bookingMail(e: any, x: { send: (m: any) => Promise<unknown> }) {
  const to = String(e.to || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return;
  const m = bookingMailBody(e);
  const d = e.doc || {};
  const key = `booking-${d.id}-${e.kind}-${String(Date.now()).slice(0, -4)}`;
  const guests = !m.toOwner && ["confirmed", "accepted", "moved"].includes(e.kind) ? (Array.isArray(d.guests) ? d.guests : []).filter((g: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g) && g !== to).slice(0, 10) : [];
  if (m.toOwner) return x.send({ to: [to], subject: m.subject, html: m.html, tag: `booking-${e.kind}`, idempotencyKey: key });
  return x.send({ to: [to], cc: guests.length ? guests : undefined, subject: m.subject, html: m.html, fromName: `${m.biz} via Encirco`, reply_to: d.owner_email ? [d.owner_email] : undefined, tag: `booking-${e.kind}`, idempotencyKey: key });
}
