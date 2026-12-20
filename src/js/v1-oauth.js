// Sign in with Encirco: the consent screen an app like Claude sends people to (OAuth 2.1, PKCE).
// The person signs in, sees what the app will be able to do, and clicks Allow; the database issues a one-time
// code bound to their PKCE challenge and we send them back to the app. Nothing here can pay or file.
import { sb, configured, friendly, esc } from './sb.js';
import { ic } from './v1-icons.js';

const root = document.querySelector('[data-oa]');
const q = new URLSearchParams(location.search);
const P = {
  client: q.get('client_id') || '', redirect: q.get('redirect_uri') || '', state: q.get('state'),
  challenge: q.get('code_challenge') || '', method: q.get('code_challenge_method') || '', type: q.get('response_type') || '',
  scope: q.get('scope') || 'encirco', resource: q.get('resource') || '',
};
const back = (params) => { const u = new URL(P.redirect); for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, v); if (P.state != null) u.searchParams.set('state', P.state); location.replace(u.toString()); };
const page = (html) => { root.innerHTML = `<div class="si-form oa1">${html}</div>`; };
const stop = (title, text) => page(`<div class="si-badge warn">${ic('Warning circle', 28)}</div><h1>${esc(title)}</h1><p class="sub">${text}</p><a class="k-btn secondary md block" href="/">Go to Encirco</a>`);

(async function start() {
  if (!configured) return stop('Sign-in isn’t switched on here', 'Try again on encir.co.');
  if (!P.client || !P.redirect) return stop('This link is incomplete', 'Go back to the app and connect Encirco again.');
  const { data: app } = await sb.rpc('enc_oauth_client_info', { p_client: P.client, p_redirect: P.redirect });
  // Unknown app or redirect: never send anyone anywhere.
  if (!app) return stop('We don’t recognise this app', 'Go back to the app and connect Encirco again. If it keeps happening, email hello@encir.co.');
  if (P.type !== 'code') return back({ error: 'unsupported_response_type' });
  if (P.method !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(P.challenge)) return back({ error: 'invalid_request', error_description: 'PKCE with S256 is required' });

  const { data: { session } } = await sb.auth.getSession();
  if (!session) return location.replace(`/login/?next=${encodeURIComponent(location.pathname + location.search)}`);
  const name = String(app.name || 'This app');
  const can = [
    ['Search', 'Check business names and see prices'],
    ['Registrations', 'Start company and business-name registrations in your account'],
    ['Users', 'Add directors and shareholders, invite them and upload their documents'],
    ['Clock', 'Track progress and answer questions from Queen'],
  ];
  page(`<div class="oa1-pair" aria-hidden="true"><span class="oa1-app">${esc(name.slice(0, 1).toUpperCase())}</span>${ic('Link', 18)}<span class="oa1-enc"><img src="/assets/icons/favicon.svg" alt="" width="28" height="28"></span></div>
    <h1>Connect ${esc(name)} to Encirco</h1>
    <p class="sub">Signed in as <b>${esc(session.user.email || '')}</b></p>
    <div class="oa1-box"><p class="oa1-h">${esc(name)} will be able to:</p>
      <ul>${can.map(([i, t]) => `<li>${ic(i, 18)}<span>${t}</span></li>`).join('')}</ul>
      <p class="oa1-note">${ic('Lock', 16)}<span>It can’t pay for anything or change your password. Registrations are only sent for filing after you approve them, and you pay on encir.co.</span></p>
    </div>
    <p class="k-err" role="alert" data-err></p>
    <button class="k-btn primary md block" type="button" data-allow>Allow</button>
    <button class="k-btn secondary md block" type="button" data-deny>Cancel</button>
    <button class="si-link" type="button" data-switch>Not you? Use another account</button>
    <p class="oa1-fine">You can disconnect ${esc(name)} at any time in Settings. <a href="/privacy/">Privacy policy</a></p>`);
  root.querySelector('[data-deny]').addEventListener('click', () => back({ error: 'access_denied' }));
  root.querySelector('[data-switch]').addEventListener('click', async () => { await sb.auth.signOut(); location.replace(`/login/?next=${encodeURIComponent(location.pathname + location.search)}`); });
  root.querySelector('[data-allow]').addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true; b.textContent = 'Connecting…';
    const { data: code, error } = await sb.rpc('enc_oauth_issue_code', { p_client: P.client, p_redirect: P.redirect, p_challenge: P.challenge, p_scope: P.scope, p_resource: P.resource });
    if (error || !code) { b.disabled = false; b.textContent = 'Allow'; root.querySelector('[data-err]').textContent = friendly(error) || 'We couldn’t connect. Try again.'; return; }
    back({ code });
  });
}());
