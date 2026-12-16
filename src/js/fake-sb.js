// PREVIEW HARNESS ONLY (branch app-figma-harness, never merge to main).
// A stand-in Supabase client so signed-in screens can be looked at on a Vercel preview without an account.
// URL params: ?ob=about|business|workspace|plan (signup step), ?th=dark|light, ?plan=starter|growth
const P = new URLSearchParams(location.search);
try { const th = P.get('th'); if (th) localStorage.setItem('enc-theme', th); } catch {}
{ let th = null; try { th = localStorage.getItem('enc-theme'); } catch {} if (th === 'dark' || th === 'light') document.documentElement.setAttribute('data-theme', th); }
const ob = P.get('ob');
const onSignup = location.pathname.startsWith('/signup');
const user = { id: '00000000-0000-4000-8000-000000000001', email: 'chidera@chideraventures.ng', user_metadata: { full_name: 'Chidera Okafor' } };
const session = (onSignup && !ob) ? null : { user, access_token: 'preview' };
const iso = (d) => new Date(Date.now() - d * 864e5).toISOString();
const PRICES = [
  { slug: 'company', service: 'Company incorporation (up to ₦1M shares)', total_ngn: 50125, gov_fee_ngn: 10000, encirco_fee_ngn: 37325, vat_ngn: 2800, typical_time: '2–5 days', lines: [['Private company (LTD)', 35000], ['CAC filing fee', 10000], ['Stamp duty', 2500], ['VAT (7.5%)', 2625]] },
  { slug: 'business-name', service: 'Business name', total_ngn: 16125, gov_fee_ngn: 5000, encirco_fee_ngn: 10000, vat_ngn: 1125, typical_time: '1–3 days', lines: [] },
  { slug: 'scuml', service: 'SCUML registration', total_ngn: 26875, gov_fee_ngn: 0, encirco_fee_ngn: 25000, vat_ngn: 1875, typical_time: '5–10 days', lines: [] },
  { slug: 'annual-returns', service: 'Annual returns', total_ngn: 13438, gov_fee_ngn: 5000, encirco_fee_ngn: 7500, vat_ngn: 938, typical_time: '1–3 days', lines: [] },
];
const planSlug = P.get('plan') || 'growth';
const FIX = {
  enc_profiles: [{ id: user.id, full_name: 'Chidera Okafor', phone: '+2348035550192', role: 'Founder / Director', plan: planSlug, trial_ends_at: planSlug === 'starter' ? null : iso(-11), trial_used: true, workspace_name: 'Chidera Ventures', workspace_slug: 'chidera-ventures', logo_url: null, onboarding: ob ? { step: ob } : { step: 'done' }, onboarded_at: ob ? null : iso(3) }],
  enc_businesses: [{ id: 'b1', name: 'Chidera Ventures', kind: 'company', status: 'registered', rc_number: 'RC 1847392', industry: 'Food & drink', state: 'Lagos', registered: true, team_size: '2-10', created_at: iso(30) }],
  enc_filings: [
    { id: '11111111-1111-4111-8111-111111111111', business_id: 'b1', filing_slug: 'company', status: 'approved', title: 'Register Lagos Bakehouse Ltd', mode: 'ai', notes: null, payment_status: 'paid', created_at: iso(9), updated_at: iso(1), filing_prices: PRICES[0], businesses: { name: 'Chidera Ventures' } },
    { id: '22222222-2222-4222-8222-222222222222', business_id: 'b1', filing_slug: 'annual-returns', status: 'query', title: 'Annual returns for Chidera Ventures', mode: 'form', notes: null, payment_status: 'paid', created_at: iso(6), updated_at: iso(2), filing_prices: PRICES[3], businesses: { name: 'Chidera Ventures' } },
    { id: '33333333-3333-4333-8333-333333333333', business_id: 'b1', filing_slug: 'scuml', status: 'in_review', title: 'SCUML certificate for Ada Foods', mode: 'form', notes: null, payment_status: 'paid', created_at: iso(4), updated_at: iso(1), filing_prices: PRICES[2], businesses: { name: 'Chidera Ventures' } },
  ],
  enc_filing_prices: PRICES,
  enc_plans: [
    { slug: 'starter', name: 'Starter', badge: null, description: 'For one business getting started.', price_monthly_ngn: null, price_yearly_ngn: null, price_label: 'Free', features: ['Pay per filing', '1 business', 'Vault up to 50 files', 'Invoices with CAMA details', '1 business bank account, free'] },
    { slug: 'growth', name: 'Growth', badge: 'Most popular', description: 'For businesses that want compliance handled.', price_monthly_ngn: 15000, price_yearly_ngn: 12500, price_label: null, features: ['Everything in Starter', 'Autopilot: annual returns, VAT, renewals', 'Up to 5 businesses', 'Unlimited Vault and invoices', 'Approvals in the app', 'Compass, your AI business advisor', 'Open multiple bank accounts at once', '10% off Encirco filing fees'] },
    { slug: 'firms', name: 'Firms', badge: null, description: 'For accountants, lawyers and company secretaries.', price_monthly_ngn: 60000, price_yearly_ngn: 50000, price_label: null, features: ['Everything in Growth', 'Unlimited client businesses', 'Bulk filings and client portal', 'Team roles and approval rules', 'API and MCP access', '20% off Encirco filing fees'] },
    { slug: 'enterprise', name: 'Enterprise', badge: null, description: 'For banks, accelerators and groups registering many businesses: SSO, audit exports, a dedicated filing agent and turnaround SLAs.', price_monthly_ngn: null, price_yearly_ngn: null, price_label: 'Custom', features: [] },
  ],
};
const ANSWER = (q) => (window.__encAnswer || `Yes. A bakery that sells to the public doesn’t need SCUML, because SCUML only covers designated non-financial businesses like dealers in jewellery, cars, real estate and hotels.

What Chidera Ventures does need this year:
- Annual returns with CAC, due 30 June 2027 (₦13,438 through Encirco).
- A NAFDAC product listing before you sell packaged bread in shops.
- VAT registration with NRS if your turnover passes ₦25 million.

Want me to start your annual returns? You can also open it at /dashboard/filings/`);

function builder(table) {
  let single = false, rows = (FIX[table] || []).map((r) => ({ ...r })), write = null;
  const b = {
    then(res, rej) {
      let data = write ? [{ id: 'new-' + Math.random().toString(36).slice(2, 8), ...write }] : rows;
      const out = { data: single ? (data[0] ?? null) : data, error: null, count: data.length };
      return Promise.resolve(out).then(res, rej);
    },
    single() { single = true; return b; }, maybeSingle() { single = true; return b; },
    insert(v) { write = Array.isArray(v) ? v[0] : v; return b; }, update(v) { write = v; return b; }, upsert(v) { write = Array.isArray(v) ? v[0] : v; return b; }, delete() { return b; },
  };
  for (const m of ['select', 'eq', 'neq', 'in', 'is', 'not', 'or', 'order', 'limit', 'range', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'match', 'filter', 'contains', 'overlaps', 'textSearch', 'returns', 'abortSignal']) b[m] = () => b;
  return b;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export function createClient() {
  return {
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      getUser: async () => ({ data: { user: session?.user || null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithOtp: async () => ({ error: null }), verifyOtp: async () => ({ data: { session: { user, access_token: 'preview' } }, error: null }),
      signInWithOAuth: async () => ({ error: { message: 'Not available in this preview.' } }), signOut: async () => ({ error: null }),
      updateUser: async () => ({ data: { user }, error: null }), resetPasswordForEmail: async () => ({ error: null }),
    },
    from: (t) => builder(t),
    rpc: async (fn) => ({ data: fn === 'enc_slug_available' ? true : fn === 'enc_start_trial' ? new Date(Date.now() + 14 * 864e5).toISOString() : null, error: null }),
    functions: { invoke: async (name, { body } = {}) => { await wait(1400); return name === 'enc-ai' ? { data: { text: ANSWER(body?.q) }, error: null } : { data: null, error: null }; } },
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: '' } }), createSignedUrl: async () => ({ data: { signedUrl: '#' }, error: null }), list: async () => ({ data: [], error: null }), remove: async () => ({ error: null }) }) },
    channel: () => { const c = { on: () => c, subscribe: () => c, unsubscribe() {} }; return c; },
    removeChannel() {}, removeAllChannels() {},
  };
}
