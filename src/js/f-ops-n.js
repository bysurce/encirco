// Admin · Newsletter. Staff write an issue, send themselves a test, then send it to every subscriber.
// Issues live in enc_newsletters; enc_newsletter_send() hands the send to the encirco-email function, which
// sends from Queen with a one-click unsubscribe link per subscriber (supabase/migrations/20261221010000_newsletter.sql).
import { FLOW_ROUTES } from './flows.js';
import { opsKit } from './f-ops.js';

const { B, $, C, W, sb, esc, di, friendly, shell, view, head, kpi, tbl, td, audit, age, N } = opsKit;

const CSS = `.opn-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,520px);gap:20px;align-items:start}
.opn-ed{display:flex;flex-direction:column;gap:14px;padding:18px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}
.opn-ed .op-in{min-height:38px}.opn-ed textarea{font-size:14px;line-height:22px;min-height:300px}
.opn-help{font-size:12px;line-height:18px;color:var(--f)}.opn-help code{font-family:ui-monospace,Menlo,monospace;font-size:11.5px;padding:1px 4px;border-radius:4px;background:var(--mu)}
.opn-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.opn-acts .sp{flex:1}
.opn-step{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:10px;background:var(--mu2);font-size:13px;line-height:18px;color:var(--m)}.opn-step b{color:var(--k);font-weight:500}.opn-step .dk-i{flex:none;margin-top:1px}
.opn-step.ok .dk-i{color:var(--gr)}
.opn-pv{position:sticky;top:12px;border:1px solid var(--ln);border-radius:12px;background:#f8f8f8;padding:18px;max-height:calc(100vh - 120px);overflow:auto}
.opn-pv small.lb{display:block;margin:0 0 8px;font-size:12px;color:#6b6b6b}
.opn-mail{background:#fff;border:1px solid #e6e6e6;border-radius:12px;overflow:hidden;color:#111;font-family:Calamantus,Inter,system-ui,sans-serif}
.opn-mail .hd{padding:24px 28px 0}.opn-mail .hd img{display:block;width:84px;height:auto}
.opn-mail .tag{display:inline-block;margin-top:22px;padding:3px 8px;border-radius:6px;background:#e8f1ff;color:#0a3a8c;font-size:12px;font-weight:500}
.opn-mail h3{margin:10px 0 0;font-size:24px;line-height:1.15;font-weight:500;letter-spacing:-.5px;color:#0b0f19}
.opn-mail .sub{margin:8px 0 0;font-size:13px;line-height:18px;color:#6b7280;opacity:.8}
.opn-mail .rule{height:1px;margin-top:22px;background:#e9ebef}
.opn-mail .bd{display:flex;flex-direction:column;gap:14px;padding:22px 28px 26px;font-size:15px;line-height:1.55}
.opn-mail .bd p{margin:0}.opn-mail .bd a{color:#0061fe}.opn-mail .bd h4{margin:0;font-size:14.5px;line-height:21px;font-weight:500}
.opn-mail .bd ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px;font-size:14px;line-height:20px}.opn-mail .bd li{display:flex;gap:10px}.opn-mail .bd li:before{content:'✓';color:#0061fe}
.opn-mail .bd .btn{align-self:flex-start;padding:8px 20px;border-radius:999px;background:#0061fe;color:#fff;font-size:14px;text-decoration:none}
.opn-mail .sig{display:flex;gap:12px;align-items:center;font-size:13px;line-height:18px}.opn-mail .sig img{width:36px;height:36px;border-radius:18px;object-fit:cover}.opn-mail .sig span{color:#6b6b6b}
.opn-mail .ft{padding:18px 28px;border-top:1px solid #f0f0f0;font-size:11.5px;line-height:16px;color:#9b9b9b}.opn-mail .ft u{color:#6b6b6b}
.opn-pl{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:6px;font-size:12px;font-weight:500;background:var(--mu);color:var(--m)}.opn-pl.g{background:var(--grbg2);color:var(--gr)}.opn-pl.b{background:var(--blpl);color:var(--bl)}.opn-pl.r{background:var(--rdbg);color:var(--rd)}
.op-tbl tr[data-href]{cursor:pointer}
@media (max-width:1100px){.opn-grid{grid-template-columns:1fr}.opn-pv{position:static;max-height:none}}`;
function css() { if (!document.getElementById('op-css-n')) { const s = document.createElement('style'); s.id = 'op-css-n'; s.textContent = CSS; document.head.append(s); } }

const STATUS = { draft: ['', 'Draft'], sending: ['b', 'Sending'], sent: ['g', 'Sent'], failed: ['r', 'Failed'] };
const pl = (s) => { const [c, t] = STATUS[s] || STATUS.draft; return `<span class="opn-pl ${c}">${t}</span>`; };
const when = (x) => (x ? new Date(x).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

// Same rules as issueBlocks() in the encirco-email function, so the preview matches the email.
const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b style="font-weight:500">$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
function bodyHtml(body) {
  return String(body || '').replace(/\r/g, '').split(/\n\s*\n/).map((chunk) => {
    const ls = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!ls.length) return '';
    const btn = ls.length === 1 && ls[0].match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (btn) return `<a class="btn" href="${esc(btn[2])}" target="_blank" rel="noopener">${esc(btn[1])}</a>`;
    if (ls.length === 1 && ls[0].startsWith('## ')) return `<h4>${esc(ls[0].slice(3))}</h4>`;
    if (ls.every((l) => /^[-*] /.test(l))) return `<ul>${ls.map((l) => `<li><span>${inline(l.slice(2))}</span></li>`).join('')}</ul>`;
    return `<p>${ls.map(inline).join('<br>')}</p>`;
  }).join('');
}
const preview = (n) => `<small class="lb">${esc(n.subject || 'No subject yet')} · from Queen &lt;queen@encir.co&gt;</small>
  <div class="opn-mail"><div class="hd"><img src="/assets/email/logo-black.png" alt="Encirco"><span class="tag">Newsletter</span><h3>${esc(n.title || n.subject || 'Your title')}</h3>${n.preheader ? `<p class="sub">${esc(n.preheader)}</p>` : ''}<div class="rule"></div></div>
  <div class="bd">${bodyHtml(n.body) || '<p style="color:#9b9b9b">Your message shows here as you type.</p>'}<div class="sig"><img src="/assets/img/queen.jpg" alt=""><div><b style="font-weight:500">Queen</b><br><span>Your agent at Encirco. Just reply to this email.</span></div></div></div>
  <div class="ft">8 The Green, Suite R<br>Dover, DE 19901, United States<div style="padding-top:8px"><u>Unsubscribe</u> · <u>Update preferences</u></div></div></div>`;

async function subs() {
  const [a, u] = await Promise.all([
    sb.from('enc_newsletter_subscribers').select('id', { count: 'exact', head: true }).is('unsubscribed_at', null),
    sb.from('enc_newsletter_subscribers').select('id', { count: 'exact', head: true }).not('unsubscribed_at', 'is', null),
  ]);
  if (a.error) throw a.error;
  return { active: a.count || 0, gone: u.count || 0 };
}

async function list() {
  const [{ data, error }, s] = await Promise.all([sb.from('enc_newsletters').select('id, subject, status, recipients, failed, sent_at, updated_at').order('updated_at', { ascending: false }).limit(200), subs()]);
  if (error) throw error;
  const xs = data || [], sent = xs.filter((n) => n.status === 'sent');
  const rows = xs.map((n) => `<tr data-href="${B()}newsletter/${n.id}/">${td(esc(n.subject || 'Untitled draft'), 'k')}${td(pl(n.status))}${td(n.status === 'draft' ? '—' : N(n.recipients || 0), 'hm')}${td(n.sent_at ? when(n.sent_at) : `Edited ${age(n.updated_at)}`)}</tr>`);
  shell('newsletter', [['Newsletter']], `${head('Newsletter', `${N(s.active)} subscriber${s.active === 1 ? '' : 's'} · sent from Queen &lt;queen@encir.co&gt;`, `<button class="b b-blue b-sm" type="button" data-opn="new">New issue</button>`)}
    <div class="op-kpis">${kpi('Subscribers', N(s.active), 'Will get the next issue')}${kpi('Unsubscribed', N(s.gone), 'Never emailed again')}${kpi('Issues sent', N(sent.length), sent[0] ? `Last ${age(sent[0].sent_at)}` : 'None yet')}${kpi('Drafts', N(xs.filter((n) => n.status === 'draft').length), 'Not sent')}</div>
    ${tbl([['Subject'], ['Status'], ['Recipients', 'hm'], ['Date']], rows, `<div class="op-ban grey">${di('info', 16)}<span>No issues yet. Start one with <b>New issue</b>: write it, send yourself a test, then send it to everyone.</span></div>`)}`);
}

async function editor(id) {
  const [{ data: n, error }, s] = await Promise.all([sb.from('enc_newsletters').select('*').eq('id', id).maybeSingle(), subs()]);
  if (error) throw error;
  if (!n) return shell('newsletter', [['Newsletter', `${B()}newsletter/`], ['Not found']], `${head('Issue not found', 'It may have been deleted.')}<a class="b b-line b-sm" href="${B()}newsletter/" data-link>Back to the newsletter</a>`);
  W.opnCur = n;
  const crumbs = [['Newsletter', `${B()}newsletter/`], [n.subject || 'Untitled draft']];
  if (n.status !== 'draft') {
    if (n.status === 'sending') setTimeout(() => { if (location.pathname.endsWith(`/newsletter/${n.id}/`)) C().render?.(); }, 4000);
    const line = n.status === 'sending' ? `Sending to ${N(n.recipients || 0)} subscribers now…` : n.status === 'sent' ? `Sent to ${N(n.recipients || 0)} subscriber${n.recipients === 1 ? '' : 's'} on ${when(n.sent_at)}${n.failed ? ` · ${N(n.failed)} couldn’t be delivered` : ''}` : `This issue couldn’t be sent${n.failed ? ` (${N(n.failed)} failed)` : ''}. Check the Delivrie logs.`;
    return shell('newsletter', crumbs, `${head(esc(n.subject), `${pl(n.status)} ${esc(line)}`)}<div class="opn-grid"><div class="opn-step${n.status === 'sent' ? ' ok' : ''}">${di(n.status === 'sent' ? 'checkc' : 'info', 16)}<span>${esc(line)} Sent issues can’t be edited. To send something similar, start a new issue.</span></div><div class="opn-pv">${preview(n)}</div></div>`);
  }
  const tested = Boolean(n.test_sent_at);
  shell('newsletter', crumbs, `${head(esc(n.subject || 'New issue'), `${pl('draft')} Saved ${age(n.updated_at)} · ${N(s.active)} subscriber${s.active === 1 ? '' : 's'}`)}
    <div class="opn-grid"><form class="opn-ed" data-opnform="${n.id}" novalidate autocomplete="off">
      <div class="op-form"><label for="opn-s">Subject</label><div class="op-in"><input id="opn-s" name="subject" maxlength="150" required value="${esc(n.subject)}" placeholder="e.g. What changes for small businesses in January"></div></div>
      <div class="op-form"><label for="opn-t">Title in the email (optional)</label><div class="op-in"><input id="opn-t" name="title" maxlength="120" value="${esc(n.title)}" placeholder="Uses the subject if left empty"></div></div>
      <div class="op-form"><label for="opn-p">Preview text (optional)</label><div class="op-in"><input id="opn-p" name="preheader" maxlength="200" value="${esc(n.preheader)}" placeholder="One line shown next to the subject in inboxes"></div></div>
      <div class="op-form"><label for="opn-b">Message</label><div class="op-in"><textarea id="opn-b" name="body" rows="14" maxlength="20000" required placeholder="Write the newsletter here.">${esc(n.body)}</textarea></div>
        <p class="opn-help">Leave a blank line between paragraphs. <code>## Heading</code> for a subheading, <code>- item</code> lines for a tick list, <code>**bold**</code>, <code>[text](https://…)</code> for a link, and a line with only <code>[Button text](https://…)</code> for a button.</p></div>
      <div class="opn-step${tested ? ' ok' : ''}" data-opnstep>${di(tested ? 'checkc' : 'info', 16)}<span>${tested ? `<b>Test sent</b> to ${esc(n.test_sent_to || 'you')} ${age(n.test_sent_at)}. Check it looks right, then send it to everyone.` : '<b>Send yourself a test first.</b> It goes to your own email, so you can check it before anyone else sees it. Editing the issue means testing again.'}</span></div>
      <p class="op-err" data-opnerr role="alert" hidden></p>
      <div class="opn-acts"><button class="b b-line b-sm" type="submit">Save draft</button><button class="b b-line b-sm" type="button" data-opn="test">Send me a test</button><span class="sp"></span><button class="b b-line b-sm" type="button" data-opn="del">Delete</button><button class="b b-blue b-sm" type="button" data-opn="send"${tested && s.active ? '' : ' disabled'}>${s.active ? `Send to ${N(s.active)} subscriber${s.active === 1 ? '' : 's'}` : 'No subscribers yet'}</button></div>
    </form><div class="opn-pv" data-opnpv>${preview(n)}</div></div>`);
}

const pv = (fn) => () => { css(); return view('newsletter', fn); };
FLOW_ROUTES.unshift(
  [/^\/dashboard\/ops\/newsletter\/?$/, pv(list), 'more'],
  [/^\/dashboard\/ops\/newsletter\/([0-9a-f-]{36})\/?$/, (id) => pv(() => editor(id))(), 'more'],
);

// ---------- Events ----------
const onN = () => /\/dashboard\/ops\/newsletter\b/.test(location.pathname);
const fields = (fm) => ({ subject: fm.subject.value.trim(), title: fm.title.value.trim(), preheader: fm.preheader.value.trim(), body: fm.body.value.replace(/\s+$/, '') });
const err = (m) => { const e = $('[data-opnerr]'); if (e) { e.textContent = m; e.hidden = !m; } };
const dirty = (fm) => { const n = W.opnCur || {}, f = fields(fm); return ['subject', 'title', 'preheader', 'body'].some((k) => (n[k] || '').replace(/\s+$/, '') !== f[k]); };
async function save(fm) {
  if (!dirty(fm)) return W.opnCur;
  const { data, error } = await sb.from('enc_newsletters').update(fields(fm)).eq('id', fm.dataset.opnform).select('*').single();
  if (error) throw error;
  W.opnCur = data; return data;
}

document.addEventListener('input', (e) => {
  const fm = e.target.closest?.('form[data-opnform]'); if (!fm || !onN()) return;
  const p = $('[data-opnpv]'); if (p) p.innerHTML = preview(fields(fm));
  if (dirty(fm)) {
    const st = $('[data-opnstep]'); if (st && W.opnCur?.test_sent_at) { st.className = 'opn-step'; st.innerHTML = `${di('info', 16)}<span><b>You’ve changed the issue.</b> Save it and send yourself a new test before sending it to everyone.</span>`; }
    const sb_ = $('[data-opn="send"]'); if (sb_) sb_.disabled = true;
  }
});
document.addEventListener('submit', async (e) => {
  const fm = e.target; if (!fm.matches?.('form[data-opnform]')) return;
  e.preventDefault(); err('');
  const btn = $('button[type=submit]', fm); btn.disabled = true;
  try { await save(fm); C().toast('Draft saved.'); C().render?.(); } catch (er) { btn.disabled = false; err(`Couldn’t save, ${friendly(er)}`); }
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-opn]'); if (!b || !onN()) return;
  const a = b.dataset.opn, fm = $('form[data-opnform]');
  if (a === 'new') {
    b.disabled = true;
    const { data, error } = await sb.from('enc_newsletters').insert({ subject: '' }).select('id').single();
    if (error) { b.disabled = false; return C().toast(friendly(error)); }
    return C().go(`${B()}newsletter/${data.id}/`);
  }
  if (!fm) return;
  err('');
  if (a === 'del') {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Delete this draft?'; return; }
    b.disabled = true;
    const { error } = await sb.from('enc_newsletters').delete().eq('id', fm.dataset.opnform);
    if (error) { b.disabled = false; return err(friendly(error)); }
    C().toast('Draft deleted.'); return C().go(`${B()}newsletter/`);
  }
  if (a === 'test' || a === 'send') {
    const f = fields(fm);
    if (!f.subject) return err('Add a subject first.');
    if (!f.body.trim()) return err('Write the message first.');
    if (a === 'send' && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `${b.textContent.replace(/^Send/, 'Yes, send')} now`; return; }
    b.disabled = true;
    try {
      const n = await save(fm);
      const { data, error } = await sb.rpc('enc_newsletter_send', { p_id: n.id, p_test: a === 'test' });
      if (error) throw error;
      if (a === 'test') {
        C().toast(`Test sent to ${data?.to || 'your email'}.`);
        // The email function stamps the test a moment later; refresh so "Send to everyone" switches on.
        setTimeout(() => C().render?.(), 2500);
      } else {
        await audit(`Sent the newsletter “${n.subject}” to ${data?.recipients ?? ''} subscribers`);
        C().toast('Sending now. It goes out from Queen over the next few minutes.'); C().render?.();
      }
    } catch (er) { b.disabled = false; delete b.dataset.sure; err(friendly(er)); }
  }
});
