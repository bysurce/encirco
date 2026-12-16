// Flow 05 · Trademark registration (Figma T1–T8) and its AI path (AI-T1…AI-T6).
// Encirco's trademark agent runs the availability search after payment, files at the Trademarks Registry and records
// the application number (registry_ref), the registration number (rc_number) and each Registry letter as filing events.
// Nothing here claims a search, a filing or a journal entry that staff haven't recorded.
import { kit, registerFlow } from './flows.js';
import { ai } from './f-ai.js';
import { CLASSES, SUGGEST } from './f-tm-data.js';

const { di, money, dmy, dlong, title, top, ph, field, inp, sel, foot, stepHref, msg, saveDraft, loadFiling, paint, W, esc, sb, friendly, spin, payMethods, ensureDraft, openSheet, closeSheet } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const SLUG = 'trademark';
const cls = (n) => CLASSES.find(([x]) => x === Number(n));
const TYPES = [['word', 'Word mark', 'The name only', 'Recommended', 'edit'], ['logo', 'Logo mark', 'Your design', '', 'eye'], ['combined', 'Combined', 'Name + logo', '', 'file']];
const typeName = (k) => TYPES.find(([x]) => x === k)?.[1] || 'Word mark';
const markOf = (st) => (st.d.mark || '').trim();
const shortMark = (st) => markOf(st) || 'New mark';
const classesOf = (st) => (st.d.classes || []).map(Number).filter((n) => cls(n)).sort((a, b) => a - b);
const docOf = (st, k) => st.docs.filter((x) => x.kind === k).pop();
const POPULAR = [25, 30, 3, 9, 29, 32, 35, 43, 41, 42, 39, 44]; // most-filed classes, shown first when we can't suggest
const vat = (n) => Math.round(n * 1.075) - n;

// Price follows the classes picked (server computes the same in enc_trademark_total)
function priceOf(st) {
  const n = Math.max(1, classesOf(st).length || (st.f.status === 'draft' && !st.f.id ? suggestion(st)?.classes.length || 2 : 1));
  const per = st.d.mark_type === 'combined' ? 40000 : 20000;
  const sub = per * n + 7500 + 25000;
  return {
    lines: [[`Trademark filing — ${n} class${n === 1 ? '' : 'es'}`, per * n], ['Availability search', 7500], ['Agent fee', 25000], ['VAT (7.5%)', vat(sub)]],
    total: sub + vat(sub),
  };
}

// Activity → suggested classes
function suggestion(st) {
  const D = C().D;
  const biz = D.businesses?.find((b) => b.id === st.f.business_id) || D.biz;
  const text = `${st.d.prompt || ''} ${biz?.industry || ''} ${biz?.name || ''} ${st.d.activity || ''}`;
  const m = SUGGEST.find(([r]) => r.test(text));
  return m ? { what: m[1], classes: m[2], why: m[3], extra: m[4] } : null;
}

// Mark preview (dark tile, as in the Trademarks Journal)
function markTile(st, size = 28) {
  const logo = st.logoUrl;
  const t = st.d.mark_type || 'word';
  const word = t !== 'logo' || !logo;
  return `<span class="tm-mark" style="display:inline-flex;align-items:center;gap:10px;flex:none;padding:12px 16px;border-radius:10px;background:#262626;color:#fff">${t !== 'word' && logo ? `<img src="${esc(logo)}" alt="" style="height:${size + 4}px;max-width:${size * 3}px;object-fit:contain;border-radius:4px;background:#fff">` : `<i style="width:${size}px;height:${size}px;border-radius:50%;background:#f59e0b;flex:none"></i>`}${word ? `<b style="font-size:${size}px;line-height:${Math.round(size * 1.18)}px;font-weight:500;white-space:nowrap">${esc(markOf(st) || 'Your mark')}</b>` : ''}</span>`;
}
async function logoUrl(st) {
  const d = docOf(st, 'logo');
  if (!d || st.logoPath === d.path) return;
  st.logoPath = d.path;
  const { data } = await sb.storage.from('enc-vault').createSignedUrl(d.path, 3600);
  st.logoUrl = data?.signedUrl || null;
  if (W.cur === st && st.logoUrl) { if (/\/dashboard\/t\//.test(location.pathname)) ai.paint(); else if (!document.activeElement?.matches?.('input, textarea')) paint(st.step); }
}

// Encirco's pre-screen: the checks we can run before the paid register search
const GENERIC = ['best', 'quality', 'premium', 'original', 'fresh', 'delicious', 'tasty', 'pure', 'natural', 'super', 'top', 'royal', 'golden', 'classic', 'global', 'international', 'limited', 'ltd', 'enterprise', 'enterprises', 'ventures', 'services', 'company', 'group', 'store', 'shop', 'bread', 'cake', 'cakes', 'food', 'foods', 'kitchen', 'fashion', 'tech', 'app', 'pay', 'bank'];
const GEO = ['nigeria', 'nigerian', 'lagos', 'abuja', 'kano', 'ibadan', 'africa', 'african', 'naija', 'eko'];
function prescreen(st) {
  const m = markOf(st), words = m.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const rows = [];
  rows.push([words.length && words.length <= 6 && m.length <= 60 ? 'ok' : 'bad', 'Length and characters', words.length > 6 ? 'Short marks are stronger and cheaper to defend' : 'Fine for the register']);
  const gen = words.length && words.every((w) => GENERIC.includes(w));
  rows.push([gen ? 'bad' : words.some((w) => GENERIC.includes(w)) ? 'warn' : 'ok', 'Distinctiveness', gen ? 'Only common words — the examiner will likely refuse it' : words.some((w) => GENERIC.includes(w)) ? `“${words.find((w) => GENERIC.includes(w))}” is descriptive; the rest of the mark must carry it` : 'No purely descriptive words found']);
  const geo = words.find((w) => GEO.includes(w));
  rows.push([geo ? 'warn' : 'ok', 'Place names', geo ? `“${title(geo)}” is a place name — the Registry may ask you to disclaim it` : 'None found']);
  return rows;
}
const RISK = { low: ['Low risk', 'var(--grbg)', 'var(--gr)', 1], medium: ['Medium risk', 'var(--ambg)', 'var(--am)', 3], high: ['High risk', 'var(--rdbg)', 'var(--rd)', 5] };
const meter = (lvl, w = 90) => `<span style="display:flex;gap:4px" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => `<i style="width:${w}px;max-width:16%;height:6px;border-radius:3px;background:${i <= (RISK[lvl]?.[3] || 0) ? RISK[lvl][2] : 'var(--cd)'}"></i>`).join('')}</span>`;
const simColor = (s) => (/high/i.test(s) ? 'var(--rd)' : /med/i.test(s) ? 'var(--am)' : 'var(--gr)');

// ---------- T1 · Your mark ----------
function markView(st) {
  logoUrl(st);
  const d = st.d, t = d.mark_type || 'word';
  const logo = docOf(st, 'logo');
  return { html: `<div class="wz-head"><h1>What do you want to protect?</h1><p>A word mark protects the name in any font. A logo mark protects the design. Combined marks protect both together.</p></div>
  <div class="opt-list" role="radiogroup" aria-label="Type of mark" style="flex-direction:row;flex-wrap:wrap">${TYPES.map(([k, n, s, pr, icon]) => `<label class="opt" style="flex:1 1 150px"><input type="radio" name="mark_type" value="${k}"${t === k ? ' checked' : ''} data-tm="type"><span class="top"><span class="dk-tile" style="width:32px;height:32px">${di(icon, 16)}</span><span class="ck">${di('check', 11)}</span></span><b>${n}</b><p>${s}</p><span class="pr">${pr || '&nbsp;'}</span></label>`).join('')}</div>
  <div class="dk-card">
    ${field(t === 'logo' ? 'Name on the logo (for our records)' : 'Mark', inp('mark', d.mark, `required maxlength="60" autocomplete="off" placeholder="e.g. Bakehouse"${st.isNew ? ' autofocus' : ''} data-tm="markin"`), '<p class="dk-hint">Exactly as you want it registered. Avoid generic words like “bread”.</p>')}
    ${field(`Upload logo${t === 'word' ? ' (optional)' : ''}`, logo ? `<div class="up-row"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>${esc(logo.name)}</b><small>${Math.max(1, Math.round((logo.size_bytes || 0) / 1024))} KB · ${logo.verified ? 'Checked by Encirco' : 'Uploaded'}</small></span><button class="dk-icb" type="button" data-tm="dellogo" data-doc="${logo.id}" aria-label="Remove logo">${di('trash', 18)}</button></div>`
      : `<label class="dk-in" style="cursor:pointer;color:var(--f)">${di('upload', 16)}<span style="flex:1">SVG, PNG or JPG — black on white works best</span><input type="file" accept="image/svg+xml,image/png,image/jpeg" data-tmup="logo" aria-label="Upload logo" style="position:absolute;opacity:0;width:1px;height:1px"${st.isNew ? ' disabled' : ''}></label>${st.isNew ? '<p class="dk-hint">You can add the logo once you continue.</p>' : ''}`)}
    <div style="display:flex;align-items:center;gap:16px;padding:16px;border-radius:10px;background:var(--mu2);flex-wrap:wrap" data-tmpv>${markTile(st)}<span style="flex:1;min-width:160px;font-size:14px;line-height:20px;color:var(--m)">This is how your mark appears in the Trademarks Journal.</span></div>
  </div>
  <div class="wz-foot"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Continue</button></div>` };
}
function markCollect(st, fd) {
  const m = String(fd.get('mark') || '').replace(/\s+/g, ' ').trim();
  const t = fd.get('mark_type') || st.d.mark_type || 'word';
  if (m.length < 2) return msg('Enter the mark you want to protect.');
  if (!/^[\p{L}\p{N}&'.!\- ]+$/u.test(m)) return msg('Use letters, numbers and simple punctuation only.');
  if (t !== 'word' && !docOf(st, 'logo') && !st.isNew) return msg('Upload your logo, or choose a word mark.');
  st.d.mark = m; st.d.mark_type = t;
  return true;
}

// ---------- T2 · Classes (+ T7 detail sheet) ----------
function classCard(st, n, chosen) {
  const [, name, ex] = cls(n);
  const on = chosen.includes(n);
  return `<div class="tm-cls" data-tmc="${n}" data-q="${esc(`${n} ${name} ${ex} ${cls(n)[3]}`.toLowerCase())}" style="display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:10px;border:1px solid ${on ? 'var(--bl)' : 'var(--ln)'};background:${on ? 'var(--blbg)' : 'var(--cd)'};cursor:pointer" role="button" tabindex="0" data-tm="detail" data-n="${n}" aria-label="Class ${n}, ${esc(name)} — details">
    <span style="display:flex;align-items:flex-start;gap:8px"><span class="tag" style="flex:none;height:22px;padding:0 6px;border-radius:4px;background:var(--mu);font:12px/22px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--m)">Class ${n}</span><b style="flex:1;font-size:15px;line-height:22px;font-weight:500">${esc(name)}</b><input type="checkbox" data-tm="pick" data-n="${n}"${on ? ' checked' : ''} aria-label="Protect in Class ${n}" style="width:16px;height:16px;margin:3px 0 0;accent-color:var(--bl)"></span>
    <small style="font-size:14px;line-height:20px;color:var(--m)">${esc(ex)}</small></div>`;
}
function classesView(st) {
  const sg = suggestion(st);
  const chosen = classesOf(st);
  const tab = W.tmTab || (chosen[0] > 34 ? 'services' : 'goods');
  const inTab = (n) => (tab === 'goods' ? n <= 34 : n >= 35);
  const all = W.tmAll;
  const first = [...new Set([...chosen, ...(sg?.classes || []), ...(sg?.extra ? [sg.extra] : []), ...POPULAR])];
  const shown = all ? CLASSES.map(([n]) => n).filter(inTab) : [...first.filter(inTab), ...CLASSES.map(([n]) => n).filter((n) => inTab(n) && !first.includes(n))].slice(0, 6);
  const total = CLASSES.filter(([n]) => inTab(n)).length;
  const tabBtn = (k, t) => `<button type="button" role="tab" aria-selected="${tab === k}" data-tm="tab" data-t="${k}" style="height:30px;padding:0 12px;border:0;border-radius:6px;font:inherit;font-size:14px;cursor:pointer;background:${tab === k ? 'var(--mu)' : 'none'};color:${tab === k ? 'var(--k)' : 'var(--m)'}">${t}</button>`;
  return { html: `<div class="wz-head"><h1>Choose classes</h1><p>You’re protected only in the classes you pick. Encirco suggests classes from your business activity.</p></div>
  ${sg ? `<div class="dk-co">${di('spark', 16)}<span class="t"><b>Suggested for ${esc(sg.what)}</b><p>${esc(sg.why)}</p></span></div>` : ''}
  <div class="dk-in">${di('search', 16)}<input type="search" data-tmq placeholder="Search 45 classes — e.g. “cakes”, “delivery”" aria-label="Search classes" autocomplete="off"></div>
  <div role="tablist" style="display:flex;gap:4px">${tabBtn('goods', 'Goods (1–34)')}${tabBtn('services', 'Services (35–45)')}</div>
  <div data-tmgrid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px">${shown.map((n) => classCard(st, n, chosen)).join('')}</div>
  <div data-tmhits hidden style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px"></div>
  ${all ? '' : `<button class="b b-ghost b-sm" type="button" data-tm="all" style="align-self:flex-start">Show all ${total} ${tab} classes</button>`}
  ${foot(st, chosen.length ? `Continue with ${chosen.length} class${chosen.length === 1 ? '' : 'es'}` : 'Continue', { disabled: !chosen.length })}` };
}
function classSheet(st, n) {
  const [, name, , heading] = cls(n);
  const on = classesOf(st).includes(n);
  const items = heading.replace(/\.$/, '').split(/;\s*/).map((s) => s.replace(/^\w/, (c) => c.toUpperCase()));
  const sg = suggestion(st);
  const others = (sg?.classes || []).concat(sg?.extra || []).filter((x) => x && x !== n).slice(0, 2);
  return `<form class="dk-sheet" data-tmsheet="${n}" novalidate>
    <div class="h"><span class="tag" style="height:22px;padding:0 6px;border-radius:4px;background:var(--mu);font:12px/22px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--m)">Class ${n}</span><h2 id="dk-sheet-h" style="flex:1">${esc(name)}</h2><button class="dk-icb" type="button" data-w="closesheet" aria-label="Close">${di('close', 20)}</button></div>
    <p style="margin:0;font-size:15px;line-height:22px;color:var(--m)">${esc(heading)}</p>
    <b style="font-size:15px;line-height:22px;font-weight:500">Covers${markOf(st) ? ` for ${esc(markOf(st))}` : ''}</b>
    ${items.map((t) => `<span style="display:flex;gap:8px;font-size:15px;line-height:22px">${di('check', 16, 'dk-green')}${esc(t)}</span>`).join('')}
    ${others.length ? `<b style="font-size:15px;line-height:22px;font-weight:500">Not covered</b>${others.map((x) => `<span style="display:flex;gap:8px;font-size:15px;line-height:22px;color:var(--m)">${di('close', 16)}${esc(cls(x)[2].split(',')[0])} — that’s Class ${x}</span>`).join('')}` : ''}
    <span style="flex:1"></span>
    <div class="ft"><button class="b ${on ? 'b-line' : 'b-dark'}" type="button" data-tm="sheetpick" data-n="${n}" style="flex:1;justify-content:center">${on ? `Remove Class ${n}` : `Add Class ${n}`}</button></div>
  </form>`;
}

// ---------- T3 · Availability ----------
function searchView(st) {
  const s = st.d.search;
  const rows = prescreen(st);
  const cl = classesOf(st);
  const clTxt = cl.length === 1 ? `Class ${cl[0]}` : `Class ${cl.slice(0, -1).join(', ')} and ${cl.at(-1)}`;
  const risk = s?.risk && RISK[s.risk];
  return { html: `<div class="wz-head"><h1>Availability search</h1><p>${s ? `We searched the Nigerian Trademarks Register and pending applications for marks like “${esc(markOf(st))}”.` : `Encirco’s agent searches the Nigerian Trademarks Register and pending applications for marks like “${esc(markOf(st))}” before anything is filed.`}</p></div>
  ${risk ? `<div style="display:flex;flex-direction:column;gap:12px;padding:18px 20px;border-radius:12px;background:${risk[1]}"><b style="display:flex;align-items:center;gap:10px;font-size:16px;line-height:24px;font-weight:500">${di('shield', 18)}${risk[0]} in ${clTxt}</b>${meter(s.risk)}<p style="margin:0;font-size:15px;line-height:22px;color:var(--m)">${esc(s.note || '')}</p></div>
    ${s.rows?.length ? `<div class="dk-card" style="padding:0;gap:0;overflow-x:auto"><table class="tm-res" style="width:100%;border-collapse:collapse;font-size:14px;line-height:20px"><thead><tr style="background:var(--mu2);color:var(--m)">${['Mark', 'Owner', 'Class', 'Status', 'Similarity'].map((h) => `<th style="text-align:left;font-weight:500;padding:10px 14px">${h}</th>`).join('')}</tr></thead><tbody>${s.rows.map(([mk, ow, c, stt, sim]) => `<tr style="border-top:1px solid var(--ln2)"><td style="padding:11px 14px">${esc(mk)}</td><td style="padding:11px 14px;color:var(--m)">${esc(ow)}</td><td style="padding:11px 14px">${esc(c)}</td><td style="padding:11px 14px;color:${/expired|abandon/i.test(stt) ? 'var(--f)' : 'var(--k)'}">${esc(stt)}</td><td style="padding:11px 14px;color:${simColor(sim)}">${esc(sim)}</td></tr>`).join('')}</tbody></table></div>` : ''}`
    : `<div style="display:flex;flex-direction:column;gap:12px;padding:18px 20px;border-radius:12px;background:var(--blbg)"><b style="display:flex;align-items:center;gap:10px;font-size:16px;line-height:24px;font-weight:500">${di('shield', 18, 'dk-blue')}The full search runs first, after payment</b><p style="margin:0;font-size:15px;line-height:22px;color:var(--m)">If it finds a conflicting mark in ${clTxt}, we stop before filing and you choose: change the mark, drop a class, or get the filing fee back.</p></div>
    <div class="dk-card" style="gap:4px"><b style="font-size:15px;line-height:22px;font-weight:500;padding-bottom:4px">Encirco pre-screen</b><div class="nc-rows">${rows.map(([s2, t, sub]) => `<div class="nc-row">${di(s2 === 'ok' ? 'checkc' : 'alert', 18, s2 === 'ok' ? 'ok' : 'bad')}<span>${esc(t)}</span><small>${esc(sub)}</small></div>`).join('')}
      <div class="nc-row">${di('clock', 18, 'wait')}<span>Register and pending applications</span><small>Searched by Encirco’s agent · report saved to Vault</small></div></div></div>`}
  ${foot(st)}` };
}

// ---------- T4 · Owner ----------
function ownerView(st) {
  const D = C().D, o = st.d.owner || {};
  const biz = D.businesses?.find((b) => b.id === st.f.business_id) || D.biz;
  const kind = o.kind || (biz ? 'business' : 'person');
  const opt = (k, n, s, icon) => `<label class="opt"><input type="radio" name="kind" value="${k}"${kind === k ? ' checked' : ''}><span class="top"><span class="dk-tile" style="width:32px;height:32px">${di(icon, 16)}</span><span class="ck">${di('check', 11)}</span></span><b>${esc(n)}</b><p>${esc(s)}</p></label>`;
  const poa = docOf(st, 'poa');
  return { html: `<div class="wz-head"><h1>Who will own the trademark?</h1><p>The owner can license or sell the mark later. Encirco files as your trademark agent.</p></div>
  <div class="opt-list" role="radiogroup" aria-label="Owner">
    ${biz ? opt('business', title(biz.name), `${biz.rc_number ? `RC ${String(biz.rc_number).replace(/^rc\s?/i, '')} · ` : ''}from your workspace`, 'building') : ''}
    ${opt('person', `${D.profile.full_name || 'You'} (individual)`, biz ? 'Own it personally and license to the company' : 'Own it personally', 'users')}
  </div>
  <div class="dk-card">
    ${field('Owner address for service', inp('address', o.address || biz?.address || '', 'required maxlength="200" autocomplete="street-address" placeholder="Street, city, state"'))}
    <div class="dk-row2">${field('Nationality / incorporation', sel('country', o.country || 'Nigeria', ['Nigeria', 'Ghana', 'Kenya', 'South Africa', 'United Kingdom', 'United States', 'Other']))}${field('Agent', `<div class="dk-in" style="color:var(--m)"><input value="Encirco trademark agent" readonly aria-readonly="true" tabindex="-1" style="color:inherit"></div>`)}</div>
    ${poa ? `<div class="up-row"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>${esc(poa.name)}</b><small>${Math.max(1, Math.round((poa.size_bytes || 0) / 1024))} KB · ${poa.verified ? 'Verified by Encirco' : 'Uploaded · Encirco checks it'}</small></span>${poa.verified ? di('checkc', 18, 'dk-green') : ''}<button class="dk-icb" type="button" data-tm="delpoa" data-doc="${poa.id}" aria-label="Remove power of attorney">${di('trash', 18)}</button></div>`
      : `<label class="up-row drop"><span class="dk-tile">${di('upload', 18)}</span><span class="t"><b>Signed power of attorney (optional)</b><small>If you don’t have one, Encirco prepares it for you to sign after payment</small></span><span class="b b-line b-sm">Browse</span><input type="file" accept="application/pdf,image/png,image/jpeg" data-tmup="poa" aria-label="Upload power of attorney"></label>`}
  </div>
  ${foot(st)}` };
}
function ownerCollect(st, fd) {
  const D = C().D;
  const biz = D.businesses?.find((b) => b.id === st.f.business_id) || D.biz;
  const kind = fd.get('kind') || (biz ? 'business' : 'person');
  const address = String(fd.get('address') || '').trim();
  if (address.length < 8) return msg('Enter the owner’s address for service.');
  st.d.owner = { kind, name: kind === 'business' && biz ? biz.name : D.profile.full_name || '', rc: kind === 'business' ? biz?.rc_number || '' : '', address, country: fd.get('country') || 'Nigeria' };
  return true;
}

// ---------- T5 · Review & pay ----------
function reviewView(st) {
  logoUrl(st);
  const d = st.d, o = d.owner || {}, ps = st.f.payment_status;
  const cl = classesOf(st);
  const pr = priceOf(st);
  const missing = [];
  if (!markOf(st)) missing.push(['name', 'Your mark']);
  if (!cl.length) missing.push(['classes', 'Classes']);
  if (!o.address) missing.push(['owner', 'Owner']);
  return { html: `<div class="wz-head"><h1>Review and pay</h1><p>Encirco’s agent runs the search and files within 24 hours of payment. You’ll get the Registry’s acknowledgement letter with your application number.</p></div>
  ${missing.length ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>A few things are missing</b><p>${missing.map(([k, n]) => `<a href="${stepHref(st, k)}" data-link>${n}</a>`).join(' · ')}</p></span></div>` : ''}
  <div class="rv-card" style="gap:12px;padding:20px"><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">${markTile(st, 24)}<span style="display:flex;flex-direction:column;gap:4px"><b style="font-size:15px;line-height:22px;font-weight:500">${typeName(d.mark_type)} · ${esc(markOf(st) || '—')}</b><small style="font-size:14px;line-height:20px;color:var(--m)">Owner: ${esc(o.name ? title(o.name) : '—')}</small></span></div></div>
  <div class="rv-card"><div class="h"><span>Classes</span><a href="${stepHref(st, 'classes')}" data-link>Edit</a></div>${cl.map((n) => `<div class="dk-kv"><span>Class ${n}</span><span>${esc(cls(n)[2])}</span></div>`).join('') || '<div class="dk-kv"><span>None yet</span><span></span></div>'}</div>
  <div class="rv-card"><div class="h"><span>Filing</span><a href="${stepHref(st, 'owner')}" data-link>Edit</a></div><div class="dk-kv"><span>Agent</span><span>Encirco trademark agent</span></div><div class="dk-kv"><span>Search result</span><span>${d.search?.risk ? `${RISK[d.search.risk][0]} · report saved to Vault` : 'Runs first after payment · report saved to Vault'}</span></div></div>
  ${ps === 'unpaid' ? `<div class="rv-card"><div class="h"><span>Pay with</span></div>${payMethods(st)}<p class="dk-hint" style="margin:0">Card and transfer payments aren’t automatic yet: we send a secure link or account details, then confirm when it lands.</p></div>`
    : `<div class="pm-list"><div class="pm"><span class="dk-tile">${di(ps === 'paid' ? 'checkc' : 'clock', 18)}</span><span class="t"><b>${ps === 'paid' ? `Paid ${money(st.f.amount_ngn || pr.total)}` : `Payment requested · ${money(st.f.amount_ngn || pr.total)}`}</b><small>${ps === 'paid' ? 'Confirmed' : `By ${esc(st.f.payment_method || 'transfer')} · Encirco confirms it by email`}</small></span></div></div>`}
  <div class="wz-foot"><a class="b b-line" href="${stepHref(st, 'owner')}" data-link>${di('arrowl', 16)}Back</a><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit" data-w-sub="pay"${missing.length ? ' disabled' : ''}>${ps === 'unpaid' ? `Pay ${money(pr.total)}` : 'Submit to Encirco'}</button></div>` };
}
async function submitAndPay(st, method) {
  if (st.f.payment_status === 'unpaid') {
    st.d.pay_method = method || 'transfer'; await saveDraft(st);
    const { error } = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: st.d.pay_method }); if (error) throw error;
  }
  const { error } = await sb.rpc('enc_submit_filing', { p_filing: st.f.id }); if (error) throw error;
  W.cur = await loadFiling(st.f.id, true);
  const row = C().D.filings.find((x) => x.id === st.f.id); if (row) row.status = 'submitted';
}

// ---------- T6 journey · T8 certificate ----------
const evOf = (st, ...k) => st.ev.filter((e) => k.includes(e.kind)).pop();
const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function stage(st) {
  const f = st.f;
  const pub = evOf(st, 'published');
  const oppEnd = pub ? new Date(new Date(pub.created_at).getTime() + 61 * 864e5) : null;
  return { pub, oppEnd, filed: evOf(st, 'filed') || (f.registry_ref ? { created_at: f.submitted_at || f.updated_at } : null), form: evOf(st, 'formalities'), exam: evOf(st, 'examined', 'accepted'), search: evOf(st, 'search') || (st.d.search?.risk ? { created_at: st.d.search.at || f.updated_at, detail: RISK[st.d.search.risk][0] } : null) };
}
function after(st) {
  const f = st.f;
  logoUrl(st);
  const crumbs = top([['Filings', C().BASE + 'filings/'], [`Trademark · ${shortMark(st)}`]], f.status === 'approved' ? '' : `<a class="dk-ask" href="${C().BASE}ask/" data-link>${di('spark', 15)}Ask Encirco</a>`);
  if (f.status === 'approved') return crumbs + ph('Trademark', C().BASE + 'filings/') + certificate(st);
  const s = stage(st), paid = f.payment_status === 'paid';
  const left = s.oppEnd ? Math.ceil((s.oppEnd - Date.now()) / 864e5) : 0;
  const q = f.status === 'query';
  const rows = [
    ...(paid ? [] : [['now', 'Payment requested', `Waiting for your ${f.payment_method || ''} payment to land`]]),
    [s.search ? 'done' : paid ? 'now' : 'todo', 'Availability search', s.search ? `${s.search.detail || 'Done'} · ${dmy(s.search.created_at)}` : 'Encirco’s agent searches the register first'],
    [s.filed ? 'done' : s.search ? 'now' : 'todo', 'Filed', s.filed ? `Acknowledgement letter received · ${dmy(s.filed.created_at)}` : 'Within 24 hours of a clear search'],
    [s.form ? 'done' : s.filed ? 'now' : 'todo', 'Formalities check', s.form ? `${s.form.detail || 'Registry confirmed the application is complete'} · ${dmy(s.form.created_at)}` : 'Registry checks the application is complete'],
    [q ? 'bad' : s.exam ? 'done' : s.form ? 'now' : 'todo', q ? 'Examiner objection' : 'Examination', q ? 'Needs your answer below' : s.exam ? `${s.exam.detail || 'Accepted without objection'} · ${dmy(s.exam.created_at)}` : 'An examiner reviews the mark'],
    [s.pub ? 'done' : s.exam ? 'now' : 'todo', 'Published in Trademarks Journal', s.pub ? `${s.pub.detail ? s.pub.detail + ' · ' : ''}${short(s.pub.created_at)}` : 'Anyone can then object for 2 months'],
    [s.pub ? (left > 0 ? 'now' : 'done') : 'todo', 'Opposition period', s.pub ? (left > 0 ? `Anyone can object until ${short(s.oppEnd)} — ${left} day${left === 1 ? '' : 's'} left` : `Ended ${short(s.oppEnd)}`) : '2 months after publication'],
    ['todo', 'Registration certificate', 'Issued after the opposition period'],
  ];
  const ic = { done: 'checkc', now: 'spinner', todo: 'checkc', bad: 'alert' };
  const pill = q ? `<span class="pl a">${di('alert', 14)}Examiner objection</span>` : s.pub ? `<span class="pl p">${di('file', 14)}Published in journal</span>` : s.filed ? `<span class="pl b">${di('clock', 14)}With the Registry</span>` : `<span class="pl b">${di('clock', 14)}With Encirco</span>`;
  const journals = st.ev.filter((e) => e.kind === 'journal' || e.kind === 'conflict').slice(-4).reverse();
  const letters = st.docs.filter((x) => !['logo', 'poa', 'evidence'].includes(x.kind));
  return `${crumbs}${ph('Trademark', C().BASE + 'filings/')}<div class="cert-wrap" style="width:932px">
  <div style="display:flex;flex-direction:column;align-items:flex-start;gap:16px;flex:1 1 520px;min-width:0">${pill}
    <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">${markTile(st, 24)}<span style="display:flex;flex-direction:column;gap:4px;min-width:0"><h1 style="margin:0;font-size:28px;line-height:36px;font-weight:500">${esc(markOf(st))}</h1><span style="font-size:15px;line-height:22px;color:var(--m)">${f.registry_ref ? `Application ${esc(f.registry_ref)}` : `Ref ENC-${f.id.slice(0, 8).toUpperCase()}`} · Class${classesOf(st).length === 1 ? '' : 'es'} ${classesOf(st).join(', ')}</span></span></div>
    <div class="dk-card" style="gap:0;padding:8px 20px;align-self:stretch">${rows.map(([k, t, sub]) => `<div class="tl-r ${k}">${k === 'now' ? spin(18) : di(ic[k], 18)}<span class="t"><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>
    ${q ? `<form class="dk-card" data-answer style="gap:12px;padding:16px 20px;align-self:stretch"><b class="dk-h2">${di('message', 16)} ${esc(f.query_text || 'The examiner raised an objection')}</b><p class="dk-hint" style="margin:0">Tell us how you’ve used the mark (since when, where) — Encirco’s agent drafts the reply to the Registry.</p><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your answer"></textarea></div><div class="wz-foot" style="padding:0"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Send to Encirco</button></div></form>` : ''}
  </div>
  <div style="display:flex;flex-direction:column;gap:14px;flex:0 1 340px;min-width:0;width:100%">
    <div class="dk-card" style="gap:10px"><b style="font-size:15px;line-height:22px;font-weight:500">Opposition watch</b><p style="margin:0;font-size:14px;line-height:20px;color:var(--m)">Encirco checks every new journal issue for marks that could conflict with yours.</p>
      ${journals.length ? journals.map((e) => `<span style="display:flex;align-items:center;gap:8px;font-size:14px;line-height:20px">${di(e.kind === 'conflict' ? 'alert' : 'checkc', 16, e.kind === 'conflict' ? 'dk-amber' : 'dk-green')}<span style="flex:1;min-width:0">${esc(e.title)}</span><small style="color:var(--m)">${esc(e.detail || '')}</small></span>`).join('') : `<span style="display:flex;align-items:center;gap:8px;font-size:14px;line-height:20px;color:var(--m)">${di('clock', 16)}Starts when your mark is published</span>`}</div>
    <div class="dk-card" style="gap:4px;padding:8px">${letters.length ? letters.map((x) => `<button class="cert-file" type="button" data-w="opendoc" data-path="${esc(x.path || '')}" style="border:0">${di('file', 16)}<span>${esc(x.name)}</span>${di('download', 16)}</button>`).join('') : `<span style="display:flex;align-items:center;gap:10px;padding:8px;font-size:14px;line-height:20px;color:var(--m)">${di('file', 16)}Registry letters appear here as they arrive</span>`}</div>
    <div class="dk-co">${di('calendar', 16)}<span class="t"><b>Renewal reminders</b><p>Trademarks last 7 years in Nigeria, then renew every 14. We’ll remind you well before each deadline.</p></span></div>
  </div></div>`;
}
function certificate(st) {
  const f = st.f, o = st.d.owner || {};
  const s = stage(st);
  const when = evOf(st, 'approved')?.created_at || f.updated_at;
  const from = s.filed?.created_at || f.submitted_at || when;
  const until = new Date(new Date(from).getTime()); until.setFullYear(until.getFullYear() + 7);
  const no = f.rc_number || '';
  const cl = classesOf(st);
  const clTxt = cl.length === 1 ? `Class ${cl[0]}` : `Classes ${cl.slice(0, -1).join(', ')} and ${cl.at(-1)}`;
  const certs = st.docs.filter((x) => x.folder === 'Certificates');
  return `<div class="cert-wrap"><div class="cert-l"><span class="pl g">${di('checkc', 14)}Registered ®</span><h1>“${esc(markOf(st))}” is now a registered trademark</h1><p style="margin:0">${no ? `TM No. ${esc(no)} · ` : ''}${clTxt} · valid until ${short(until)}</p>
    <div class="dk-co">${di('spark', 16)}<span class="t"><b>You can now use ®</b><p>Add the ® symbol next to ${esc(markOf(st))} on packaging, signage and your website.</p></span></div>
    <div class="dk-card">${certs.length ? certs.map((x) => `<button class="cert-file" type="button" data-w="opendoc" data-path="${esc(x.path || '')}">${di('file', 18)}<span>${esc(x.name)}</span>${di('download', 18)}</button>`).join('') : `<div class="cert-file" style="color:var(--m)">${di('file', 18)}<span>Trademark certificate.pdf</span><small style="font-size:12px">Arriving soon</small></div>`}</div></div>
  <div class="cert" aria-label="Certificate summary" style="min-height:600px;box-shadow:0 10px 30px rgba(0,0,0,.08)"><span class="a" style="line-height:16px">FEDERAL MINISTRY OF INDUSTRY, TRADE AND INVESTMENT</span><span class="b" style="line-height:16px">Trade Marks Act, Cap T13 LFN 2004</span><span class="c" style="font-size:24px;line-height:28px">Certificate of Registration of Trade Mark</span><span class="gap" style="height:16px"></span>${markTile(st, 32)}<span class="gap" style="height:12px"></span><p class="f">Registered in the name of ${esc(String(o.name || C().D.biz?.name || '').toUpperCase())} in ${clTxt.replace(/^Classes/, 'Classes').replace(/, (\d+) and/, ', $1 and')}.</p><span class="gap2" style="height:30px"></span>${no ? `<span class="g">TM No. ${esc(no)}</span>` : ''}<p class="h">Abuja, ${dlong(when)}</p></div></div>`;
}

// ---------- Flow definition ----------
registerFlow({
  slug: SLUG, name: 'Trademark registration', crumb: (st) => `Trademark · ${shortMark(st)}`, suffix: '', help: 'A trademark agent replies in ~10 min',
  steps: [['name', 'Your mark'], ['classes', 'Classes'], ['search', 'Availability'], ['owner', 'Owner'], ['payment', 'Review & pay']],
  views: { name: markView, classes: classesView, search: searchView, owner: ownerView, payment: reviewView },
  collect: {
    classes: (st) => (classesOf(st).length ? true : msg('Pick at least one class.')),
    search: () => true,
    owner: ownerCollect,
  },
  state(st, k) {
    const d = st.d;
    if (k === 'name') { const pr = priceOf(st); st.f.filing_prices = { ...(st.f.filing_prices || kit.priceOf(SLUG)), lines: pr.lines, total_ngn: pr.total }; } // the wizard summary reads these
    switch (k) {
      case 'name': return markOf(st) ? 'done' : '';
      case 'classes': return classesOf(st).length ? 'done' : '';
      case 'search': return d.search?.risk === 'high' ? 'warn' : d.search_seen || d.search ? 'done' : '';
      case 'owner': return d.owner?.address ? 'done' : '';
      case 'payment': return st.f.payment_status !== 'unpaid' ? 'done' : '';
      default: return '';
    }
  },
  async submit(st, fd, form) {
    if (st.step === 'name') {
      if (!markCollect(st, fd)) return true;
      const btn = $('button[type=submit]', form); btn.disabled = true;
      try {
        await ensureDraft(st);
        const sg = suggestion(st);
        if (!st.d.classes?.length && sg) st.d.classes = [...sg.classes];
        await saveDraft(st);
        await sb.from('enc_filings').update({ title: `Trademark · ${markOf(st)}` }).eq('id', st.f.id);
        st.f.title = `Trademark · ${markOf(st)}`; const row = C().D.filings.find((x) => x.id === st.f.id); if (row) row.title = st.f.title;
      } catch (err) { btn.disabled = false; msg(friendly(err), form); return true; }
      if (st.d.mark_type !== 'word' && !docOf(st, 'logo')) { C().go(stepHref(st, 'name')); C().toast('Now upload your logo.'); return true; }
      C().go(stepHref(st, 'classes')); return true;
    }
    if (st.step === 'search') { st.d.search_seen = true; return false; }
    if (st.step === 'payment') {
      const btn = $('[data-w-sub=pay]', form); btn.disabled = true;
      const m = new FormData(form).get('pay');
      if (st.f.payment_status === 'unpaid' && !m) { btn.disabled = false; msg('Choose how to pay.', form); return true; }
      try { await submitAndPay(st, m); } catch (err) { btn.disabled = false; msg(friendly(err), form); return true; }
      paint(); C().drawSide?.(); C().toast('Submitted. Encirco’s agent runs the search once payment clears.');
      return true;
    }
    return false;
  },
  sumBtn(st, total) {
    if (st.f.payment_status !== 'unpaid') return undefined;
    if (st.step === 'payment') return `<button class="b b-blue b-full" type="button" data-w="paynow">Pay ${money(total)}</button>`;
    return `<button class="b b-soft b-full" type="button" data-w="paynow" style="color:var(--m)"${st.isNew ? ' disabled' : ''}>Pay ${money(total)}</button>`;
  },
  after,
});

// ---------- Uploads ----------
async function uploadDoc(st, file, kind) {
  if (file.size > 10485760) throw new Error('That file is over 10 MB.');
  const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' }[file.type]; if (!ext) throw new Error(kind === 'logo' ? 'Upload an SVG, PNG or JPG.' : 'Upload a PDF, JPG or PNG.');
  const path = `${C().D.user.id}/filings/${st.f.id}/${kind}-${Date.now()}.${ext}`;
  const up = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type }); if (up.error) throw up.error;
  const { data, error } = await sb.from('enc_documents').insert({ filing_id: st.f.id, business_id: st.f.business_id, folder: kind === 'logo' ? 'Brand' : 'Trademarks', name: file.name.slice(0, 200), path, size_bytes: file.size, mime: file.type, kind }).select('id, name, kind, person, size_bytes, mime, path, verified, folder, created_at').single();
  if (error) throw error;
  st.docs.push(data);
}
async function delDoc(st, id) {
  const doc = st.docs.find((x) => x.id === id); if (!doc) return;
  const { error } = await sb.from('enc_documents').delete().eq('id', doc.id); if (error) throw error;
  if (doc.path) await sb.storage.from('enc-vault').remove([doc.path]);
  st.docs = st.docs.filter((x) => x !== doc);
  if (doc.kind === 'logo') { st.logoUrl = null; st.logoPath = null; }
}

// ---------- Events (form) ----------
const on = () => W.cur?.f?.filing_slug === SLUG;
const onT = () => on() && /\/dashboard\/t\//.test(location.pathname);
const repaint = (step) => (onT() ? ai.paint() : paint(step));
function keepForm(st) {
  const m = $('[data-wform] [name=mark]'); if (m && m.value.trim()) st.d.mark = m.value.trim();
  const fm = $('[data-wform=owner]'); if (fm) { const fd = new FormData(fm); st.d.owner = { ...(st.d.owner || {}), kind: fd.get('kind') || st.d.owner?.kind, address: String(fd.get('address') || '').trim(), country: fd.get('country') || 'Nigeria' }; }
}
function toggleClass(st, n) {
  const c = classesOf(st);
  st.d.classes = c.includes(n) ? c.filter((x) => x !== n) : [...c, n].sort((a, b) => a - b);
  saveDraft(st).catch(() => {});
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-tm]');
  if (!b || !on()) return;
  const st = W.cur, a = b.dataset.tm;
  if (a === 'type') return;
  if (a === 'pick') { e.stopPropagation(); toggleClass(st, Number(b.dataset.n)); return repaint('classes'); }
  if (a === 'detail') { if (e.target.closest('input')) return; return openSheet(classSheet(st, Number(b.dataset.n))); }
  if (a === 'sheetpick') { toggleClass(st, Number(b.dataset.n)); closeSheet(); return repaint('classes'); }
  if (a === 'tab') { W.tmTab = b.dataset.t; W.tmAll = false; return paint('classes'); }
  if (a === 'all') { W.tmAll = true; return paint('classes'); }
  if (a === 'dellogo' || a === 'delpoa') { keepForm(st); try { await delDoc(st, b.dataset.doc); } catch (err) { return C().toast(friendly(err)); } return repaint(a === 'dellogo' ? 'name' : 'owner'); }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const c = e.target.closest?.('[data-tm=detail]');
  if (!c || e.target !== c || !on()) return;
  e.preventDefault(); openSheet(classSheet(W.cur, Number(c.dataset.n)));
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (!on()) return;
  if (t.matches('[data-tm=type]')) { W.cur.d.mark_type = t.value; const m = $('[name=mark]'); if (m) W.cur.d.mark = m.value; if (onT()) { saveDraft(W.cur).catch(() => {}); return ai.paint(); } return paint('name'); }
  if (!t.matches('[data-tmup]')) return;
  const file = t.files[0]; if (!file) return;
  const st = W.cur; const row = t.closest('.up-row, .dk-in');
  const keep = row.innerHTML;
  row.innerHTML = `<span class="dk-tile">${spin(18)}</span><span class="t"><b>${esc(file.name)}</b><small>Uploading…</small></span>`;
  try {
    keepForm(st);
    await uploadDoc(st, file, t.dataset.tmup); await saveDraft(st).catch(() => {});
    return repaint(t.dataset.tmup === 'logo' ? 'name' : 'owner');
  } catch (err) { row.innerHTML = keep; C().toast(friendly(err)); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!on()) return;
  if (t.matches('[data-tm=markin]')) { const b = $('[data-tmpv] .tm-mark b'); if (b) b.textContent = t.value.trim() || 'Your mark'; return; }
  if (!t.matches('[data-tmq]')) return;
  const q = t.value.trim().toLowerCase();
  const grid = $('[data-tmgrid]'), hits = $('[data-tmhits]');
  if (!q) { grid.style.display = 'grid'; hits.style.display = 'none'; hits.innerHTML = ''; return; }
  const found = CLASSES.filter(([n, nm, ex, h]) => `${n} ${nm} ${ex} ${h}`.toLowerCase().includes(q) || String(n) === q).map(([n]) => n);
  grid.style.display = 'none'; hits.style.display = 'grid';
  hits.innerHTML = found.length ? found.map((n) => classCard(W.cur, n, classesOf(W.cur))).join('') : '<p class="dk-hint">No class matches that. Try a product word like “shoes” or “delivery”.</p>';
});

// ======================= AI path (AI-T1…AI-T6) =======================
const { user, trace, say, card, when, stepIcon } = ai;
ai.PLANS[SLUG] = (st) => {
  const d = st.d, f = st.f, pr = priceOf(st);
  const s = stage(st);
  const marked = d.ai_classes_ok;
  const owned = d.ai_owner_ok && d.owner?.address;
  return [
    ['Pre-screen the mark', 'Pre-screen the mark', markOf(st) ? 'done' : 'now'],
    ['Recommend classes', 'Recommend classes', !markOf(st) ? '' : marked ? 'done' : 'warn'],
    ['Confirm mark and owner', 'Confirm mark and owner', !marked ? '' : owned ? 'done' : 'warn'],
    [`Approve and pay ${money(pr.total)}`, `Approve and pay ${money(pr.total)}`, f.status !== 'draft' ? 'done' : owned ? 'warn' : ''],
    ['File and track', 'File and track', f.status === 'approved' || s.pub ? 'done' : f.status === 'query' ? 'warn' : f.status !== 'draft' ? 'now' : ''],
    ['Watch the journal', 'Watch the journal', f.status === 'approved' ? 'done' : st.ev.some((e) => e.kind === 'conflict') ? 'warn' : s.pub ? 'now' : ''],
  ];
};
function aiFeed(st, plan) {
  logoUrl(st);
  const d = st.d, f = st.f, pr = priceOf(st);
  const out = [user(d.prompt || `Protect “${shortMark(st)}” as a trademark.`)];
  // Mark first
  if (!markOf(st)) {
    out.push(say('What’s the name you want to protect?'));
    out.push(card('Your mark', 'Exactly as you want it registered.', `<form class="th-form" id="tm-mark" data-tmai="mark"><div class="dk-in"><input name="mark" required maxlength="60" placeholder="e.g. Bakehouse" autocomplete="off"></div></form>`, `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="tm-mark">Continue</button>`, 'ai'));
    return out.join('');
  }
  // AI-T1 · Pre-screen & classes
  const ps = prescreen(st);
  const flags = ps.filter(([s2]) => s2 !== 'ok');
  out.push(trace('check', `Pre-screened “${esc(markOf(st))}” for distinctiveness and place names`, flags.length ? `<span class="th-g" style="color:var(--am)">${flags.length} note${flags.length === 1 ? '' : 's'}</span>` : ''));
  const sg = suggestion(st);
  const chosen = classesOf(st);
  if (!d.ai_classes_ok) {
    out.push(say(`${flags.length ? `One thing to know: ${esc(flags[0][2].replace(/^./, (c) => c.toLowerCase()))}. ` : '“' + esc(markOf(st)) + '” passes Encirco’s pre-screen. '}The full register search runs first after you approve — I’ll stop before filing if it finds a conflict.${sg ? ` Because you run ${esc(sg.what)}, I’d protect ${sg.classes.length > 1 ? 'both what you sell and the service' : 'this class'}.` : ''}`));
    const opts = [...new Set([...chosen, ...(sg?.classes || []), ...(sg?.extra ? [sg.extra] : []), ...(sg ? [] : [35, 9, 25, 43])])].slice(0, 6);
    out.push(card('Pick classes', sg ? 'Suggested from your business activity.' : 'Tap the classes that match what you sell.', `<div class="th-chips">${opts.map((n) => { const on_ = chosen.includes(n); return `<button class="b b-sm ${on_ ? 'b-blue' : 'b-line'}" type="button" data-tm="pick" data-n="${n}" aria-pressed="${on_}" style="border-radius:16px">${on_ ? di('check', 14) : ''}Class ${n} · ${esc(cls(n)[1].toLowerCase())}</button>`; }).join('')}</div>`,
      `<a class="b b-ghost b-sm" href="${C().BASE}f/${f.id}/classes/" data-link>All 45 classes</a><span class="sp"></span><button class="b b-dark b-sm" type="button" data-tmai="classes"${chosen.length ? '' : ' disabled'}>Use ${chosen.length} class${chosen.length === 1 ? '' : 'es'}</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', `Class${chosen.length === 1 ? '' : 'es'} ${chosen.join(' and ')} selected`));
  // AI-T2 · Mark & owner
  const D = C().D, biz = D.businesses?.find((b) => b.id === f.business_id) || D.biz;
  if (!(d.ai_owner_ok && d.owner?.address)) {
    const t = d.mark_type || 'word';
    const logo = docOf(st, 'logo');
    out.push(say(`Do you want to protect just the word, or your logo too? A word mark covers “${esc(markOf(st))}” in any font, which is usually stronger.`));
    out.push(card('Mark and owner', '', `<form class="th-form" id="tm-own" data-tmai="owner">
      <label class="th-person" style="cursor:pointer;border:1px solid ${t === 'word' ? 'var(--bl)' : 'var(--ln)'};border-radius:10px;padding:12px;background:var(--cd)">${markTile(st, 20)}<span class="t"><b>Word mark — recommended</b><small>Owner: ${esc(title(biz?.name || D.profile.full_name || ''))} · Agent: Encirco</small></span><input type="radio" name="mark_type" value="word"${t === 'word' ? ' checked' : ''} data-tm="type" class="dk-radio"></label>
      <label class="th-person" style="cursor:pointer;border:1px solid ${t === 'combined' ? 'var(--bl)' : 'var(--ln)'};border-radius:10px;padding:12px;background:var(--cd)"><span class="dk-tile">${di('upload', 18)}</span><span class="t"><b>Word + logo</b><small>${logo ? esc(logo.name) : 'Upload your logo'} · +₦20,000 per class</small></span><input type="radio" name="mark_type" value="combined"${t === 'combined' ? ' checked' : ''} data-tm="type" class="dk-radio"></label>
      ${t === 'combined' && !logo ? `<label class="up-row drop"><span class="dk-tile">${di('upload', 18)}</span><span class="t"><b>Upload logo</b><small>SVG, PNG or JPG</small></span><span class="b b-line b-sm">Browse</span><input type="file" accept="image/svg+xml,image/png,image/jpeg" data-tmup="logo" aria-label="Upload logo"></label>` : ''}
      <label class="dk-field"><span class="lb">Owner address for service</span><div class="dk-in"><input name="address" value="${esc(d.owner?.address || biz?.address || '')}" required maxlength="200" placeholder="Street, city, state"></div></label></form>`,
      `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="tm-own">Continue</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', `${typeName(d.mark_type)} · owner ${esc(title(d.owner.name || ''))}`));
  // AI-T3 · Approve & pay
  if (f.status === 'draft') {
    out.push(say(`Ready to file in Class${chosen.length === 1 ? '' : 'es'} ${chosen.join(' and ')}. Registration usually takes 3–6 months; Encirco’s agent handles every letter from the Registry.`));
    out.push(card('Approve and pay', 'Nothing is submitted until you approve.', `${pr.lines.map(([t, n]) => `<div class="dk-kv"><span>${esc(t.replace('Trademark filing', 'Filing'))}</span><span>${money(n)}</span></div>`).join('')}<div class="dk-kv"><span>Pay from</span><span></span></div>${payMethods(st)}<div class="dk-div"></div><div class="dk-kv tot"><span>Total</span><span>${money(pr.total)}</span></div>`,
      `<span class="th-wa">${di('message', 14)}or reply YES here</span><span class="sp"></span><button class="b b-ghost b-sm" type="button" data-ai="later">Not now</button><button class="b b-blue b-sm" type="button" data-tmai="approve">Approve & pay ${money(pr.total)}</button>`, 'pay'));
    return out.join('');
  }
  out.push(card(`Approved by ${esc(D.profile.full_name?.split(' ')[0] || 'you')}`, '', `<div class="dk-kv"><span>${f.payment_status === 'paid' ? 'Paid' : `Payment requested · ${esc(f.payment_method || '')}`}</span><span>${money(f.amount_ngn || pr.total)}</span></div>`, `<span class="sp"></span><button class="b b-soft b-sm" type="button" disabled>Approved ✓</button>`, 'pay'));
  for (const e of st.ev.filter((x) => !['payment', 'conflict'].includes(x.kind))) out.push(trace(e.kind === 'query' ? 'bulb' : 'check', esc(e.title) + (e.detail ? ` · ${esc(e.detail)}` : '')));
  // AI-T4 · Examiner objection
  if (f.status === 'query') {
    const ev = st.docs.filter((x) => x.kind === 'evidence');
    out.push(say(`The examiner raised an objection: “${esc(f.query_text || 'more information needed')}”. This is often beatable — evidence that customers already know the name from your use of it helps most.`));
    out.push(card('Evidence for the reply', 'Tell us how you’ve used the mark, and add anything that shows it: signage, packaging, invoices, press.', `${ev.map((x) => `<div class="th-person">${di('checkc', 18, 'dk-green')}<span class="t"><b>${esc(x.name)}</b><small>Uploaded</small></span></div>`).join('')}<form id="tm-q" data-aiquery><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="e.g. We’ve traded as ${esc(markOf(st))} since 2021 from our shop in Lekki…"></textarea></div></form>`,
      `<label class="b b-line b-sm" style="cursor:pointer">Upload evidence<input type="file" accept="application/pdf,image/png,image/jpeg" data-tmup="evidence" style="position:absolute;opacity:0;width:1px;height:1px"></label><span class="sp"></span><button class="b b-dark b-sm" type="submit" form="tm-q">Send reply</button>`, 'ai'));
    return out.join('');
  }
  // AI-T5 · Conflict alert (recorded by Encirco's journal watch)
  const conflict = st.ev.filter((e) => e.kind === 'conflict').pop();
  let hidden = {}; try { hidden = JSON.parse(localStorage.getItem(`enc-tm-${f.id}`) || '{}'); } catch {}
  if (conflict && !hidden[conflict.id] && f.status !== 'approved') {
    out.push(trace('check', 'Journal watch found a similar mark'));
    out.push(say(`Heads up: ${esc(conflict.detail || 'a similar mark was published')}. If it could confuse your customers, you can oppose it within 2 months of its publication.`, when(conflict.created_at)));
    out.push(card('Conflicting mark found', esc(conflict.title), `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">${markTile(st, 18)}<span style="color:var(--f)">vs</span><span style="padding:8px 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd);font-size:18px;font-weight:500">${esc((conflict.title.match(/“([^”]+)”/) || [])[1] || 'Their mark')}</span></div>`,
      `<button class="b b-ghost b-sm" type="button" data-tmai="ignore" data-id="${conflict.id}">Ignore</button><span class="sp"></span><a class="b b-dark b-sm" href="/contact/">Talk to an agent about opposing</a>`, 'ai'));
  }
  if (f.status !== 'approved') {
    const s = stage(st);
    out.push(trace('spin', s.pub ? 'Opposition period running…' : s.filed ? 'With the Trademarks Registry…' : 'Encirco’s agent is searching the register…'));
    return out.join('');
  }
  // AI-T6 · Registered
  const no = f.rc_number;
  out.push(say(`“${esc(markOf(st))}” is now a registered trademark in Class${chosen.length === 1 ? '' : 'es'} ${chosen.join(' and ')}. You can use ® on packaging and signage. I’ll remind you before renewal.`, when(f.updated_at)));
  const certs = st.docs.filter((x) => x.folder === 'Certificates');
  out.push(certs.length ? certs.map((x) => ai.fileCard(x.name, `${no ? `TM No. ${no} · ` : ''}saved to Vault`, x.path)).join('') : `<div class="th-file"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>Trademark certificate.pdf</b><small>${no ? `TM No. ${esc(no)} · ` : ''}arriving in your Vault</small></span></div>`);
  return out.join('');
}
ai.FEEDS[SLUG] = aiFeed;
ai.PANELS[SLUG] = (st, plan, tab) => {
  const f = st.f, s = stage(st);
  const steps = `<ol class="th-steps">${plan.map(([t, , k]) => `<li class="${k || 'todo'}">${stepIcon(k)}<span>${esc(t)}</span></li>`).join('')}</ol>`;
  const docs = `<div class="th-docs">${st.docs.map((x) => `<div>${di('file', 16)}<span>${esc(x.name)}</span><small class="${x.verified || x.folder === 'Certificates' ? 'g' : 'a'}">${x.folder === 'Certificates' ? 'In Vault' : x.verified ? 'Verified' : 'Uploaded'}</small></div>`).join('') || '<p class="th-mut">Registry letters and your uploads appear here.</p>'}</div>`;
  const ps = prescreen(st);
  const search = st.d.search?.risk ? `<h3>Search result</h3>${meter(st.d.search.risk, 60)}<p class="th-mut">${RISK[st.d.search.risk][0]}${st.d.search.note ? ` · ${esc(st.d.search.note)}` : ''}</p>` : markOf(st) ? `<h3>Pre-screen</h3><p class="th-mut">${ps.filter(([k]) => k !== 'ok').length ? esc(ps.find(([k]) => k !== 'ok')[2]) : 'No issues found · full search runs after approval'}</p>` : '';
  if (tab === 'docs') return `<h2>Documents</h2>${docs}`;
  if (tab === 'filing' || (tab === 'plan' && f.status !== 'draft' && f.status !== 'approved')) return `<h2>${f.status === 'query' ? 'Examination' : s.pub ? 'Opposition window' : f.status === 'draft' ? 'Draft' : 'Filing'}</h2><p class="th-mut">${f.registry_ref ? `${esc(f.registry_ref)} · ` : ''}${f.status === 'query' ? 'Reply needed' : s.oppEnd ? `Objections until ${short(s.oppEnd)}` : f.status === 'draft' ? 'Not submitted yet' : '3–6 months'}</p>${steps}`;
  if (tab === 'preview') return `<h2>Application preview</h2><div class="doc-card"><div class="pv" style="max-height:none;display:flex;flex-direction:column;gap:8px">${markTile(st, 20)}${[`Type: ${typeName(st.d.mark_type)}`, `Classes: ${classesOf(st).map((n) => `${n} (${cls(n)[1]})`).join(', ') || '—'}`, `Owner: ${st.d.owner?.name || '—'}`, `Address for service: ${st.d.owner?.address || '—'}`, 'Agent: Encirco'].map((l) => `<p style="margin:0">${esc(l)}</p>`).join('')}</div></div>`;
  if (f.status === 'approved') return `<h2>Registered</h2><p class="th-mut">${f.rc_number ? `TM No. ${esc(f.rc_number)}` : 'Certificate issued'}</p>${steps}`;
  return `<h2>Steps</h2>${steps}${search}`;
};

// AI events
document.addEventListener('submit', async (e) => {
  const fm = e.target;
  if (!onT() || !fm.matches('[data-tmai]')) return;
  e.preventDefault();
  const st = W.cur, fd = new FormData(fm);
  if (fm.dataset.tmai === 'mark') {
    const m = String(fd.get('mark') || '').replace(/\s+/g, ' ').trim();
    if (m.length < 2) return C().toast('Enter the mark you want to protect.');
    st.d.mark = m; st.d.mark_type = st.d.mark_type || 'word';
    const sg = suggestion(st); if (!st.d.classes?.length && sg) st.d.classes = [...sg.classes];
    try { await saveDraft(st); await sb.from('enc_filings').update({ title: `Protect “${m}” as a trademark` }).eq('id', st.f.id); st.f.title = `Protect “${m}” as a trademark`; } catch (err) { return C().toast(friendly(err)); }
  } else {
    const address = String(fd.get('address') || '').trim();
    if (address.length < 8) return C().toast('Enter the owner’s address for service.');
    if ((st.d.mark_type || 'word') !== 'word' && !docOf(st, 'logo')) return C().toast('Upload your logo, or choose the word mark.');
    const D = C().D, biz = D.businesses?.find((b) => b.id === st.f.business_id) || D.biz;
    st.d.owner = { kind: biz ? 'business' : 'person', name: biz?.name || D.profile.full_name || '', rc: biz?.rc_number || '', address, country: 'Nigeria' };
    st.d.ai_owner_ok = true;
    try { await saveDraft(st); } catch (err) { return C().toast(friendly(err)); }
  }
  ai.paint();
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-tmai]');
  if (!b || b.tagName === 'FORM' || !onT()) return;
  const st = W.cur, a = b.dataset.tmai;
  if (a === 'classes') { st.d.ai_classes_ok = true; b.disabled = true; try { await saveDraft(st); } catch (err) { b.disabled = false; return C().toast(friendly(err)); } return ai.paint(); }
  if (a === 'ignore') { try { const h = JSON.parse(localStorage.getItem(`enc-tm-${st.f.id}`) || '{}'); h[b.dataset.id] = 1; localStorage.setItem(`enc-tm-${st.f.id}`, JSON.stringify(h)); } catch {} return ai.paint(); }
  if (a === 'approve') {
    b.disabled = true;
    try { await submitAndPay(st, $('.th-feed [name=pay]:checked')?.value || 'transfer'); ai.paint(); ai.poll(W.cur); C().toast('Approved. Encirco’s agent runs the search once payment clears.'); }
    catch (err) { b.disabled = false; C().toast(friendly(err)); }
  }
});

// "Trademark …" in Ask starts this flow as a task (window capture runs before f-ai's parser)
window.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.matches?.('[data-compose]')) return;
  const q = (f.elements.q?.value || '').replace(/\s+/g, ' ').trim();
  if (!/trade ?mark|protect (my |our |the )?(brand|name|logo)|register (my |our |a )?(logo|brand)/i.test(q)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
  try {
    const D = C().D;
    const mark = ((q.match(/[“"‘]([^”"’]{2,60})[”"’]/) || [])[1] || '').trim();
    const data = { prompt: q, mark, mark_type: 'word' };
    const st0 = { d: data, f: { business_id: D.biz?.id } };
    const sg = suggestion(st0); if (sg) data.classes = [...sg.classes];
    const { data: row, error } = await sb.from('enc_filings').insert({ filing_slug: SLUG, status: 'draft', mode: 'ai', step: 'name', data, business_id: D.biz?.id || null, title: mark ? `Protect “${mark}” as a trademark` : 'Protect your brand as a trademark' })
      .select('id, business_id, filing_slug, status, notes, title, mode, step, payment_status, created_at, updated_at, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time), businesses:enc_businesses(name)').single();
    if (error) throw error;
    D.filings.unshift(row);
    C().go(`${C().BASE}t/${row.id}/`);
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
}, true);
