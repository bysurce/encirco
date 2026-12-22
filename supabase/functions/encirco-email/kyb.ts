// Business verification (KYB) for businesses brought to Encirco already registered: the team alert when one is sent
// for review, and the owner's emails when it's received, approved, needs something more, or can't be verified.
// deno-lint-ignore-file no-explicit-any
export async function kybMail(e: { kind: string; record: any }, x: { db: any; send: (m: any) => Promise<unknown>; T: any; SITE: string; QUEEN: string; teamInboxes: () => Promise<string[]> }) {
  const { db, send, T, SITE, QUEEN, teamInboxes } = x;
  const r = e.record || {};
  const co = r.kind !== "business_name" && r.kind !== "business-name";
  const no = r.rc_number ? `${co ? "RC" : "BN"} ${r.rc_number}` : "";
  const name = String(r.name || "your business");
  const owner = r.owner_id ? (await db.auth.admin.getUserById(r.owner_id)).data?.user : null;
  const email = owner?.email as string | undefined;
  const page = `${SITE}/dashboard/add-business/${r.id}/`;
  const jobs: Promise<unknown>[] = [];
  const toOwner = (m: any, tag: string) => { if (email) jobs.push(send({ to: [email], from: QUEEN, reply_to: ["hello@encir.co"], tag, idempotencyKey: `${tag}-${r.id}-${Date.now().toString(36).slice(0, -3)}`, ...m })); };

  if (e.kind === "submitted") {
    const m = T.partnerAlert({ title: `Verify ${name}`, label: "Business verification", line: `${email || "A customer"} brought ${name}${no ? ` (${no})` : ""} to Encirco and sent its CAC documents for review.${r.duplicate_rc ? " Heads up: this number is already on another verified account." : ""}`,
      rows: [["Business", name], ["Type", co ? "Limited company" : "Business name"], ["Number", no], ["People", String(r.people ?? "")], ["Owner", email || ""]], url: `${SITE}/dashboard/ops/kyb/${r.id}/`, cta: "Review it" });
    for (const to of await teamInboxes()) jobs.push(send({ to: [to], tag: "kyb-team", idempotencyKey: `kyb-team-${r.id}-${to}-${Date.now().toString(36).slice(0, -3)}`, ...m }));
    toOwner(T.partnerAlert({ title: `We’re verifying ${name}`, label: "Business verification", line: `Thanks, we have ${name}’s documents. Queen is checking them against the CAC records, usually within 1 working day. You can keep using Encirco meanwhile; filings for ${name} open as soon as it’s verified.`,
      rows: [["Business", name], ["Number", no], ["Status", "In review"]], url: page, cta: "See its status" }), "kyb-received");
  } else if (e.kind === "approve") {
    toOwner(T.partnerAlert({ title: `${name} is verified`, label: "Business verified", line: `${name} is now verified on Encirco. Its documents are in your Vault, and you can file annual returns, get SCUML, open a business bank account and more for it.`,
      rows: [["Business", name], ["Number", no], ["Status", "Verified"]], url: page, cta: "Open it" }), "kyb-approved");
  } else if (e.kind === "needs_info") {
    toOwner(T.partnerAlert({ title: `One thing before we verify ${name}`, label: "Business verification", line: `Queen needs a little more before ${name} can be verified: ${r.note || "see the note in the app"}`,
      rows: [["Business", name], ["Number", no], ["Status", "Needs something from you"]], url: page, cta: "Fix it" }), "kyb-needs");
  } else if (e.kind === "reject") {
    toOwner(T.partnerAlert({ title: `We couldn’t verify ${name}`, label: "Business verification", line: `We couldn’t verify ${name} with the documents provided. ${r.note || ""} Reply to this email or message Queen in the app and we’ll help.`,
      rows: [["Business", name], ["Number", no], ["Status", "Not verified"]], url: page, cta: "See details" }), "kyb-rejected");
  }
  return Promise.all(jobs);
}
