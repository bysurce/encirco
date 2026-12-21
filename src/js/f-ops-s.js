// Admin · Sign-ups. Every account created on Encirco, newest first, including people who never finished onboarding,
// with how they signed up, whether they confirmed, who referred them and what they've filed. Data: enc_admin_signups().
import { FLOW_ROUTES } from './flows.js';
import { opsKit } from './f-ops.js';

const { B, C, sb, esc, di, shell, view, head, kpi, tbl, td, short, age, N, csv } = opsKit;

const PROV = { email: 'Email', google: 'Google', twitter: 'X', x: 'X' };
const state = (u) => (u.staff_role ? ['b', 'Encirco team'] : u.onboarded_at ? ['g', 'Set up'] : u.confirmed_at ? ['o', 'Didn’t finish set-up'] : ['', 'Email not confirmed']);
const pill = ([c, t]) => `<span class="opp-pl ${c}">${esc(t)}</span>`;

async function list() {
  const { data, error } = await sb.rpc('enc_admin_signups');
  if (error) throw error;
  const all = data || [];
  const q = new URLSearchParams(location.search), tab = q.get('t') || 'all', s = (q.get('q') || '').toLowerCase();
  const day = 864e5, now = Date.now();
  const TABS = [['all', 'All', () => true], ['week', 'Last 7 days', (u) => now - new Date(u.created_at) < 7 * day], ['stuck', 'Didn’t finish', (u) => !u.onboarded_at && !u.staff_role], ['referred', 'Referred', (u) => u.referred_by], ['partners', 'Partners', (u) => u.partner]];
  const rows = all.filter((TABS.find((t) => t[0] === tab) || TABS[0])[2]).filter((u) => !s || `${u.email} ${u.full_name || ''} ${u.phone || ''}`.toLowerCase().includes(s));
  W_rows = rows;
  const body = rows.map((u) => `<tr${u.onboarded_at && !u.staff_role ? ` data-href="${B()}customer/${u.user_id}/"` : ''}>${td(`<b>${esc(u.full_name || '—')}</b><br><small>${esc(u.email || '')}</small>`)}${td(esc(u.phone || '—'), 'hm')}${td(esc(PROV[u.provider] || u.provider || 'Email'), 'hm')}${td(`${short(u.created_at)}<br><small>${age(u.created_at)} ago</small>`)}${td(pill(state(u)))}${td(esc([u.referred_by ? `Referred by ${u.referred_by}` : '', u.partner ? `Partner: ${u.partner}` : ''].filter(Boolean).join(' · ') || '—'), 'hm')}${td(u.filings ? `${N(u.filings)}${u.paid ? ` · ${N(u.paid)} paid` : ''}` : '—', 'rt')}</tr>`);
  shell('signups', [['Sign-ups']], `${head('Sign-ups', 'Everyone who created an account, newest first. You also get an email for each new one.', `<button class="b b-line b-sm" type="button" data-ops="csv">${di('download', 14)}Export CSV</button>`)}
    <div class="op-kpis">${kpi('Total', N(all.length), 'Accounts')}${kpi('Last 7 days', N(all.filter(TABS[1][2]).length), 'New accounts')}${kpi('Didn’t finish set-up', N(all.filter(TABS[2][2]).length), 'Worth a nudge')}${kpi('Referred', N(all.filter(TABS[3][2]).length), 'Through a marketer’s link')}</div>
    <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:12px"><nav class="op-tabs" style="margin:0">${TABS.map(([k, t, fn]) => `<a href="${B()}signups/${k === 'all' ? '' : `?t=${k}`}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}<span>${all.filter(fn).length}</span></a>`).join('')}</nav>
    <form data-opssearch role="search"><input class="op-in" name="q" value="${esc(s)}" placeholder="Search name, email or phone" aria-label="Search sign-ups" style="height:34px;padding:0 10px;border:1px solid var(--ln);border-radius:8px;min-width:240px;background:var(--cd)"></form></div>
    ${tbl([['Person'], ['Phone', 'hm'], ['Signed up with', 'hm'], ['Joined'], ['Status'], ['Came from', 'hm'], ['Filings', 'rt']], body, `<div class="op-ban grey">${di('info', 16)}<span>No sign-ups match.</span></div>`)}`);
}
let W_rows = [];

FLOW_ROUTES.unshift([/^\/dashboard\/ops\/signups\/?$/, () => view('signups', list), 'more']);

const onS = () => /\/dashboard\/ops\/signups\b/.test(location.pathname);
document.addEventListener('submit', (e) => {
  const fm = e.target; if (!fm.matches?.('form[data-opssearch]') || !onS()) return;
  e.preventDefault();
  const q = new URLSearchParams(location.search); const v = fm.q.value.trim(); if (v) q.set('q', v); else q.delete('q');
  C().go(`${B()}signups/${q.toString() ? `?${q}` : ''}`);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ops="csv"]'); if (!b || !onS()) return;
  csv('encirco-signups.csv', [['Name', 'Email', 'Phone', 'Signed up with', 'Joined', 'Status', 'Referred by', 'Partner', 'Filings', 'Paid'],
    ...W_rows.map((u) => [u.full_name || '', u.email || '', u.phone || '', PROV[u.provider] || u.provider || 'Email', String(u.created_at).slice(0, 10), state(u)[1], u.referred_by || '', u.partner || '', u.filings || 0, u.paid || 0])]);
});
