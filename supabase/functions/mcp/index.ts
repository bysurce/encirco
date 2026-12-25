// Encirco MCP server — lets AI agents (Claude, Cursor, any MCP client) register Nigerian companies and business names.
// Transport: MCP Streamable HTTP (JSON-RPC 2.0 over POST, JSON responses). URL: https://encir.co/mcp/
// Auth: "Sign in with Encirco" (OAuth 2.1, enc_at_ tokens: acts as that customer on their own account, they pay on encir.co),
// or a partner's API key (Authorization: Bearer enc_live_/enc_test_…, or ?api_key= for clients that can't set headers).
// Requests without either get 401 with a WWW-Authenticate pointer to the OAuth metadata, so clients can start sign-in.
// Every tool calls the Encirco API (/v1), so validation, test mode, billing, webhooks and logs are identical.
// Nothing is filed without approval: submit_incorporation needs confirm:true, and its first call only returns a summary.

const API = "https://fgppaqohseolxvskmymf.supabase.co/functions/v1/api/v1";
const SB = Deno.env.get("SUPABASE_URL")!, SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESOURCE_META = "https://encir.co/.well-known/oauth-protected-resource/mcp";
const RESOURCE_META_GPT = "https://encir.co/.well-known/oauth-protected-resource/chatgpt/mcp";
const PARTNER_ONLY = ["get_wallet", "advance_test_incorporation"];
const sha256 = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");
// Is this OAuth access token live? (A dead one must get HTTP 401 so the client refreshes or signs in again.)
async function tokenUser(tok: string): Promise<string | null> {
  const r = await fetch(`${SB}/rest/v1/enc_oauth_tokens?select=kind,expires_at,revoked_at,user_id&token_hash=eq.${await sha256(tok)}`, { headers: { apikey: SRK, Authorization: `Bearer ${SRK}` } });
  const [t] = r.ok ? await r.json() : [];
  return t && t.kind === "access" && !t.revoked_at && new Date(t.expires_at).getTime() > Date.now() ? t.user_id || null : null;
}
const tokenOk = async (tok: string) => !!(await tokenUser(tok));
const PROTOCOL = "2025-06-18";
const SUPPORTED = ["2025-06-18", "2025-03-26", "2024-11-05"];
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, mcp-session-id, mcp-protocol-version, accept",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "mcp-session-id, www-authenticate",
};
// deno-lint-ignore no-explicit-any
type Any = any;

const person = {
  type: "object",
  properties: {
    roles: { type: "array", items: { type: "string", enum: ["director", "shareholder", "proprietor"] }, description: "director and/or shareholder for a company; proprietor for a business name" },
    ownership_percent: { type: "number", description: "Shareholders only. All shareholders must add up to 100." },
    first_name: { type: "string" }, last_name: { type: "string" }, other_names: { type: "string" },
    date_of_birth: { type: "string", description: "YYYY-MM-DD. Must be 18 or older." },
    gender: { type: "string", enum: ["female", "male"] },
    nationality: { type: "string", description: "Defaults to Nigerian" },
    state_of_origin: { type: "string" }, occupation: { type: "string" },
    email: { type: "string" }, phone: { type: "string" },
    nin: { type: "string", description: "11-digit National Identification Number" },
    address: { type: "object", properties: { house_number: { type: "string" }, street: { type: "string" }, city: { type: "string" }, state: { type: "string" }, country: { type: "string" } } },
    invite: { type: "boolean", description: "Email this person a link to add their own details, NIN slip and signature (needs email)." },
  },
};
const business = {
  type: "object",
  properties: {
    nature_of_business: { type: "string", description: "What the business does, e.g. Food processing" },
    description: { type: "string", description: "A sentence or two (at least 20 characters)" },
    registered_address: { type: "object", properties: { street: { type: "string" }, city: { type: "string" }, state: { type: "string", description: "One of the 36 states or Abuja (FCT)" } } },
    email: { type: "string" }, phone: { type: "string" },
  },
};
const idArg = { incorporation_id: { type: "string", description: "The incorporation id" } };
const RO = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
// Tools that can email someone an invite (create_incorporation/add_person/update_person with invite:true) reach outside Encirco.
const RW_INVITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: true };
const RW = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const EDIT = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };

const TOOLS = [
  { name: "check_names", title: "Check business names", annotations: RO,
    description: "Check up to 5 proposed names against Encirco records, well-known business names and CAC naming rules before registering. Results: likely_available, needs_consent (regulated words like Bank), unlikely (only generic words) or unavailable. This does not search the CAC register, so never tell the user a name is free or available: say it passes the naming rules, and that the register is searched after payment (if CAC refuses it, they pick another for free or get a refund). Company names must end with Limited.",
    inputSchema: { type: "object", required: ["names"], properties: { type: { type: "string", enum: ["company", "business_name"], default: "company" }, names: { type: "array", items: { type: "string" }, maxItems: 5 } } } },
  { name: "get_wallet", title: "Check the wallet balance", annotations: RO,
    description: "The partner's prepaid Encirco wallet: balance in naira and recent top-ups and charges. Live submissions are paid from it; test keys never charge it.",
    inputSchema: { type: "object", properties: {} } },
  { name: "get_prices", title: "Get prices", annotations: RO,
    description: "All-in prices in naira (government fees, Encirco fee and VAT) and typical times for each service.",
    inputSchema: { type: "object", properties: {} } },
  { name: "create_incorporation", title: "Start a registration", annotations: RW_INVITE,
    description: "Start a company or business-name registration as a draft. Nothing is filed or charged until submit_incorporation is approved. Include as much as you know; you can add people and details later.",
    inputSchema: { type: "object", required: ["type", "names"], properties: {
      type: { type: "string", enum: ["company", "business_name"] },
      names: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 2, description: "One or two proposed names, first choice first. Companies must end with Limited." },
      business, share_capital: { type: "integer", description: "Companies only, in naira. Default 1000000. Each extra ₦1M adds ₦20,000." },
      people: { type: "array", items: person },
      witness: { type: "object", properties: { provided_by: { type: "string", enum: ["encirco", "you"] }, name: { type: "string" }, phone: { type: "string" }, address: { type: "string" }, occupation: { type: "string" }, email: { type: "string" } }, description: "Default: an Encirco witness, included in the price." },
      secretary: { type: "object", description: "Optional. {type:'director', person_id} or {type:'individual', name, phone, address, email}" },
      external_ref: { type: "string" }, metadata: { type: "object" } } } },
  { name: "update_incorporation", title: "Update a draft registration", annotations: EDIT,
    description: "Change a draft's names, business details, share capital, witness, secretary, external_ref or metadata.",
    inputSchema: { type: "object", required: ["incorporation_id"], properties: { ...idArg, names: { type: "array", items: { type: "string" } }, business, share_capital: { type: "integer" }, witness: { type: "object" }, secretary: { type: ["object", "null"] }, external_ref: { type: "string" }, metadata: { type: "object" } } } },
  { name: "get_incorporation", title: "Get a registration", annotations: RO,
    description: "Everything about one registration: status (draft, submitted, filed, action_required, registered, rejected), people, payment, RC number and open queries.",
    inputSchema: { type: "object", required: ["incorporation_id"], properties: idArg } },
  { name: "list_incorporations", title: "List registrations", annotations: RO,
    description: "Your registrations (or, with a partner key, the ones that key’s partner created), newest first.",
    inputSchema: { type: "object", properties: { status: { type: "string", enum: ["draft", "submitted", "filed", "action_required", "registered", "rejected"] }, external_ref: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 100 }, cursor: { type: "string" } } } },
  { name: "add_person", title: "Add a director, shareholder or proprietor", annotations: RW_INVITE,
    description: "Add someone to a draft registration. Set invite:true with their email to let them fill in their own details.",
    inputSchema: { type: "object", required: ["incorporation_id"], properties: { ...idArg, ...person.properties } } },
  { name: "update_person", title: "Update a person", annotations: { ...EDIT, openWorldHint: true },
    description: "Change a person's details, roles or ownership on a draft. For someone who was invited, only roles and ownership_percent can change.",
    inputSchema: { type: "object", required: ["incorporation_id", "person_id"], properties: { ...idArg, person_id: { type: "string" }, ...person.properties } } },
  { name: "remove_person", title: "Remove a person", annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    description: "Remove someone from a draft registration.",
    inputSchema: { type: "object", required: ["incorporation_id", "person_id"], properties: { ...idArg, person_id: { type: "string" } } } },
  { name: "invite_person", title: "Invite a person to add their details", annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    description: "Email a person a secure link to add their own details, NIN slip and signature. In test mode no email is sent; the link is returned instead.",
    inputSchema: { type: "object", required: ["incorporation_id", "person_id"], properties: { ...idArg, person_id: { type: "string" }, email: { type: "string" } } } },
  { name: "upload_document", title: "Upload a document", annotations: RW,
    description: "Upload a NIN slip, signature or passport photo for a person (or another document). Send the file as base64. PDF, PNG, JPEG or WebP, up to 10 MB.",
    inputSchema: { type: "object", required: ["incorporation_id", "type", "content_type", "data"], properties: { ...idArg, type: { type: "string", enum: ["nin_slip", "signature", "passport_photo", "other"] }, person_id: { type: "string" }, filename: { type: "string" }, content_type: { type: "string", enum: ["application/pdf", "image/png", "image/jpeg", "image/webp"] }, data: { type: "string", description: "Base64 file contents" } } } },
  { name: "list_documents", title: "List documents", annotations: RO,
    description: "Documents on a registration, including the certificate once registered. Pass document_id to get a 5-minute download link.",
    inputSchema: { type: "object", required: ["incorporation_id"], properties: { ...idArg, document_id: { type: "string" } } } },
  { name: "check_readiness", title: "Check what's missing", annotations: RO,
    description: "List anything that would stop the registration from being submitted (missing details, shares not adding up to 100%, and so on).",
    inputSchema: { type: "object", required: ["incorporation_id"], properties: idArg } },
  { name: "submit_incorporation", title: "Submit for filing (needs approval)", annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    description: "Send a registration to Encirco to file with the Corporate Affairs Commission. Two steps: without confirm it only returns a summary and the all-in price for the user to approve; with confirm:true (after the user approves) it submits. Signed-in customers then pay on encir.co by card, bank transfer or USSD; partner live keys are paid from the prepaid wallet. Registrations are filed with the Corporate Affairs Commission (CAC), Nigeria, by The Firm & Exists Partners, CAC-accredited agent no. 4858701, serving Nigeria.",
    inputSchema: { type: "object", required: ["incorporation_id"], properties: { ...idArg, confirm: { type: "boolean", description: "true only after the user explicitly approved filing and the price" } } } },
  { name: "list_queries", title: "List queries", annotations: RO,
    description: "Things the registry or Encirco needs fixed on a registration (a field, a person's detail or a document).",
    inputSchema: { type: "object", required: ["incorporation_id"], properties: { ...idArg, status: { type: "string", enum: ["open", "answered", "resolved"] } } } },
  { name: "answer_query", title: "Answer a query", annotations: EDIT,
    description: "Answer a query with corrected text, or with the id of a document you uploaded. Typed answers update the registration straight away.",
    inputSchema: { type: "object", required: ["incorporation_id", "query_id"], properties: { ...idArg, query_id: { type: "string" }, text: { type: "string" }, document_id: { type: "string" } } } },
  { name: "get_timeline", title: "Get the timeline", annotations: RO,
    description: "The history of a registration, newest first.",
    inputSchema: { type: "object", required: ["incorporation_id"], properties: idArg } },
  { name: "advance_test_incorporation", title: "Move a test registration (test keys only)", annotations: RW,
    description: "Test mode only: move a registration to submitted, paid, filed, action_required, registered or rejected to try the flow.",
    inputSchema: { type: "object", required: ["incorporation_id", "status"], properties: { ...idArg, status: { type: "string", enum: ["submitted", "paid", "filed", "action_required", "registered", "rejected"] }, rc_number: { type: "string" } } } },
];

// Business email (customers signed in with Encirco only): set up a domain with mailboxes, connect its DNS, add
// mailboxes and groups. These go to the enc-mail function, which checks the sign-in token itself.
const MAIL_URL = "https://fgppaqohseolxvskmymf.supabase.co/functions/v1/enc-mail";
const domainArg = { domain: { type: "string", description: "The email domain, e.g. chideraventures.ng. Optional when the account has one." } };
const ooo = { type: "object", properties: { on: { type: "boolean" }, from: { type: "string", description: "YYYY-MM-DD" }, to: { type: "string", description: "YYYY-MM-DD" }, message: { type: "string", description: "Up to 500 characters" } } };
const EMAIL_TOOLS = [
  { name: "email_overview", title: "Show business email", annotations: RO,
    description: "The account's business email: each domain, whether it's connected, how many DNS records are found, where its DNS is hosted, any move from another provider, every mailbox, group and shared inbox, and how many mailboxes the plan includes. Start here.",
    inputSchema: { type: "object", properties: {} } },
  { name: "email_order", title: "Set up business email", annotations: RW,
    description: "Start business email for a domain the user owns (domain_mode own) or a new one Encirco registers (domain_mode new), with its first mailboxes. Creates an order and returns the price and a review link: the user confirms and pays on encir.co. Mailboxes start working once the domain is connected. For a domain they own, it also says where the DNS is hosted (Cloudflare connects in one click) and whether the domain already gets mail elsewhere.",
    inputSchema: { type: "object", required: ["domain"], properties: { domain: { type: "string", description: "e.g. chideraventures.ng" }, domain_mode: { type: "string", enum: ["own", "new"], description: "own (default): a domain they already have. new: Encirco registers it." }, mailboxes: { type: "array", description: "The first is the user's own, as admin.", items: { type: "object", required: ["local"], properties: { local: { type: "string", description: "The part before the @" }, name: { type: "string", description: "Who uses it, or Shared inbox" } } } }, billing: { type: "string", enum: ["yearly", "monthly"] } } } },
  { name: "email_dns", title: "Get the DNS records", annotations: RW,
    description: "The DNS records to add for a domain, with which are found. When the DNS is on Cloudflare, also returns a one-click link: the user opens it, signs in to Cloudflare and the records are added for them.",
    inputSchema: { type: "object", properties: { ...domainArg } } },
  { name: "email_check", title: "Check the DNS records now", annotations: { ...RO, openWorldHint: true },
    description: "Check the domain's DNS records now. Mail switches on by itself when they're all found; Encirco also checks every 10 minutes.",
    inputSchema: { type: "object", properties: { ...domainArg } } },
  { name: "email_add_mailbox", title: "Add a mailbox", annotations: RW_INVITE,
    description: "Add a mailbox for a person. With recovery_email, they're emailed a link to open it in Encirco. Each plan includes some mailboxes (Growth 2, Scale 20); beyond that ask the user to add one from Billing. For an address several people answer, use email_add_group instead (free).",
    inputSchema: { type: "object", required: ["local"], properties: { ...domainArg, local: { type: "string", description: "The part before the @" }, name: { type: "string" }, title: { type: "string", description: "Job title, used in the company signature" }, role: { type: "string", enum: ["member", "admin"] }, recovery_email: { type: "string", description: "An address they can read today" }, send_invite: { type: "boolean", description: "Default true" } } } },
  { name: "email_update_mailbox", title: "Change a mailbox or group", annotations: EDIT,
    description: "Change a mailbox or group by its address: name, job title, role, recovery email, other addresses that land in it, forwarding, out of office reply, suspend or turn back on; for groups also members, shared inbox and who can email it.",
    inputSchema: { type: "object", required: ["address"], properties: { address: { type: "string", description: "e.g. emeka@chideraventures.ng" }, name: { type: "string" }, title: { type: "string" }, role: { type: "string", enum: ["member", "admin"] }, recovery_email: { type: "string" }, status: { type: "string", enum: ["active", "suspended"] }, other_addresses: { type: "array", items: { type: "string" }, description: "The full list of extra addresses, the part before the @ (e.g. info, ceo)" }, forward_to: { type: "string", description: "Empty to stop forwarding" }, keep_copy: { type: "boolean" }, out_of_office: ooo, members: { type: "array", items: { type: "string" }, description: "Groups: member addresses" }, shared: { type: "boolean" }, who_can_email: { type: "string", enum: ["anyone", "company"] } } } },
  { name: "email_add_group", title: "Add a group or shared inbox", annotations: RW,
    description: "One address that reaches several people, like sales@ or support@. Free. shared (default true) makes it a shared inbox: one conversation everyone sees, with assignment and notes.",
    inputSchema: { type: "object", required: ["local", "members"], properties: { ...domainArg, local: { type: "string" }, name: { type: "string" }, members: { type: "array", items: { type: "string" }, description: "Member mailbox addresses" }, shared: { type: "boolean" }, who_can_email: { type: "string", enum: ["anyone", "company"] } } } },
  { name: "email_send_invites", title: "Email login links", annotations: RW_INVITE,
    description: "Email each person a link to open their mailbox in Encirco (to their recovery email).",
    inputSchema: { type: "object", required: ["addresses"], properties: { addresses: { type: "array", items: { type: "string" } } } } },
  { name: "email_move", title: "Move mail from another provider", annotations: RW,
    description: "When the domain already gets mail at Google Workspace, Zoho, Microsoft 365 or a web host: start watching the switch (after the mailboxes exist and the MX record is changed), check it, or cancel and keep the old provider.",
    inputSchema: { type: "object", properties: { ...domainArg, step: { type: "string", enum: ["start", "check", "cancel"] } } } },
];
TOOLS.push(...EMAIL_TOOLS);

// Bookings (customers signed in with Encirco only): the business's booking page at <slug>.encir.co, its booking
// links (event types) and its bookings. Written with the service key, always scoped to the signed-in owner, with the
// same limits as the app (3 booking links on Free, enforced by the database too).
const KINDS = ["meet", "zoom", "whatsapp", "phone", "in_person"];
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const hoursArg = { type: "object", description: "Weekly hours, Lagos time. Each day is a list of \"HH:MM-HH:MM\" ranges, or empty for closed, e.g. {\"mon\":[\"09:00-17:00\"],\"sat\":[\"10:00-14:00\"],\"sun\":[]}. Days left out stay as they are.", properties: Object.fromEntries(DAYS.map((d) => [d, { type: "array", items: { type: "string" } }])) };
const eventArg = { type: "object", required: ["title"], properties: {
  title: { type: "string", description: "e.g. Brand consultation" }, description: { type: "string" },
  duration_min: { type: "number", description: "5 to 720. Default 30" }, price: { type: "number", description: "In naira. 0 for free" },
  location: { type: "string", enum: KINDS, description: "meet (Google Meet), zoom, whatsapp, phone or in_person" },
  address: { type: "string", description: "For in_person" }, link: { type: "string", description: "A fixed https meeting link, if they don't connect Google or Zoom" },
  visible: { type: "boolean", description: "Shown on the page. Default true" } } };
const BOOKING_TOOLS = [
  { name: "booking_overview", title: "Show the booking page", annotations: RO,
    description: "The business's booking page: its address (like southcircle.encir.co), hours and rules, every booking link with its length, price and where it happens, and the next bookings. Start here.",
    inputSchema: { type: "object", properties: {} } },
  { name: "booking_setup", title: "Set up the booking page", annotations: RW,
    description: "Create the booking page if there isn't one, and set its name, description, address (slug), weekly hours, notice, buffer, how far ahead people can book, daily limit, public holidays, whether bookings need approval, cancellation window, phone and address. Can also add booking links in the same call. On Free the page can have 3 booking links.",
    inputSchema: { type: "object", properties: { title: { type: "string" }, about: { type: "string", description: "Up to 300 characters" }, slug: { type: "string", description: "The page address before .encir.co" }, hours: hoursArg,
      min_notice_min: { type: "number", description: "Minutes of notice needed" }, buffer_min: { type: "number", description: "Minutes kept free between bookings" }, horizon_days: { type: "number", description: "How many days ahead people can book" },
      daily_limit: { type: "number", description: "Most bookings a day, 0 for no limit" }, block_holidays: { type: "boolean", description: "No bookings on Nigerian public holidays" }, confirm_manual: { type: "boolean", description: "Each booking waits for approval" },
      cancel_hours: { type: "number", description: "Hours before the start when guests can still cancel or move" }, phone: { type: "string" }, address: { type: "string" },
      events: { type: "array", items: eventArg, description: "Booking links to add" } } } },
  { name: "booking_add_event", title: "Add a booking link", annotations: RW,
    description: "Add one booking link (an event type people can book), with its length, price and where it happens.",
    inputSchema: eventArg },
  { name: "booking_update_event", title: "Change a booking link", annotations: EDIT,
    description: "Change a booking link by its slug (from booking_overview): title, description, length, price, where it happens, or hide or show it.",
    inputSchema: { type: "object", required: ["slug"], properties: { slug: { type: "string" }, ...eventArg.properties } } },
  { name: "booking_list", title: "List bookings", annotations: RO,
    description: "Bookings, soonest first: upcoming by default, or past. Filter by status (pending, confirmed, cancelled, declined).",
    inputSchema: { type: "object", properties: { when: { type: "string", enum: ["upcoming", "past"] }, status: { type: "string" }, limit: { type: "number", description: "Up to 50" } } } },
];
TOOLS.push(...BOOKING_TOOLS);
const CUSTOMER_ONLY = [...EMAIL_TOOLS, ...BOOKING_TOOLS].map((t) => t.name);

async function rest(method: string, path: string, body?: unknown, prefer = "return=representation") {
  const r = await fetch(`${SB}/rest/v1/${path}`, { method, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, "Content-Type": "application/json", Prefer: prefer }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: Any = null; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
  if (!r.ok) throw new Error(String(j?.message || j?.hint || t || r.status).replace(/^.*?ERROR:\s*/, "").slice(0, 300));
  return j;
}
const slugify = (x: unknown) => String(x || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\b(limited|ltd|enterprises?|nigeria|nig)\b/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const pageAddr = (slug: string) => `${slug}.encir.co`;
const naira = (n: number) => (Number(n) ? `₦${Number(n).toLocaleString("en-NG")}` : "Free");
const HM = /^([01]\d|2[0-3]):[0-5]\d$|^23:59$/;
async function slugFree(slug: string) { return slug.length >= 3 && !!(await rest("POST", "rpc/enc_booking_slug_free", { p_slug: slug })); }
async function myPage(uid: string, create: boolean) {
  const [p] = await rest("GET", `enc_booking_pages?owner_id=eq.${uid}&select=*`);
  if (p || !create) return p || null;
  const [biz] = await rest("GET", `enc_businesses?owner_id=eq.${uid}&select=id,name&order=created_at&limit=1`);
  const [prof] = await rest("GET", `enc_profiles?id=eq.${uid}&select=full_name`);
  const name = String(biz?.name || "").replace(/\b(LIMITED|LTD)\b\.?/gi, "").trim().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\B\w+/g, (w) => w.toLowerCase());
  const base = slugify(name) || slugify(prof?.full_name) || "book";
  let slug: string | null = null;
  for (const c of [base, `${base}-ng`, `${base}-${Math.floor(100 + Math.random() * 900)}`]) if (await slugFree(c)) { slug = c; break; }
  const [row] = await rest("POST", "enc_booking_pages", { owner_id: uid, business_id: biz?.id || null, slug, title: name || prof?.full_name || null });
  return row;
}
function eventRow(e: Any, page: Any) {
  const num = (v: unknown, lo: number, hi: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : undefined; };
  const kind = KINDS.includes(e.location) ? e.location : "meet";
  const loc: Any = { kind };
  if (kind === "in_person") { const d = String(e.address || page?.address || "").slice(0, 200); if (d) loc.detail = d; }
  if ((kind === "meet" || kind === "zoom") && /^https:\/\/\S+$/.test(e.link || "")) loc.link = e.link;
  const row: Any = { locations: [loc] };
  if ("title" in e) row.title = String(e.title || "Booking").slice(0, 80);
  if ("description" in e) row.description = e.description ? String(e.description).slice(0, 500) : null;
  if ("duration_min" in e) { const d = num(e.duration_min, 5, 720); if (d === undefined) throw new Error("A booking is 5 to 720 minutes long."); row.duration_min = d; }
  if ("price" in e) { const pr = Number(e.price); if (!Number.isFinite(pr) || pr < 0 || pr > 1e8) throw new Error("Give the price in naira, 0 for free."); row.price = Math.round(pr); }
  if ("visible" in e) row.visible = e.visible !== false;
  if (!("location" in e) && !("address" in e) && !("link" in e)) delete row.locations;
  return row;
}
const evOut = (e: Any, page: Any) => ({ slug: e.slug, title: e.title, duration_min: e.duration_min, price_ngn: Number(e.price) || 0, where: (e.locations || []).map((l: Any) => l.kind).join(", "), visible: e.visible, url: page?.slug ? `https://${pageAddr(page.slug)}/${e.slug}` : null });
async function addEvents(uid: string, page: Any, evs: Any[]) {
  const have = await rest("GET", `enc_event_types?owner_id=eq.${uid}&select=slug`);
  const taken = new Set((have || []).map((x: Any) => x.slug));
  const free = await rest("POST", "rpc/enc_on_free", { p_uid: uid });
  const room = free ? Math.max(0, 3 - (have || []).length) : 50;
  const rows = evs.slice(0, Math.min(8, room)).map((e, i) => {
    let slug = slugify(e.slug || e.title) || `booking-${i + 1}`; const base = slug; let n = 2; while (taken.has(slug)) slug = `${base}-${n++}`; taken.add(slug);
    return { owner_id: uid, slug, duration_min: 30, price: 0, visible: true, position: (have || []).length + i, ...eventRow({ location: "meet", ...e }, page) };
  });
  const made = rows.length ? await rest("POST", "enc_event_types", rows) : [];
  return { made, skipped: evs.length - rows.length, free: !!free };
}
async function bookingTool(uid: string, name: string, a: Any): Promise<{ text: string; data?: unknown }> {
  if (name === "booking_overview") {
    const page = await myPage(uid, false);
    if (!page) return { text: "No booking page yet. Use booking_setup to create one.", data: { page: null } };
    const evs = await rest("GET", `enc_event_types?owner_id=eq.${uid}&select=*&order=position`);
    const next = await rest("GET", `enc_bookings?owner_id=eq.${uid}&start_at=gte.${new Date().toISOString()}&status=in.(pending,confirmed)&select=code,title,start_at,name,status,pay_status,price&order=start_at&limit=10`);
    const free = await rest("POST", "rpc/enc_on_free", { p_uid: uid });
    const hours = Object.fromEntries((page.hours || []).map((h: Any) => [DAYS[h.d - 1], h.on ? (h.r || []).map((r: string[]) => `${r[0]}-${r[1]}`) : []]));
    const url = page.slug ? `https://${pageAddr(page.slug)}` : null;
    return { text: `${page.title || "Your booking page"}${url ? ` at ${url}` : " (no address yet)"}: ${evs.length} booking ${evs.length === 1 ? "link" : "links"}${free ? " of 3 on Free" : ""}, ${next.length} coming up.\n${evs.map((e: Any) => `- ${e.title}: ${e.duration_min} min, ${naira(e.price)}${e.visible ? "" : " (hidden)"}`).join("\n")}`,
      data: { page: { title: page.title, about: page.about, url, slug: page.slug, hours, min_notice_min: page.min_notice_min, buffer_min: page.buffer_min, horizon_days: page.horizon_days, daily_limit: page.daily_limit, block_holidays: page.block_holidays, confirm_manual: page.confirm_manual, cancel_hours: page.cancel_hours, phone: page.phone, address: page.address }, events: evs.map((e: Any) => evOut(e, page)), upcoming: next, free_plan_link_limit: free ? 3 : null, manage: "https://encir.co/dashboard/bookings/" } };
  }
  if (name === "booking_setup") {
    let page = await myPage(uid, true);
    const patch: Any = {};
    const num = (v: unknown, lo: number, hi: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : undefined; };
    if (a.hours && typeof a.hours === "object") {
      const cur = (page.hours?.length ? page.hours : [1, 2, 3, 4, 5, 6, 7].map((d) => ({ d, on: d <= 5, r: [["09:00", "17:00"]] }))).map((h: Any) => ({ ...h }));
      for (const [k, v] of Object.entries(a.hours)) {
        const d = DAYS.indexOf(k.slice(0, 3).toLowerCase()) + 1; if (!d) continue;
        const r = (Array.isArray(v) ? v : []).map((x) => String(x).split("-").map((y) => y.trim())).filter((p) => p.length === 2 && HM.test(p[0]) && HM.test(p[1]) && p[1] > p[0]).slice(0, 4);
        const i = cur.findIndex((h: Any) => h.d === d); const row = { d, on: r.length > 0, r };
        if (i >= 0) cur[i] = row; else cur.push(row);
      }
      if (!cur.some((h: Any) => h.on)) throw new Error("Open at least one day, e.g. \"mon\": [\"09:00-17:00\"].");
      patch.hours = cur.sort((x: Any, y: Any) => x.d - y.d);
    }
    for (const [k, lo, hi] of [["min_notice_min", 0, 20160], ["buffer_min", 0, 240], ["horizon_days", 1, 365], ["daily_limit", 0, 50], ["cancel_hours", 0, 336]] as [string, number, number][]) if (k in a) { const n = num(a[k], lo, hi); if (n === undefined) throw new Error(`${k} must be between ${lo} and ${hi}.`); patch[k] = n; }
    for (const k of ["block_holidays", "confirm_manual"]) if (typeof a[k] === "boolean") patch[k] = a[k];
    if (a.title) patch.title = String(a.title).slice(0, 80);
    if (a.about) patch.about = String(a.about).slice(0, 300);
    if (a.phone) patch.phone = String(a.phone).slice(0, 30);
    if (a.address) patch.address = String(a.address).slice(0, 200);
    let slugNote = "";
    if (a.slug) { const sl = slugify(a.slug); if (sl && sl !== page.slug) { if (await slugFree(sl)) patch.slug = sl; else slugNote = ` ${sl}.encir.co is taken, so the address stays ${page.slug ? pageAddr(page.slug) : "unset"}.`; } }
    if (Object.keys(patch).length) [page] = await rest("PATCH", `enc_booking_pages?owner_id=eq.${uid}`, patch);
    const ev = Array.isArray(a.events) && a.events.length ? await addEvents(uid, page, a.events) : { made: [], skipped: 0, free: false };
    const url = page.slug ? `https://${pageAddr(page.slug)}` : null;
    const online = ev.made.some((e: Any) => (e.locations || []).some((l: Any) => (l.kind === "meet" || l.kind === "zoom") && !l.link));
    return { text: `Booking page ready${url ? ` at ${url}` : ""}.${ev.made.length ? ` Added ${ev.made.map((e: Any) => e.title).join(", ")}.` : ""}${ev.skipped ? ` Left out ${ev.skipped}: the Free plan has 3 booking links (upgrade for more).` : ""}${slugNote}${online ? " To give each booking its own meeting link, connect Google or Zoom at https://encir.co/dashboard/bookings/setup/settings/." : ""}`,
      data: { url, slug: page.slug, events: ev.made.map((e: Any) => evOut(e, page)), manage: "https://encir.co/dashboard/bookings/setup/" } };
  }
  if (name === "booking_add_event") {
    const page = await myPage(uid, true);
    const ev = await addEvents(uid, page, [a]);
    if (!ev.made.length) throw new Error("The Free plan has 3 booking links. Upgrade for more, or change one with booking_update_event.");
    return { text: `Added ${ev.made[0].title}${page.slug ? `: https://${pageAddr(page.slug)}/${ev.made[0].slug}` : ""}.`, data: evOut(ev.made[0], page) };
  }
  if (name === "booking_update_event") {
    const page = await myPage(uid, false);
    const [cur] = await rest("GET", `enc_event_types?owner_id=eq.${uid}&slug=eq.${enc(String(a.slug || ""))}&select=*`);
    if (!cur) throw new Error(`No booking link called ${a.slug}. booking_overview lists them.`);
    const { slug: _s, ...rest_ } = a;
    if ("location" in rest_ && !("address" in rest_) && rest_.location === "in_person") rest_.address = cur.locations?.[0]?.detail;
    const row = eventRow(rest_, page);
    if (!Object.keys(row).length) return { text: "Nothing to change.", data: evOut(cur, page) };
    const [up] = await rest("PATCH", `enc_event_types?id=eq.${cur.id}&owner_id=eq.${uid}`, row);
    return { text: `${up.title} updated.`, data: evOut(up, page) };
  }
  if (name === "booking_list") {
    const now = new Date().toISOString(), past = a.when === "past";
    const lim = Math.max(1, Math.min(50, Number(a.limit) || 20));
    const st = a.status ? `&status=eq.${enc(String(a.status))}` : "";
    const rows = await rest("GET", `enc_bookings?owner_id=eq.${uid}&start_at=${past ? "lt" : "gte"}.${now}${st}&select=code,title,start_at,end_at,name,email,phone,status,pay_status,price,location&order=start_at.${past ? "desc" : "asc"}&limit=${lim}`);
    const fmt = (t: string) => new Date(t).toLocaleString("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    return { text: rows.length ? rows.map((b: Any) => `- ${fmt(b.start_at)}: ${b.title} with ${b.name} (${b.status}${Number(b.price) ? `, ${b.pay_status}` : ""}) · ${b.code}`).join("\n") : `No ${past ? "past" : "upcoming"} bookings.`, data: { bookings: rows } };
  }
  throw new Error(`Unknown tool: ${name}`);
}

// ChatGPT version (https://encir.co/chatgpt/mcp): OpenAI's app rules don't allow collecting government ID numbers,
// so here the tools never take or return a NIN or NIN slip. Each person adds their NIN on encir.co (invite link or the app).
const { nin: _nin, ...GPT_PERSON } = person.properties;
(GPT_PERSON as Any).invite = { type: "boolean", description: "Email this person a secure Encirco link to add their own details, ID and signature on encir.co (needs email)." };
const NIN_NOTE = " People add their National Identification Number themselves on encir.co, through their invite link or in the Encirco app; it isn't collected here.";
const GPT_TOOLS = TOOLS.filter((t) => !PARTNER_ONLY.includes(t.name)).map((t) => {
  const c: Any = structuredClone(t);
  if (t.name === "create_incorporation") { c.inputSchema.properties.people = { type: "array", items: { type: "object", properties: GPT_PERSON } }; c.description += NIN_NOTE; }
  if (t.name === "add_person") { c.inputSchema.properties = { ...idArg, ...GPT_PERSON }; c.description = "Add someone to a draft registration. Set invite:true with their email so they can add their own details, ID and signature on encir.co." + NIN_NOTE; }
  if (t.name === "update_person") { c.inputSchema.properties = { ...idArg, person_id: { type: "string" }, ...GPT_PERSON }; c.description += NIN_NOTE; }
  if (t.name === "invite_person") c.description = "Email a person a secure Encirco link to add their own details, ID and signature on encir.co.";
  if (t.name === "upload_document") { c.inputSchema.properties.type.enum = ["signature", "passport_photo", "other"]; c.description = "Upload a signature or passport photo for a person (or another document). Send the file as base64. PDF, PNG, JPEG or WebP, up to 10 MB. ID documents are added by each person on encir.co."; }
  if (t.name === "list_incorporations") c.description = "Your Encirco registrations, newest first.";
  if (t.name === "submit_incorporation") c.description = "Send a registration to Encirco to file with the Corporate Affairs Commission. Two steps: without confirm it only returns a summary and the all-in price for the user to approve; with confirm:true (after the user approves) it submits. The user then pays on encir.co by card, bank transfer or USSD. Registrations are filed with the Corporate Affairs Commission (CAC), Nigeria, by The Firm & Exists Partners, CAC-accredited agent no. 4858701, serving Nigeria.";
  return c;
});
// Remove ID numbers and ID documents from anything returned to ChatGPT.
function scrub(v: Any): Any {
  if (Array.isArray(v)) return v.filter((x) => !(x && typeof x === "object" && x.object === "document" && x.type === "nin_slip")).map(scrub);
  if (v && typeof v === "object") {
    const o: Any = {};
    for (const [k, x] of Object.entries(v)) { if (k === "nin_last4" || k === "nin" || k === "nin_slip") continue; o[k] = scrub(x); }
    return o;
  }
  return v;
}

const enc = encodeURIComponent;
const pick = (o: Any, keys: string[]) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => keys.includes(k) && v !== undefined));
const PERSON_KEYS = Object.keys(person.properties);

async function api(key: string, method: string, path: string, body?: Any) {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  if (method === "POST") headers["Idempotency-Key"] = crypto.randomUUID();
  const r = await fetch(`${API}/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const json = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, json };
}

function summary(inc: Any, wallet?: Any, customer = false) {
  const ppl = (inc.people || []).map((p: Any) => `- ${p.full_name || p.email}: ${p.roles?.join(" and ")}${p.ownership_percent ? `, ${p.ownership_percent}%` : ""} (${p.details_status})`).join("\n");
  return [
    `${inc.type === "company" ? "Company" : "Business name"}: ${(inc.names || []).join(" / ")}`,
    `Business: ${inc.business?.nature_of_business || "—"}. ${inc.business?.description || ""}`,
    `Registered address: ${[inc.business?.registered_address?.street, inc.business?.registered_address?.state].filter(Boolean).join(", ") || "—"}`,
    inc.type === "company" ? `Share capital: ₦${Number(inc.share_capital || 0).toLocaleString("en-NG")}` : "",
    `People:\n${ppl || "- none"}`,
    `Witness: ${inc.witness?.provided_by === "you" ? inc.witness.name : "Encirco"}`,
    `Price, all in: ₦${Number(inc.payment?.amount || 0).toLocaleString("en-NG")}${customer ? " (any plan discount applies at checkout; you pay on encir.co after submitting, by card, bank transfer or USSD)" : inc.livemode ? ` (paid from your Encirco wallet${wallet ? `, balance ₦${Number(wallet.balance).toLocaleString("en-NG")}` : ""})` : " (test mode, nothing is charged or filed)"}`,
  ].filter(Boolean).join("\n");
}

async function callTool(key: string, name: string, a: Any, gpt = false): Promise<{ text: string; data?: unknown; isError?: boolean }> {
  if (name.startsWith("booking_") && CUSTOMER_ONLY.includes(name)) {
    if (!key.startsWith("enc_at_")) return { text: "Bookings tools work when the user signs in with Encirco.", isError: true };
    const uid = await tokenUser(key);
    if (!uid) return { text: "Sign in with Encirco again.", isError: true };
    try { return await bookingTool(uid, name, a || {}); } catch (e) { return { text: String((e as Error).message || e), isError: true }; }
  }
  if (CUSTOMER_ONLY.includes(name)) {
    if (!key.startsWith("enc_at_")) return { text: "Business email tools work when the user signs in with Encirco.", isError: true };
    const r = await fetch(MAIL_URL, { method: "POST", headers: { "Content-Type": "application/json", "x-enc-at": key }, body: JSON.stringify({ action: "mcp", tool: name, args: a || {} }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) return { text: j.error || `Request failed (${r.status})`, isError: true };
    return { text: j.text, data: j.data };
  }
  if (gpt) {
    a = { ...(a || {}) }; delete a.nin;
    if (Array.isArray(a.people)) a.people = a.people.map((p: Any) => { const { nin: _x, ...rest } = p || {}; return rest; });
    if (name === "upload_document" && a.type === "nin_slip") return { text: "ID documents aren't collected here. Ask the person to add theirs on encir.co with invite_person.", isError: true };
  }
  const id = enc(String(a?.incorporation_id || ""));
  let r: Awaited<ReturnType<typeof api>>;
  switch (name) {
    case "check_names": r = await api(key, "POST", "names/check/", { type: a.type || "company", names: a.names }); break;
    case "get_prices": r = await api(key, "GET", "prices/"); break;
    case "get_wallet": r = await api(key, "GET", "wallet/"); break;
    case "create_incorporation": r = await api(key, "POST", "incorporations/", pick(a, ["type", "names", "business", "share_capital", "people", "witness", "secretary", "external_ref", "metadata"])); break;
    case "update_incorporation": r = await api(key, "PATCH", `incorporations/${id}/`, pick(a, ["names", "business", "share_capital", "witness", "secretary", "external_ref", "metadata"])); break;
    case "get_incorporation": r = await api(key, "GET", `incorporations/${id}/`); break;
    case "list_incorporations": {
      const q = new URLSearchParams(pick(a, ["status", "external_ref", "limit", "cursor"]) as Record<string, string>).toString();
      r = await api(key, "GET", `incorporations/${q ? "?" + q : ""}`); break;
    }
    case "add_person": r = await api(key, "POST", `incorporations/${id}/people/`, pick(a, PERSON_KEYS)); break;
    case "update_person": r = await api(key, "PATCH", `incorporations/${id}/people/${enc(a.person_id)}/`, pick(a, PERSON_KEYS)); break;
    case "remove_person": r = await api(key, "DELETE", `incorporations/${id}/people/${enc(a.person_id)}/`); break;
    case "invite_person": r = await api(key, "POST", `incorporations/${id}/people/${enc(a.person_id)}/invite/`, pick(a, ["email"])); break;
    case "upload_document": r = await api(key, "POST", `incorporations/${id}/documents/`, pick(a, ["type", "person_id", "filename", "content_type", "data"])); break;
    case "list_documents": r = await api(key, "GET", `incorporations/${id}/documents/${a.document_id ? enc(a.document_id) + "/" : ""}`); break;
    case "check_readiness": r = await api(key, "GET", `incorporations/${id}/readiness/`); break;
    case "submit_incorporation": {
      const cur = await api(key, "GET", `incorporations/${id}/`);
      if (!cur.ok) { r = cur; break; }
      if (cur.json.status !== "draft") return { text: `Already submitted. Status: ${cur.json.status}.`, data: cur.json };
      const ready = await api(key, "GET", `incorporations/${id}/readiness/`);
      if (ready.ok && !ready.json.ready) return { text: `Not ready to submit yet:\n${ready.json.problems.map((p: Any) => `- ${p.message}`).join("\n")}`, data: ready.json, isError: true };
      const customer = key.startsWith("enc_at_");
      const wal = cur.json.livemode && !customer ? await api(key, "GET", "wallet/") : null;
      const price = Number(cur.json.payment?.amount || 0);
      if (wal?.ok && Number(wal.json.balance) < price) return { text: `The Encirco wallet has ₦${Number(wal.json.balance).toLocaleString("en-NG")}, and this registration costs ₦${price.toLocaleString("en-NG")}. Ask the user to top up at ${wal.json.top_up_url}, then try again.`, data: { insufficient_funds: true, wallet: wal.json, incorporation: cur.json }, isError: true };
      if (a.confirm !== true) return { text: `Ready to file. Show this to the user and ask them to approve before calling submit_incorporation again with confirm:true.\n\n${summary(cur.json, wal?.ok ? wal.json : undefined, customer)}`, data: { requires_confirmation: true, incorporation: cur.json, wallet: wal?.ok ? wal.json : null } };
      r = await api(key, "POST", `incorporations/${id}/submit/`);
      if (r.ok && r.json?.next_step?.type === "pay") return { text: `Submitted. ${r.json.next_step.message}\nPay here: ${r.json.next_step.url}`, data: r.json };
      break;
    }
    case "list_queries": r = await api(key, "GET", `incorporations/${id}/queries/${a.status ? "?status=" + enc(a.status) : ""}`); break;
    case "answer_query": r = await api(key, "POST", `incorporations/${id}/queries/${enc(a.query_id)}/answer/`, pick(a, ["text", "document_id"])); break;
    case "get_timeline": r = await api(key, "GET", `incorporations/${id}/events/`); break;
    case "advance_test_incorporation": r = await api(key, "POST", `test/incorporations/${id}/advance/`, pick(a, ["status", "rc_number"])); break;
    default: return { text: `Unknown tool: ${name}`, isError: true };
  }
  if (!r.ok) {
    const e = r.json?.error || {};
    const probs = Array.isArray(e.problems) ? "\n" + e.problems.map((p: Any) => `- ${p.message}`).join("\n") : "";
    return { text: `${e.message || `Request failed (${r.status})`}${e.param ? ` [${e.param}]` : ""}${probs}${e.top_up_url ? `\nTop up: ${e.top_up_url}` : ""}`, data: r.json, isError: true };
  }
  const j = r.json;
  let text = "";
  if (j?.object === "incorporation") text = `${j.names?.[0]} · ${j.status}${j.registration?.rc_number ? ` · RC ${j.registration.rc_number}` : ""}${j.open_queries ? ` · ${j.open_queries} open quer${j.open_queries === 1 ? "y" : "ies"}` : ""} · id ${j.id}`;
  else if (j?.object === "list") text = `${j.data.length} result${j.data.length === 1 ? "" : "s"}${j.has_more ? " (more available)" : ""}`;
  else if (j?.object === "wallet") text = `Wallet balance: ₦${Number(j.balance).toLocaleString("en-NG")}${j.charged_in_this_mode ? "" : " (test keys don’t charge it)"}. Top up: ${j.top_up_url}`;
  else if (j?.object === "readiness") text = j.ready ? "Ready to submit." : `Missing:\n${j.problems.map((p: Any) => `- ${p.message}`).join("\n")}`;
  else if (j?.object === "person") text = `${j.full_name || j.email}: ${j.details_status}${j.invite_url ? ` · invite link ${j.invite_url}` : ""}`;
  else text = "Done.";
  return { text, data: j };
}

const rpcErr = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(msg: Any, key: string | null, gpt = false): Promise<Any | null> {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return rpcErr(msg?.id, -32600, "Invalid request");
  const { id, method, params } = msg;
  const isNote = id === undefined || id === null;
  switch (method) {
    case "initialize": {
      const want = params?.protocolVersion;
      return { jsonrpc: "2.0", id, result: {
        protocolVersion: SUPPORTED.includes(want) ? want : PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "encirco", title: "Encirco", version: "1.0.0", websiteUrl: "https://encir.co", icons: [{ src: "https://encir.co/icon-white-512.png", mimeType: "image/png", sizes: ["512x512"] }, { src: "https://encir.co/icon-white.svg", mimeType: "image/svg+xml", sizes: ["any"] }] },
        instructions: gpt ? "Encirco registers Nigerian companies and business names with the Corporate Affairs Commission. Typical flow: check_names → create_incorporation → add people, using invite:true so each person adds their own details, National Identification Number and signature on encir.co → check_readiness → submit_incorporation. submit_incorporation needs the user's approval of the summary and price before confirm:true; the user then pays on encir.co. Never ask for or accept NIN numbers or ID documents here. Say 'the SCUML office' rather than EFCC. Registrations are filed with the Corporate Affairs Commission (CAC), Nigeria, by The Firm & Exists Partners, CAC-accredited agent no. 4858701, serving Nigeria. Business email (signed in with Encirco): email_overview first; email_order starts a domain with mailboxes and returns a review link the user pays on; then email_dns (a one-click Cloudflare link when the DNS is there) and email_check; email_add_mailbox, email_add_group and email_update_mailbox manage it; email_move follows a switch from Google, Zoho or Microsoft. Bookings (signed in with Encirco): booking_overview first; booking_setup creates the booking page at <name>.encir.co with hours, rules and booking links; booking_add_event and booking_update_event manage links; booking_list shows bookings." : "Encirco registers Nigerian companies and business names with the Corporate Affairs Commission. Typical flow: check_names → create_incorporation (with people, or invite them) → upload_document for each person's NIN slip, signature and passport photo → check_readiness → submit_incorporation. submit_incorporation needs the user's approval of the summary and price before confirm:true. Signed-in customers pay on encir.co after submitting; partner live keys are paid from the partner's prepaid wallet (get_wallet). Company names must end with Limited; shareholders must add up to 100%; say 'the SCUML office' rather than EFCC. Registrations are filed with the Corporate Affairs Commission (CAC), Nigeria, by The Firm & Exists Partners, CAC-accredited agent no. 4858701. Business email (signed in with Encirco): email_overview first; email_order starts a domain with mailboxes and returns a review link the user pays on; then email_dns (a one-click Cloudflare link when the DNS is there) and email_check; email_add_mailbox, email_add_group and email_update_mailbox manage it; email_move follows a switch from Google, Zoho or Microsoft. Bookings (signed in with Encirco): booking_overview first; booking_setup creates the booking page at <name>.encir.co with hours, rules and booking links; booking_add_event and booking_update_event manage links; booking_list shows bookings.",
      } };
    }
    case "notifications/initialized": case "notifications/cancelled": return null;
    case "ping": return { jsonrpc: "2.0", id, result: {} };
    case "tools/list": return { jsonrpc: "2.0", id, result: { tools: (gpt ? GPT_TOOLS : key?.startsWith("enc_at_") ? TOOLS.filter((t) => !PARTNER_ONLY.includes(t.name)) : TOOLS.filter((t) => !CUSTOMER_ONLY.includes(t.name))).map((t) => ({ ...t, annotations: { title: t.title, ...t.annotations } })) } };
    case "tools/call": {
      if (!key) return rpcErr(id, -32001, "Sign in with Encirco, or add a partner API key: Authorization: Bearer enc_… (or ?api_key=).");
      if ((gpt || key.startsWith("enc_at_")) && PARTNER_ONLY.includes(params?.name)) return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: "This tool needs a partner API key." }], isError: true } };
      const name = params?.name, args = params?.arguments || {};
      try {
        const out = await callTool(key, name, args, gpt);
        if (gpt && out.data) out.data = scrub(out.data);
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: out.text + (out.data ? "\n\n" + JSON.stringify(out.data, null, 2).slice(0, 60000) : "") }], structuredContent: out.data && typeof out.data === "object" ? out.data : undefined, isError: Boolean(out.isError) } };
      } catch (e) {
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: `Something went wrong: ${String((e as Error)?.message || e)}` }], isError: true } };
      }
    }
    case "resources/list": return { jsonrpc: "2.0", id, result: { resources: [] } };
    case "prompts/list": return { jsonrpc: "2.0", id, result: { prompts: [] } };
    default: return isNote ? null : rpcErr(id, -32601, `Method not found: ${method}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  if (req.method === "DELETE") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST" && req.method !== "GET") return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, GET, OPTIONS" } });
  // A person opening the URL in a browser gets the setup guide.
  if (req.method === "GET" && /text\/html/.test(req.headers.get("accept") || "")) return new Response(null, { status: 302, headers: { ...CORS, Location: "https://encir.co/docs/mcp/" } });
  const auth = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const oauth = /^enc_at_[A-Za-z0-9_-]{20,80}$/.test(auth) ? auth : null;
  const key = oauth || (/^enc_(live|test)_[A-Za-z0-9]{32}$/.test(auth) ? auth : /^enc_(live|test)_[A-Za-z0-9]{32}$/.test(url.searchParams.get("api_key") || "") ? url.searchParams.get("api_key") : null);
  // No credentials, or a dead sign-in: 401 tells MCP clients where to sign in (OAuth protected resource metadata).
  const gpt = url.pathname.includes("/chatgpt");
  const challenge = (extra = "") => new Response(JSON.stringify({ error: "unauthorized", message: "Sign in with Encirco, or send a partner API key." }), { status: 401, headers: { ...CORS, "Content-Type": "application/json", "WWW-Authenticate": `Bearer resource_metadata="${gpt ? RESOURCE_META_GPT : RESOURCE_META}"${extra}` } });
  if (!key) return challenge();
  if (gpt && !oauth) return challenge(); // the ChatGPT version is Sign in with Encirco only
  if (oauth && !(await tokenOk(oauth))) return challenge(', error="invalid_token", error_description="The sign-in expired or was disconnected"');
  // MCP clients: no server-initiated stream, so GET is 405 once signed in (401 above tells them how to sign in).
  if (req.method === "GET") return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });

  let body: Any;
  try { body = await req.json(); } catch { return new Response(JSON.stringify(rpcErr(null, -32700, "Parse error")), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } }); }
  const batch = Array.isArray(body);
  const msgs = batch ? body : [body];
  const out = (await Promise.all(msgs.map((m) => handle(m, key, gpt)))).filter((x) => x !== null);
  const headers: Record<string, string> = { ...CORS, "Content-Type": "application/json" };
  if (msgs.some((m) => m?.method === "initialize")) headers["Mcp-Session-Id"] = crypto.randomUUID();
  if (!out.length) return new Response(null, { status: 202, headers: CORS });
  return new Response(JSON.stringify(batch ? out : out[0]), { status: 200, headers });
});
