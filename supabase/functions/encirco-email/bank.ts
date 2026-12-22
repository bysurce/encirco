// Business bank account emails: the bank partner's new request and updates, the customer's "still needed", and the
// team alert when no partner serves the chosen bank. Split from index.ts to keep each file small.
// deno-lint-ignore-file no-explicit-any
export async function bankMail(e: { type: string; record: any; context?: any }, x: { db: any; send: (m: any) => Promise<unknown>; T: any; SITE: string; QUEEN: string; teamInboxes: () => Promise<string[]> }) {
  const { db, send, T, SITE, QUEEN, teamInboxes } = x;
  const r = e.record;
  switch (e.type) {
    case "bank_lead": {
      // Encirco assigned a bank to this partner (record is the partner): tell them what that means.
      if (e.context?.assigned) {
        const bank = String(e.context.assigned);
        const { data: mem } = await db.from("enc_partner_members").select("user_id").eq("partner_id", r.id);
        const emails = (await Promise.all((mem ?? []).map(async (m: any) => (await db.auth.admin.getUserById(m.user_id)).data?.user?.email))).filter(Boolean);
        const to = [...new Set([r.contact_email, ...emails].filter(Boolean).map((v) => String(v).toLowerCase()))];
        if (!to.length) return;
        const m = T.partnerAlert({ title: `You’re assigned to ${bank} on Encirco`, label: `${bank} · business accounts`,
          line: `When an Encirco customer registering a business picks ${bank} for their business account, the request now comes to you. You’ll get an email for each one, and it appears under Requests in your Partner portal with the customer’s details, NIN, BVN and documents, so you can open the account. Those details are shared only for opening the account.`,
          rows: [["Bank", bank], ["Partner", r.name || ""], ["Where", "Partner portal → Requests"]], url: `${SITE}/partners/requests/`, cta: "Open the Partner portal" });
        return Promise.all(to.map((v) => send({ to: [v], from: QUEEN, reply_to: ["hello@encir.co"], tag: "bank-assigned", idempotencyKey: `bank-assigned-${r.id}-${bank}-${String(e.context.at || "").replace(/\D/g, "").slice(0, 12)}-${v}`, ...m })));
      }
      // A business account request (or an update to one) for a bank partner: their contact and every member.
      const d = r.data || {};
      const c = (e.context || {}) as { update?: string; detail?: string };
      const { data: pt } = await db.from("enc_partners").select("name, contact_email").eq("id", r.partner_id).maybeSingle();
      const { data: mem } = await db.from("enc_partner_members").select("user_id").eq("partner_id", r.partner_id);
      const emails = (await Promise.all((mem ?? []).map(async (x) => (await db.auth.admin.getUserById(x.user_id)).data?.user?.email))).filter(Boolean) as string[];
      const to = [...new Set([pt?.contact_email, ...emails].filter(Boolean).map((x) => String(x).toLowerCase()))];
      if (!to.length) return;
      const company = d.company_name || "A new business";
      const test = d.livemode === false;
      const rows: [string, string][] = [["Business", company], ["Type", d.entity || ""], ["Registration", d.rc_number ? `${d.registration || ""}, ${d.rc_number}` : d.registration || ""], ["Account", d.account_type || "Business current account"],
        ["Customer", d.requested_by || ""], ["Phone", d.contact_phone || ""], ["Email", d.contact_email || ""], ["Signatory BVN", d.signatory_bvn ? "Provided" : "Not yet, the customer adds it later"],
        ["Proof of address", d.proof_of_address ? "Provided" : "Not yet, the customer adds it later"], ["Request", r.ref || ""]];
      const m = c.update
        ? T.partnerAlert({ title: `${c.update}: ${company}`, label: "Account request update", line: `${c.update} for ${company}.${c.detail ? ` ${c.detail}` : ""}`, rows, url: `${SITE}/partners/requests/${encodeURIComponent(r.ref || "")}/`, cta: "Open the request" })
        : T.partnerAlert({ title: `New business account request: ${company}`, label: `${d.bank || pt?.name || "Bank"} · new request`, line: `${d.requested_by || "An Encirco customer"} registering ${company} wants a ${d.bank || ""} business account. Their registration is paid and in progress; we add the certificate and RC number to the request when the Corporate Affairs Commission approves it.`, rows, url: `${SITE}/partners/requests/${encodeURIComponent(r.ref || "")}/`, cta: "Open the request" });
      if (test) m.subject = `[Test] ${m.subject}`;
      const stamp = c.update ? `${c.update}-${String(r.updated_at || "").replace(/\D/g, "").slice(0, 14)}` : "new";
      return Promise.all(to.map((x) => send({ to: [x], reply_to: ["hello@encir.co"], tag: "bank-lead", idempotencyKey: `bank-lead-${r.id}-${stamp}-${x}`, ...m })));
    }
    case "bank_needs": {
      // After payment: ask the customer for what the bank still needs (BVN, proof of address).
      // deno-lint-ignore no-explicit-any
      const c = (e.context || {}) as any;
      const toEmail = c.email; if (!toEmail) return;
      const bank = c.acct_bank || "the bank";
      const need = (c.missing || []).map((k) => (k === "bvn" ? "the BVN of the person who will sign on the account" : "a proof of address (a utility bill, tenancy agreement or bank statement from the last 3 months)"));
      const section = r.filing_slug === "company" || r.filing_slug === "business-name" ? "registrations" : "";
      const viaMarketer = Boolean(c.customer_email && c.marketer);
      const url = viaMarketer ? `${SITE}/partners/new/?open=${encodeURIComponent(`/dashboard/${section}/${r.id}/`)}` : `${SITE}/dashboard/${section}/${r.id}/`;
      const m = T.partnerAlert({ title: `Your ${bank} business account: one more thing`, label: "Business bank account", line: `${viaMarketer ? `For ${c.customer_name || "your customer"}’s` : "For your"} ${bank} business account, ${bank} still needs ${need.join(" and ")}. Add ${need.length > 1 ? "them" : "it"} on the registration page. It doesn’t hold up the registration.`, rows: [["Business", c.business || ""], ["Bank", bank], ["Still needed", (c.missing || []).map((k) => (k === "bvn" ? "BVN" : "Proof of address")).join(", ")]], url, cta: "Add the details" });
      if (r.livemode === false) m.subject = `[Test] ${m.subject}`;
      return send({ to: [toEmail], from: QUEEN, tag: "bank-needs", idempotencyKey: `bank-needs-${r.id}`, ...m });
    }
    case "bank_unrouted": {
      const c = (e.context || {}) as { bank?: string };
      const m = T.partnerAlert({ title: `Business account to send by hand: ${c.bank || "a bank"}`, label: "Business account", line: `A paid registration asked for a ${c.bank || ""} business account, but no bank partner is set up for ${c.bank || "that bank"}. Send it from Partner handoffs, or add the bank to a partner in Partners & API.`, rows: [["Filing", r.title || r.filing_slug || ""], ["Bank", c.bank || ""]], url: `${SITE}/dashboard/ops/case/${r.id}/`, cta: "Open the case" });
      return Promise.all((await teamInboxes()).map((to) => send({ to: [to], tag: "bank-unrouted", idempotencyKey: `bank-unrouted-${r.id}-${to}`, ...m })));
    }
  }
}
