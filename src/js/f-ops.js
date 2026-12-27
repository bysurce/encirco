// Flow 10 · Admin console (Figma AD1–AD11, AD13, AD14, AD21) for Encirco staff, at /dashboard/ops/.
// Everything reads and writes real rows through staff policies. Things the console can't do yet (government portal
// submission, NIMC face match, AI drafting, refund payouts) are done by the agent and recorded here, never faked.
import { kit, FLOW_ROUTES } from './flows.js';
import { shortCo, rcTxt } from './f-biz.js';

const { di, esc, sb, friendly, money, ph, W } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const B = () => `${C().BASE}ops/`;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = () => iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
const short = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const dt = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const age = (d) => { const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 48 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`; };
const days = (d) => Math.max(0, Math.floor((Date.now() - new Date(d)) / 864e5));
const ref = (f) => `ENC-${f.id.slice(0, 6).toUpperCase()}`;
const ini = (s) => esc(String(s || '?').split(/[\s@.]+/).filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase());
const N = (n) => Number(n || 0).toLocaleString('en-NG');
const big = (n) => (n >= 1e6 ? `₦${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `₦${Math.round(n / 1e3)}k` : money(n));

const CSS = `.op{display:flex;flex-direction:column;gap:20px;width:1116px;max-width:calc(100% - 32px);margin:0 auto;padding:28px 0 64px}
@media (min-width:900px){.ap-main>.op{width:1116px!important;max-width:calc(100% - 64px)!important;margin:0 auto!important}.ap-main>.op.case{width:1116px!important}}
.op-h{display:flex;align-items:flex-start;gap:8px}.op-h .t{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}.op-h h1{margin:0;font-size:20px;line-height:28px;font-weight:500;color:var(--k)}.op-h p{margin:0;font-size:14px;line-height:20px;color:var(--m)}
.op-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.op-kpi{display:flex;flex-direction:column;gap:6px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}
.op-kpi span{font-size:13px;color:var(--m)}.op-kpi b{font-size:20px;line-height:28px;font-weight:500;color:var(--k)}.op-kpi small{font-size:12px;color:var(--f)}.op-kpi small.a{color:var(--am)}.op-kpi small.r{color:var(--rd)}.op-kpi small.g{color:var(--gr)}
.op-card{display:flex;flex-direction:column;gap:12px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}.op-card h2{margin:0;font-size:15px;line-height:22px;font-weight:500;color:var(--k)}
.op-pmode{flex-direction:row;align-items:center;gap:16px;border-color:var(--am);background:var(--cd)}.op-pmode.live{border-color:var(--ln)}.op-pm-t{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}.op-pm-t b{font-size:15px;line-height:22px;font-weight:500;color:var(--k)}.op-pmode:not(.live) .op-pm-t>b{color:var(--am)}.op-pm-t span{font-size:13px;line-height:18px;color:var(--m)}.op-pm-t small{font-size:12px;color:var(--f)}.op-pm-t small b.r{font-size:12px;color:var(--rd,#d92d20);font-weight:500}.op-pm-n{font-size:12px;color:var(--f)}@media (max-width:600px){.op-pmode{flex-direction:column;align-items:flex-start}}
.op-row2{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:16px;align-items:start}
.op-h2{margin:0;font-size:16px;line-height:24px;font-weight:400;color:var(--k)}
.op-tbl{border:1px solid var(--ln);border-radius:10px;background:var(--cd);overflow-x:auto}.op-tbl table{width:100%;border-collapse:collapse;font-size:14px;line-height:20px}
.op-tbl th{height:36px;padding:0 14px;border-bottom:1px solid var(--ln2);background:var(--mu2);font-size:13px;font-weight:500;color:var(--m);text-align:left;white-space:nowrap}
.op-tbl td{height:52px;padding:6px 14px;border-top:1px solid var(--ln2);color:var(--m);white-space:nowrap}.op-tbl tbody tr:first-child td{border-top:0}.op-tbl td.k{color:var(--k)}.op-tbl tr[data-href]{cursor:pointer}.op-tbl tr[data-href]:hover td{background:var(--mu2)}.op-tbl tr.hl td{background:var(--blbg)}
.op-tbl .rt{text-align:right}.op-tbl .mono{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;color:var(--k)}.op-empty{margin:0;padding:28px 16px;text-align:center;font-size:14px;color:var(--m)}
.op-n{display:flex;flex-direction:column;min-width:0}.op-n b{max-width:280px;overflow:hidden;text-overflow:ellipsis;font-size:14px;font-weight:500;color:var(--k)}.op-n small{font-size:12px;color:var(--f)}
.op-who{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--k)}.op-av{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:11px;background:var(--mu);font-size:11px;font-weight:500;color:var(--k2)}.op-av.l{width:30px;height:30px;border-radius:15px;font-size:12px}
.op-tabs{display:flex;gap:4px;padding-bottom:1px;border-bottom:1px solid var(--ln);overflow-x:auto}.op-tabs a{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:6px;font-size:14px;color:var(--m);text-decoration:none;white-space:nowrap}.op-tabs a[aria-current=page]{background:var(--mu);color:var(--k)}.op-tabs a span{color:var(--f)}
.op-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.op-chip{display:inline-flex;align-items:center;height:30px;padding:0 12px;border:1px solid var(--ln);border-radius:15px;background:var(--cd);font:inherit;font-size:13px;font-weight:500;color:var(--k);text-decoration:none;cursor:pointer;white-space:nowrap}.op-chip[aria-pressed=true]{background:var(--dark);border-color:var(--dark);color:var(--onDark)}
.op-search{display:flex;align-items:center;gap:8px;width:250px;height:34px;margin-left:auto;padding:0 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd);color:var(--f)}.op-search input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)}
.op-svc{display:flex;flex-direction:column}.op-svc div{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--ln2)}.op-svc div:first-child{border-top:0}.op-svc span{display:flex;flex-direction:column;font-size:14px;color:var(--k)}.op-svc small{font-size:12px;color:var(--am)}.op-svc b{font-size:14px;font-weight:500;color:var(--k)}
.op-chart{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:8px}.op-chart div{display:flex;align-items:flex-end;gap:2px;flex:1;height:100%}.op-chart i{flex:1;border-radius:3px 3px 0 0;background:var(--ln3);min-height:2px}.op-chart i.a{background:var(--bl)}.op-legend{font-size:12px;color:var(--m)}.op-legend i{display:inline-block;width:8px;height:8px;margin:0 4px 0 10px;border-radius:2px;background:var(--ln3)}.op-legend i.a{background:var(--bl)}
.op-case{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:24px;align-items:start}.op-side{display:flex;flex-direction:column;gap:16px}
.op-fq{display:flex;flex-direction:column;gap:6px;padding:10px 0;border-bottom:1px solid var(--ln2)}.op-fq:last-child{border-bottom:0}.op-fq b{font-weight:500}.op-fq small{color:var(--m);font-size:13px}.op-fq p{margin:0;font-size:13px}.op-fq.resolved{opacity:.65}
.op-checks{display:flex;flex-direction:column;gap:2px;padding:14px 16px;border:1px solid var(--blln);border-radius:12px;background:var(--blbg)}.op-checks b{margin-bottom:6px;font-size:14px;font-weight:500;color:var(--k)}
.op-checks div{display:flex;align-items:center;gap:10px;padding:5px 0;font-size:14px;color:var(--k)}.op-checks div span{flex:1}.op-checks div small{font-size:13px;color:var(--m)}.op-checks div.x small{color:var(--rd)}.op-checks .dk-i{flex:none;color:var(--bl)}.op-checks div.x .dk-i{color:var(--rd)}
.op-dl{display:flex;flex-direction:column;gap:8px}.op-dl .op-kv span:last-child{white-space:normal;word-break:break-word;max-width:62%}.op-dsub{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border:1px solid var(--ln);border-radius:8px;margin:4px 0;text-align:left}.op-dsub b{font-weight:500;font-size:13px}.op-dsub .op-kv span:last-child{max-width:60%}.op-kv{display:flex;justify-content:space-between;gap:12px;font-size:13px;line-height:18px}.op-kv span:first-child{color:var(--m)}.op-kv span:last-child{color:var(--k);text-align:right;overflow-wrap:anywhere}
.op-note{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:8px;background:var(--mu2)}.op-note small{font-size:12px;color:var(--f)}.op-note p{margin:0;font-size:13px;line-height:18px;color:var(--k);white-space:pre-wrap}
.op-in{display:flex;align-items:center;gap:8px;min-height:36px;padding:0 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd);box-sizing:border-box}.op-in input,.op-in select,.op-in textarea{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)}.op-in textarea{padding:8px 0;resize:vertical}
.op-form{display:flex;flex-direction:column;gap:8px}.op-form label{font-size:13px;color:var(--m)}
.op-tl{display:flex;flex-direction:column;gap:10px}.op-tl div{display:flex;gap:10px;font-size:13px;line-height:18px}.op-tl small{flex:none;width:92px;color:var(--f)}.op-tl span{color:var(--k)}.op-tl em{display:block;font-style:normal;color:var(--m)}
.op-ban{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1px solid var(--blln);border-radius:10px;background:var(--blbg);font-size:13px;line-height:18px;color:var(--k)}.op-ban>.dk-i{flex:none;margin-top:1px;color:var(--bl)}.op-ban.grey{border-color:transparent;background:var(--mu2);color:var(--m)}
.op-kyc{display:grid;grid-template-columns:300px minmax(0,1fr);gap:20px;align-items:start}.op-q{display:flex;flex-direction:column;gap:6px}.op-q a{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--ln);border-radius:10px;background:var(--cd);color:inherit;text-decoration:none}.op-q a[aria-current=page]{background:var(--hv)}
.op-q span{display:flex;flex-direction:column;min-width:0}.op-q b{font-size:14px;font-weight:500;color:var(--k)}.op-q small{font-size:12px;color:var(--f)}.op-q small.a{color:var(--am)}
.op-ph{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}.op-ph figure{display:flex;flex-direction:column;gap:4px;margin:0}.op-ph .im{display:grid;place-items:center;aspect-ratio:4/3;border-radius:10px;background:var(--mu);overflow:hidden;font-size:13px;color:var(--f)}.op-ph img{width:100%;height:100%;object-fit:contain;background:#fff}.op-ph b{font-size:14px;font-weight:500;color:var(--k)}.op-ph small{font-size:12px;color:var(--f)}
.op-names{display:grid;grid-template-columns:minmax(0,1fr) 440px;gap:20px;align-items:start}.op-nq{display:flex;flex-direction:column;border:1px solid var(--ln);border-radius:12px;background:var(--cd);overflow:hidden}
.op-nq a{display:flex;align-items:center;gap:12px;padding:12px 14px;border-top:1px solid var(--ln2);color:inherit;text-decoration:none}.op-nq a:first-child{border-top:0}.op-nq a[aria-current=page]{background:var(--blbg)}
.op-t{display:grid;place-items:center;flex:none;width:48px;height:28px;border-radius:6px;background:var(--mu);font-size:13px;font-weight:500;color:var(--k)}.op-t.u{background:var(--rd);color:#fff}
.op-nq span.n{display:flex;flex-direction:column;flex:1;min-width:0}.op-nq b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:500;color:var(--k)}.op-nq small{font-size:12px;color:var(--f)}
.op-opts{display:flex;flex-direction:column;gap:6px}.op-opts label{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--ln);border-radius:8px;font-size:14px;color:var(--k);cursor:pointer}.op-opts label:has(input:checked){border-color:var(--bl);background:var(--blbg)}.op-opts input{accent-color:var(--bl)}
.op-nav .op-ws{display:flex;align-items:center;gap:10px;padding:6px 6px 10px}.op-nav .op-logo{display:grid;place-items:center;width:26px;height:26px;border-radius:7px;background:#262626;color:#fff}.op-nav .op-ws>span:nth-child(2){display:flex;flex-direction:column;flex:1}.op-nav .op-ws b{font-size:14px;font-weight:500;color:var(--k)}.op-nav .op-ws small{font-size:12px;color:var(--f)}
.op-nav .dk-nav a .c{margin-left:auto;font-size:13px;color:var(--f)}.op-nav .dk-nav a.off{color:var(--f)}.op-nav .dk-nav a.off .dk-i{color:var(--f)}
.op-me{display:flex;align-items:center;gap:10px;margin:8px 9px;padding:10px;border:1px solid var(--ln);border-radius:10px;background:var(--cd)}.op-me>span:nth-child(2){display:flex;flex-direction:column;flex:1;min-width:0}.op-me b{font-size:14px;font-weight:500;color:var(--k)}.op-me small{font-size:12px;color:var(--gr)}.op-me small.off{color:var(--f)}
.op-ct{margin:0;font-size:16px;line-height:24px;font-weight:400;color:var(--k)}.op-ch{display:flex;align-items:center;gap:8px}.op-ch .sp{flex:1}.op-ch a{font-size:13px;font-weight:500;color:var(--bl);text-decoration:none}
.op-pl{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:6px;background:var(--mu);font-size:12px;line-height:18px;font-weight:500;color:var(--m);white-space:nowrap}.op-pl.g{background:var(--grbg2);color:var(--gr)}.op-pl.b{background:var(--blpl);color:var(--bl)}.op-pl.a{background:var(--ambg);color:var(--am)}.op-pl.r{background:var(--rdbg);color:var(--rd)}
.op-none{display:flex;flex-direction:column;align-items:center;gap:4px;padding:24px 16px;text-align:center}.op-none>.dk-i{margin-bottom:4px;color:var(--f)}.op-none b{font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.op-none small{max-width:360px;font-size:12px;line-height:18px;color:var(--f)}
.op-cc{display:grid;grid-template-columns:380px minmax(0,1fr);gap:16px;align-items:start}.op-cc>div{display:flex;flex-direction:column;gap:16px;min-width:0}
.op-sw{display:flex;flex-direction:column;padding:6px 16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}.op-sw .op-ct{padding:8px 0}
.op-swr{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--ln2)}.op-swr>span{display:flex;flex-direction:column;gap:1px;flex:1;min-width:0}.op-swr b{font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.op-swr small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;color:var(--f)}.op-swr .dk-toggle:disabled{opacity:.55;cursor:not-allowed}
.op-err{margin:0;padding:8px 0 4px;font-size:12px;line-height:18px;color:var(--rd)}
.op-feed{display:flex;flex-direction:column}.op-feed>a,.op-feed>div{display:flex;align-items:center;gap:10px;padding:7px 0;color:inherit;text-decoration:none}.op-feed>a:hover b{text-decoration:underline}.op-feed span.c{display:flex;flex-direction:column;gap:1px;flex:1;min-width:0}.op-feed b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.op-feed small,.op-feed time{font-size:12px;line-height:18px;color:var(--f)}
.op-ic{flex:none;color:var(--m)}.op-ic.b{color:var(--bl)}.op-ic.g{color:var(--gr)}.op-ic.a{color:var(--amb,var(--am))}.op-ic.r{color:var(--rd)}
.op-quick{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.op-quick a{display:flex;flex-direction:column;gap:6px;padding:14px 16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd);color:inherit;text-decoration:none}.op-quick a:hover{border-color:var(--ln3)}.op-quick .dk-i{color:var(--bl)}.op-quick b{font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.op-quick small{font-size:12px;line-height:18px;color:var(--f)}
.op-kpi b.x{font-size:22px;line-height:28px}
.op-split{display:grid;grid-template-columns:minmax(0,1fr) 420px;gap:16px;align-items:start}.op-split.n{grid-template-columns:minmax(0,1fr) 400px}
.op-tbl.sm th{height:36px;font-size:13px}.op-tbl.sm td{height:38px;padding:6px 14px;font-size:13px;line-height:18px}.op-tbl.sm td.k{font-weight:500}.op-tbl.sm tr[data-op]{cursor:pointer}.op-tbl.sm tr[data-op]:hover td{background:var(--mu2)}.op-tbl.sm tr.on td{background:var(--blbg)}
.op-pv{display:flex;flex-direction:column;gap:10px;padding:16px 14px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}
.op-meta{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:8px;background:var(--mu2)}.op-meta b{font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.op-meta small{font-size:12px;line-height:18px;color:var(--m);overflow-wrap:anywhere}
.op-mail{border:1px solid var(--ln2);border-radius:10px;overflow:hidden}.op-mail .hd{display:flex;flex-direction:column;gap:4px;padding:18px 22px;background:var(--dark);color:var(--onDark)}.op-mail .hd small{font-size:12px;opacity:.7}.op-mail .hd b{font-size:18px;line-height:26px;font-weight:500}.op-mail .bd{padding:18px 22px;background:var(--cd);font-size:13px;line-height:18px;color:var(--m)}
.op-vars{display:flex;flex-wrap:wrap;gap:6px}.op-vars code{padding:2px 6px;border-radius:5px;background:var(--mu);font:12px/18px 'JetBrains Mono',ui-monospace,monospace;color:var(--m)}
.op-autos{display:flex;flex-direction:column;gap:8px;min-width:0}.op-auto{display:flex;align-items:center;gap:12px;width:100%;padding:11px 14px;border:1px solid var(--ln);border-radius:10px;background:var(--cd);font:inherit;text-align:left;color:inherit;cursor:pointer;box-sizing:border-box}.op-auto[aria-pressed=true]{border-color:var(--bl2);background:var(--blbg)}
.op-auto .ic,.op-step .ic{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:8px;background:var(--mu);color:var(--k2)}.op-auto>span.c{display:flex;flex-direction:column;gap:1px;flex:1;min-width:0}.op-auto b{font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.op-auto small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;color:var(--f)}.op-auto em{font-style:normal;font-size:12px;line-height:18px;color:var(--m);white-space:nowrap}
.op-bld{display:flex;flex-direction:column;padding:18px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}.op-bld .op-ch{padding-bottom:14px}
.op-step{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--ln2);border-radius:10px;background:var(--mu2)}.op-step>.dk-i{flex:none;color:var(--k2)}.op-step>span.c{display:flex;flex-direction:column;gap:1px;flex:1;min-width:0}.op-step b{font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.op-step small{font-size:12px;line-height:18px;color:var(--f)}
.op-step .k{flex:none;padding:1px 5px;border-radius:4px;background:var(--mu);font-size:11px;line-height:16px;font-weight:500;letter-spacing:.22px;color:var(--m)}.op-step .k.w{background:var(--bl);color:#fff}.op-ln{height:12px;margin-left:28px;border-left:2px solid var(--ln)}.op-bld .ft{padding-top:14px;font-size:12px;line-height:18px;color:var(--f)}
.op-fun{display:flex;flex-direction:column;gap:10px}.op-fun div{display:flex;align-items:center;gap:10px}.op-fun span{flex:none;width:130px;font-size:13px;line-height:18px;color:var(--m)}.op-fun i{flex:none;display:block;width:min(420px,45%);height:20px;border-radius:4px;background:var(--mu);overflow:hidden}.op-fun i s{display:block;height:100%;border-radius:4px;background:var(--bl)}.op-fun i s.lo{background:var(--ambg);box-shadow:inset 0 0 0 1px var(--amb,var(--am))}.op-fun b{font-size:13px;line-height:18px;font-weight:500;color:var(--k);white-space:nowrap}
.op-iss{display:flex;flex-direction:column;gap:8px}.op-iss div{display:flex;align-items:center;gap:8px;font-size:13px;line-height:18px;color:var(--k)}.op-iss div span{flex:1;min-width:0}
.op-fb{display:flex;flex-direction:column;gap:10px}.op-fb div{display:flex;align-items:flex-start;gap:10px}.op-fb span.c{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0;font-size:13px;line-height:18px}.op-fb b{font-weight:500;color:var(--k)}.op-fb q{color:var(--m)}
.op-tg{position:relative;flex:none;width:34px;height:20px;border-radius:10px;background:var(--ln3);opacity:.85}.op-tg::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px #0003}.op-tg.on{background:var(--bl)}.op-tg.on::after{left:16px}
.op-sla{display:inline-flex;align-items:center;gap:6px;color:var(--k)}.op-sla i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--gr)}.op-sla.a i{background:var(--amb,var(--am))}.op-sla.r i{background:var(--rd)}
.op-sheet-note{margin:0;font-size:13px;line-height:18px;color:var(--m)}
@media (max-width:1180px){.op-cc,.op-split,.op-split.n{grid-template-columns:1fr}.op-quick{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:899px){.op{width:auto;max-width:none;margin:0 16px;padding:12px 0 120px}.op-row2,.op-case,.op-kyc,.op-names{grid-template-columns:1fr}.op-tbl .hm{display:none}.op-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.op-search{width:100%;margin:0}.op-h{flex-wrap:wrap}.op-h .t{flex-basis:100%}}`;
const CSS3 = `.op-ord{gap:0;padding:0}.op-osec{padding:14px 16px;border-top:1px solid var(--ln)}.op-osec:first-child{border-top:0}.op-osec h3{margin:0 0 6px;font-size:13px;font-weight:600;color:var(--k)}.op-or{display:grid;grid-template-columns:180px 1fr auto;gap:12px;align-items:center;padding:6px 0;border-top:1px dashed var(--ln);font-size:13px}.op-or:first-of-type{border-top:0}.op-or .l{color:var(--m)}.op-or .v{color:var(--k);word-break:break-word}.op-or .v i{color:var(--f);font-style:normal}.op-or .a{display:flex;gap:2px;opacity:.55}.op-or:hover .a,.op-or:focus-within .a{opacity:1}.op-othr{display:flex;gap:12px;flex-wrap:wrap;padding-top:10px}.op-oth{display:flex;flex-direction:column;gap:4px;align-items:flex-start;font-size:12px;color:var(--m)}.op-thumb.sm{width:96px;height:72px;border-radius:8px;border:1px solid var(--ln)}.op-thumb.none{display:flex;align-items:center;justify-content:center;color:var(--rd);font-size:11px;background:#fff6f6}.op-raw{margin-top:8px}.op-raw summary{cursor:pointer;font-size:13px;color:var(--m);padding:6px 0}@media(max-width:700px){.op-or{grid-template-columns:1fr auto}.op-or .l{grid-column:1/-1}}.op-docs{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}.op-doc{border:1px solid var(--ln);border-radius:12px;background:var(--cd);overflow:hidden;display:flex;flex-direction:column}.op-thumb{all:unset;cursor:pointer;display:flex;align-items:center;justify-content:center;height:140px;background:#f4f4f4;overflow:hidden}.op-thumb img{width:100%;height:100%;object-fit:contain;background:#f4f4f4}.op-thumb span{display:flex;flex-direction:column;align-items:center;gap:4px;color:var(--m)}.op-thumb small{font-size:11px}.op-thumb:focus-visible{outline:2px solid #0061fe;outline-offset:-2px}.op-docm{padding:10px 12px 0;display:flex;flex-direction:column;gap:2px;min-width:0}.op-docm b{font-size:14px;font-weight:500;color:var(--k)}.op-docm small{font-size:12px;color:var(--f);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.op-doca{display:flex;align-items:center;gap:6px;padding:10px 12px 12px}.op-steps{gap:0}.op-steps .op-ct{margin-bottom:8px}.op-step{display:flex;gap:12px;padding:12px 0;border-top:1px solid var(--ln)}.op-step:first-of-type{border-top:0}.op-step .n{flex:none;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;background:#f1f1f1;color:var(--m)}.op-step.done .n{background:var(--grbg2,#e7f6ec);color:var(--gr,#1a7f37)}.op-step.cur .n{background:#0061fe;color:#fff}.op-step .c{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.op-step .c b{font-size:14px;font-weight:500;color:var(--k)}.op-step.later .c b{color:var(--m)}.op-step .c small{font-size:12px;color:var(--f)}.op-stepbody{margin-top:10px;display:flex;flex-direction:column;gap:10px}.op-step .op-sub{margin:4px 0 0;font-size:13px;color:var(--m)}`;
const CSS2 = `.op-swm{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:40;background:var(--cd);border:1px solid var(--ln);border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.08)}.op-swm p{margin:4px 8px;font-size:12px;color:var(--f)}.op-swm a{display:flex;align-items:center;gap:10px;padding:8px;border-radius:8px;color:var(--k);font-size:13px}.op-swm a:hover{background:var(--bg,#f4f4f4)}.op-swm a b{display:block;font-weight:500}.op-swm a small{display:block;font-size:12px;color:var(--f)}.op-swm a>span:nth-child(2){flex:1}.op-swm .i{width:26px;height:26px;border-radius:7px;background:#f2f2f2;display:flex;align-items:center;justify-content:center}.op-swm .ft{margin-top:4px;padding:8px 8px 4px;border-top:1px solid var(--ln);font-size:12px;color:var(--f)}.op-tog{width:36px;height:20px;border-radius:10px;border:0;background:#e3e3e3;position:relative;cursor:pointer;padding:0}.op-tog::after{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}.op-tog[aria-checked="true"]{background:#0061fe}.op-tog[aria-checked="true"]::after{transform:translateX(16px)}.op-tog[disabled]{opacity:.55;cursor:not-allowed}.op-tbl td.ct,.op-tbl th.ct{text-align:center;width:90px}.op-approw{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--ln)}.op-av.sq{border-radius:8px}`;
function css() { if (!document.getElementById('op-css')) { const s = document.createElement('style'); s.id = 'op-css'; s.textContent = CSS + CSS2 + CSS3; document.head.append(s); } }

// ---------- Data ----------
const O = { me: null, staff: [], f: [], loaded: 0, checked: false };
const FSEL = 'id, owner_id, business_id, filing_slug, status, payment_status, payment_method, amount_ngn, paid_at, submitted_at, created_at, updated_at, registry_ref, rc_number, query_text, assignee, title, mode, data, partner_id, external_ref, businesses:enc_businesses(name, rc_number, kind, status), partner:enc_partners!enc_filings_partner_id_fkey(name)';
async function load(force) {
  if (O.loaded && !force && Date.now() - O.loaded < 30000) return O;
  const [s, f] = await Promise.all([sb.from('enc_staff').select('*').order('name'), sb.from('enc_filings').select(FSEL).neq('status', 'draft').eq('livemode', true).order('updated_at', { ascending: false }).limit(2000)]);
  if (s.error) throw s.error; if (f.error) throw f.error;
  O.staff = s.data || []; O.me = O.staff.find((x) => x.user_id === C().D.user.id) || null; O.f = f.data || []; O.loaded = Date.now(); O.checked = true;
  return O;
}
const price = (slug) => C().D.prices?.find((p) => p.slug === slug) || {};
const svc = (f) => ({ company: 'Incorporation', 'business-name': 'Business name', scuml: 'SCUML', trademark: 'Trademark', 'annual-returns': 'Annual returns', 'change-of-directors': 'Change of directors', 'change-of-address': 'Change of address', 'share-capital': 'Share capital' }[f.filing_slug] || price(f.filing_slug).service || f.filing_slug);
const DOCKIND = { nin: 'NIN slip', signature: 'Signature', photo: 'Passport photo', id: 'ID', nin_slip: 'NIN slip', owner_id: 'Owner ID', cac: 'CAC certificate', status: 'Status report', memart: 'MEMART', tin_slip: 'TIN slip', certificate: 'Certificate', logo: 'Logo', mark: 'Mark image' };
// Files the team uploads when a filing is approved: [input name, label, required, vault folder, kind].
const APPROVE_FILES = {
  company: [['cert', 'Certificate of incorporation', true, 'Incorporation', 'cert'], ['tin', 'TIN slip', true, 'Tax', 'tin'], ['status', 'Status report', true, 'Incorporation', 'status'], ['memart', 'MEMART', true, 'Incorporation', 'memart']],
  'business-name': [['cert', 'Certificate of registration', true, 'Incorporation', 'cert'], ['tin', 'TIN slip', true, 'Tax', 'tin'], ['status', 'Status report', true, 'Incorporation', 'status'], ['memart', 'MEMART', true, 'Incorporation', 'memart']],
  scuml: [['cert', 'SCUML certificate', true, 'Licences & permits', 'scuml']],
  trademark: [['cert', 'Trademark acknowledgement', true, 'Trademarks', 'trademark']],
  _: [['cert', 'Certificate or acknowledgement', true, 'Incorporation', 'cert']],
};
const agency = (f) => ({ scuml: 'EFCC', trademark: 'Trademarks Registry' }[f.filing_slug] || 'CAC');
const sla = (slug) => { const t = price(slug).typical_time || ''; const n = Number((t.match(/(\d+)\s*(?:days|day)/) || t.match(/–(\d+)/) || [])[1]) || 5; return /month/.test(t) ? n * 30 : n; };
const start = (f) => f.paid_at || f.submitted_at || f.created_at;
const open = (f) => ['submitted', 'in_review', 'query'].includes(f.status);
const late = (f) => open(f) && days(start(f)) > sla(f.filing_slug);
const cust = (f) => (f.data?.customer?.name ? `${f.data.customer.name} · ${shortCo(f.data?.reserved_name || f.data?.names?.[0] || f.data?.cust_business?.name || f.title || '')}` : '') || shortCo((f.businesses?.status !== 'registered' && f.data?.reserved_name) || f.businesses?.name || f.data?.reserved_name || f.title || 'Customer');
const staffName = (id) => O.staff.find((s) => s.user_id === id)?.name || '';
const who = (id) => { const n = staffName(id); return `<span class="op-who"><span class="op-av">${n ? ini(n) : 'U'}</span>${esc(n || 'Unassigned')}</span>`; };
const isAdmin = () => O.me?.role === 'admin';
// Admin tiers: admin sees everything; the others see only their own pages.
const ROLES = { admin: 'Admin', support: 'Support admin', content: 'Content admin', agent: 'Filing agent', finance: 'Finance admin' };
const ROLE_PAGES = {
  support: ['', 'command', 'customers', 'signups', 'customer', 'insights', 'inbox', 'emails', 'newsletter'],
  content: ['', 'cms', 'newsletter', 'deck'],
  agent: ['', 'command', 'queue', 'workbench', 'case', 'names', 'queries', 'kyc', 'kyb', 'customers', 'customer', 'handoffs', 'partners'],
  finance: ['', 'command', 'payments', 'pricing', 'plans', 'discounts', 'customers', 'customer'],
};
const hasRole = (...r) => isAdmin() || r.includes(O.me?.role);
const canSee = (k) => isAdmin() || (ROLE_PAGES[O.me?.role] || []).includes(k);
async function audit(action, f, r) { try { await sb.from('enc_audit').insert({ actor_kind: 'staff', actor_name: O.me?.name || null, action, filing_id: f?.id || null, ref: r || (f ? ref(f) : null) }); } catch {} }
async function event(f, kind, title, detail) { const { error } = await sb.from('enc_filing_events').insert({ filing_id: f.id, kind, title, detail: detail || null, actor: O.me?.name || 'Encirco' }); if (error) throw error; }
async function upd(f, patch, action) { const { data, error } = await sb.from('enc_filings').update(patch).eq('id', f.id).select(FSEL).single(); if (error) throw error; Object.assign(f, data); if (action) await audit(action, f); return f; }

// ---------- Chrome ----------
const NAV = [
  [null, [['command', 'Command centre', 'spark'], ['', 'Overview', 'home']]],
  ['Operations', [['queue', 'Filings queue', 'list', (o) => o.f.filter((f) => f.status === 'submitted' || f.status === 'in_review').length], ['workbench', 'Filing workbench', 'edit'], ['queries', 'Queries', 'alert', (o) => o.f.filter((f) => f.status === 'query').length], ['kyc', 'KYC reviews', 'shield', () => W.opKyc], ['kyb', 'Business verifications', 'checkc', () => W.opKyb]]],
  ['Customers', [['customers', 'Customers', 'users'], ['signups', 'Sign-ups', 'plus'], ['insights', 'CX insights', 'bulb'], ['inbox', 'Inbox', 'message', () => W.opInbox]]],
  ['Communications', [['emails', 'Emails', 'message'], ['newsletter', 'Newsletter', 'spark'], ['automations', 'Automations', 'refresh']]],
  ['Partners', [['handoffs', 'Partner handoffs', 'arrowne'], ['partners', 'Partners & API', 'link']]],
  ['Platform', [['cms', 'Website & CMS', 'globe'], ['payments', 'Payments', 'card', (o) => o.f.filter((f) => f.payment_status === 'awaiting').length], ['pricing', 'Services & pricing', 'gear'], ['team', 'Team & roles', 'users'], ['plans', 'Plans', 'card'], ['discounts', 'Discount codes', 'card'], ['deck', 'Pitch deck', 'link'], ['audit', 'Audit log', 'clock']]],
];
function nav(cur) {
  const el = $('[data-dside]'); if (!el) return;
  const item = ([k, t, i, cnt, soon]) => { const n = cnt ? cnt(O) : 0; return `<a class="${soon ? 'off' : ''}" href="${B()}${k ? k + '/' : ''}" data-link${k === cur ? ' aria-current="page"' : ''}>${di(i, 16)}<span>${t}</span>${n ? `<span class="c">${n}</span>` : soon ? '<span class="c">Soon</span>' : ''}</a>`; };
  el.innerHTML = `<div class="dk-side-top op-nav"><div style="position:relative"><button type="button" class="op-ws" data-op="opsw" aria-haspopup="menu" aria-expanded="${Boolean(W.opSw)}" style="width:100%;border:0;background:none;cursor:pointer;text-align:left"><span class="op-logo">${di('shield', 14)}</span><span><b>Encirco Ops</b><small>Internal</small></span><span class="pl p">${O.me?.role === 'admin' ? 'God mode' : esc(ROLES[O.me?.role] || 'Staff')}</span>${di('down', 14)}</button>
      ${W.opSw ? `<div class="op-swm" role="menu"><p>Switch to</p><a role="menuitem" href="${C().BASE}"><span class="i">${di('home', 14)}</span><span><b>Encirco app</b><small>Your businesses and filings</small></span></a><a role="menuitem" href="/partners/"><span class="i">${di('link', 14)}</span><span><b>Partner portal</b><small>Open any partner workspace</small></span></a><a role="menuitem" href="${B()}" data-link aria-current="true"><span class="i">${di('shield', 14)}</span><span><b>Admin console</b><small>God mode</small></span>${di('check', 14)}</a><div class="ft">Signed in as ${esc(C().D.user?.email || '')}</div></div>` : ''}</div>
    <label class="st-q" style="display:flex;align-items:center;gap:8px;height:34px;padding:0 10px;border:1px solid var(--ln);border-radius:6px;background:var(--cd);color:var(--f)">${di('search', 14)}<input data-opq style="flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)" placeholder="Search RC, ref, email…" aria-label="Search the console"></label>
    ${NAV.map(([h, xs]) => [h, xs.filter(([k]) => canSee(k))]).filter(([, xs]) => xs.length).map(([h, xs]) => `${h ? `<div class="dk-label"><span>${h}</span></div>` : '<div style="height:8px"></div>'}<nav class="dk-nav">${xs.map(item).join('')}</nav>`).join('')}</div>
    <div class="op-me"><span class="op-av l">${ini(O.me?.name)}</span><span><b>${esc(O.me?.name || '')}</b><small class="${O.me?.on_shift ? '' : 'off'}">${esc(O.me?.title || O.me?.role || '')} · ${O.me?.on_shift ? 'on shift' : 'off shift'}</small></span><button class="dk-icb" type="button" data-op="optheme" aria-label="${document.documentElement.getAttribute('data-theme') === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}" title="${document.documentElement.getAttribute('data-theme') === 'dark' ? 'Light mode' : 'Dark mode'}">${di(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon', 16)}</button><a class="dk-icb" href="${C().BASE}" data-link aria-label="Back to the customer app">${di('arrowl', 16)}</a></div>`;
}
function shell(cur, crumbs, html, wide) {
  const vw = C().view, calm = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // First load: the loading logo fades away while the page settles in.
  const sk = vw.querySelector('.mo-sk');
  if (sk && calm) { document.body.appendChild(sk); requestAnimationFrame(() => sk.classList.add('out')); setTimeout(() => sk.remove(), 450); }
  const soft = W.opSoft; W.opSoft = false;
  if (soft && calm) queueMicrotask(() => { vw.classList.remove('mo-refresh'); void vw.offsetWidth; vw.classList.add('mo-refresh'); setTimeout(() => vw.classList.remove('mo-refresh'), 320); });
  const c = [['Ops', crumbs.length ? B() : ''], ...crumbs].map(([t, h], i) => (i ? '<i>/</i>' : '') + (h ? `<a href="${h}" data-link>${esc(t)}</a>` : `<b>${esc(t)}</b>`)).join('');
  C().view.innerHTML = `<header class="dk-top"><div class="dk-crumb">${c}</div><span class="sp"></span><span style="font-size:13px;color:var(--f)">WAT ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}</span></header>${ph(crumbs.at(-1)?.[0] || 'Ops', crumbs.length > 1 ? crumbs.at(-2)[1] : B())}<div class="op${wide ? ' ' + wide : ''}">${html}</div>`;
  nav(cur);
}
// Refreshing the page you're on (after an action) keeps it on screen and blends the update in, instead of
// flashing back to the loading skeleton and replaying the page entrance.
let lastOpsPath = '';
function view(cur, paint) {
  css();
  const v0 = C().view, same = lastOpsPath === location.pathname && v0?.childElementCount && !v0.querySelector('.mo-sk');
  lastOpsPath = location.pathname;
  queueMicrotask(async () => {
    // Draw the Ops sidebar and header straight away, so the customer app never shows while data loads.
    if (!O.loaded && !same) { nav(cur); const t = C().view.querySelector('.dk-top .dk-crumb'); if (t) t.innerHTML = '<b>Ops</b>'; }
    else nav(cur);
    try { await load(); } catch (err) { return shell(cur, [['Error']], `<p>${esc(friendly(err))}</p>`); }
    if (!O.me) { C().view.innerHTML = `<div class="trk"><h1>Staff only</h1><p>This console is for the Encirco operations team. <a href="${C().BASE}" data-link>Back to your dashboard</a>.</p></div>`; return; }
    const page = cur === 'queue' && /\/case\//.test(location.pathname) ? 'case' : cur;
    if (!canSee(page)) return shell(cur, [['No access']], `${head('No access', `This page isn’t part of your role (${esc(ROLES[O.me.role] || 'Staff')}). Ask an admin if you need it.`)}`);
    try { await paint(); } catch (err) { shell(cur, [['Error']], `<div class="op-ban grey">${esc(friendly(err))}</div>`); }
  });
  if (same) { W.opSoft = true; return v0.innerHTML; }
  return '<div class="mo-sk" role="status" aria-label="Loading"><i class="l1"></i><i class="l2"></i><div class="row"><i></i><i></i><i></i><i></i></div><i class="blk"></i></div>';
}
const head = (t, sub, right = '') => `<div class="op-h"><div class="t"><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right}</div>`;
const kpi = (k, v, s, c = '') => `<div class="op-kpi"><span>${k}</span><b>${v}</b><small class="${c}">${s}</small></div>`;
const tbl = (cols, rows, empty, cls = '') => (rows.length ? `<div class="op-tbl${cls ? ' ' + cls : ''}"><table><thead><tr>${cols.map(([h, c]) => `<th${c ? ` class="${c}"` : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="op-tbl${cls ? ' ' + cls : ''}"><p class="op-empty">${empty}</p></div>`);
const td = (v, c) => `<td${c ? ` class="${c}"` : ''}>${v}</td>`;
const pill = (cls, icon, t) => `<span class="pl ${cls}">${di(icon, 14)}${esc(t)}</span>`;
const stPill = (f) => (f.status === 'query' ? pill('p', 'alert', 'Query') : f.status === 'approved' ? pill('g', 'checkc', 'Approved') : f.status === 'rejected' ? pill('r', 'close', 'Rejected') : f.payment_status !== 'paid' ? pill('a', 'clock', 'Awaiting payment') : f.status === 'in_review' ? pill('b', 'clock', `With ${agency(f)}`) : pill('', 'checkc', 'Ready'));
const slaTxt = (f) => { if (!open(f)) return '—'; const d = days(start(f)) + 1, n = sla(f.filing_slug); return `<span class="op-sla ${late(f) ? 'r' : d / n >= 0.6 ? 'a' : 'g'}"><i aria-hidden="true"></i>Day ${d} of ${n}</span>`; };
const nameCell = (f) => `<div class="op-n"><b>${esc(cust(f))}</b><small>${esc(f.businesses?.rc_number ? rcTxt(f.businesses.rc_number) : f.rc_number ? rcTxt(f.rc_number) : f.filing_slug === 'business-name' ? 'BN pending' : 'RC pending')}</small></div>`;

// ---------- AD1 · Overview ----------
function overview() {
  const fs = O.f, t = today();
  const op = fs.filter(open), gov = fs.filter((f) => f.status === 'in_review'), q = fs.filter((f) => f.status === 'query');
  const paidToday = fs.filter((f) => f.payment_status === 'paid' && f.paid_at && iso(f.paid_at) === t);
  const coll = paidToday.reduce((s, f) => s + (f.amount_ngn || 0), 0);
  const govFee = paidToday.reduce((s, f) => s + Math.min(f.amount_ngn || 0, price(f.filing_slug).gov_fee_ngn || 0), 0);
  const byAg = ['CAC', 'EFCC', 'Trademarks Registry'].map((a) => [a, gov.filter((f) => agency(f) === a).length]).filter(([, n]) => n);
  const d14 = [...Array(14)].map((_, i) => iso(Date.now() - (13 - i) * 864e5));
  const sub = d14.map((d) => fs.filter((f) => f.submitted_at && iso(f.submitted_at) === d).length), app = d14.map((d) => fs.filter((f) => f.status === 'approved' && iso(f.updated_at) === d).length);
  const mx = Math.max(1, ...sub, ...app);
  const slugs = [...new Set(op.map((f) => f.filing_slug))].sort((a, b) => op.filter((f) => f.filing_slug === b).length - op.filter((f) => f.filing_slug === a).length);
  const need = [...q.map((f) => [f, `Query: ${f.query_text || 'waiting on customer'}`]), ...fs.filter((f) => f.payment_status === 'awaiting').map((f) => [f, `Payment to confirm · ${money(f.amount_ngn || 0)} by ${f.payment_method || 'transfer'}`]), ...op.filter((f) => late(f) && f.status !== 'query').map((f) => [f, `Over SLA · day ${days(start(f)) + 1} of ${sla(f.filing_slug)}`]), ...op.filter((f) => !f.assignee && f.payment_status === 'paid' && f.status === 'submitted').map((f) => [f, 'Paid and unassigned'])];
  const seen = new Set(); const needU = need.filter(([f]) => (seen.has(f.id) ? false : seen.add(f.id))).slice(0, 8);
  const hr = new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' });
  shell('', [['Overview']], `${head(`Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}, ${esc((O.me.name || '').split(' ')[0])}`, `${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })} · ${op.length} filing${op.length === 1 ? '' : 's'} open across CAC, EFCC and the Trademarks Registry`)}
    <div class="op-kpis">${kpi('Filings open', N(op.length), `+${fs.filter((f) => f.submitted_at && iso(f.submitted_at) === t).length} today`)}${kpi('Waiting on government', N(gov.length), byAg.map(([a, n]) => `${a === 'Trademarks Registry' ? 'TMR' : a} ${n}`).join(' · ') || 'None')}${kpi('Open queries', N(q.length), q.length ? `${q.filter((f) => days(f.updated_at) >= 2).length} older than 2 days` : 'None open', q.length ? 'a' : '')}${kpi('SLA breaches', N(op.filter(late).length), 'Past the quoted turnaround', op.some(late) ? 'r' : '')}${kpi('Collected today', big(coll), `Fees ${big(coll - govFee)} · Govt ${big(govFee)}`, 'g')}</div>
    <div class="op-row2"><div class="op-card"><h2>Filings submitted vs approved · last 14 days</h2><span class="op-legend"><i></i>Submitted<i class="a"></i>Approved</span><div class="op-chart" role="img" aria-label="Bar chart">${d14.map((d, i) => `<div title="${short(d)}: ${sub[i]} submitted, ${app[i]} approved"><i style="height:${(sub[i] / mx) * 100}%"></i><i class="a" style="height:${(app[i] / mx) * 100}%"></i></div>`).join('')}</div></div>
      <div class="op-card"><h2>Queue by service</h2><div class="op-svc">${slugs.map((s) => { const xs = op.filter((f) => f.filing_slug === s), r = xs.filter(late).length; return `<div><span>${esc(svc({ filing_slug: s }))}${r ? `<small>${r} over SLA</small>` : ''}</span><b>${xs.length}</b></div>`; }).join('') || '<p class="op-empty" style="padding:12px 0">Nothing open.</p>'}</div></div></div>
    <div class="ph-only"><div class="op-bar">${NAV.flatMap(([, xs]) => xs).filter(([k, , , , so]) => k && !so).map(([k, t]) => `<a class="op-chip" href="${B()}${k}/" data-link>${t}</a>`).join('')}</div></div>
    <h2 class="op-h2">Needs a person now</h2>
    ${tbl([['Case'], ['Why'], ['Age', 'hm'], ['Owner', 'hm'], ['']], needU.map(([f, why]) => `<tr data-href="${B()}case/${f.id}/">${td(`<div class="op-n"><b>${ref(f)} · ${esc(cust(f))}</b><small>${esc(svc(f))}</small></div>`)}${td(esc(why))}${td(age(f.updated_at), 'hm')}${td(who(f.assignee), 'hm')}${td(`<a class="b b-line b-sm" href="${B()}case/${f.id}/" data-link>Open</a>`, 'rt')}</tr>`), 'Nothing needs a person right now.')}`);
}

// ---------- AD2 · Filings queue (and AD13 workbench) ----------
const QT = [['ready', 'Ready to submit', (f) => f.status === 'submitted' && f.payment_status === 'paid'], ['waiting', 'Waiting on customer', (f) => (f.status === 'submitted' && f.payment_status !== 'paid') || f.status === 'query'], ['submitted', 'With the registry', (f) => f.status === 'in_review'], ['approved', 'Approved this week', (f) => f.status === 'approved' && days(f.updated_at) < 7]];
function queue(tab = 'ready', mine) {
  const T = QT.find((x) => x[0] === tab) || QT[0];
  const flt = W.opSvc || '', q = (W.opF || '').toLowerCase();
  let rows = O.f.filter(mine ? (f) => f.assignee === O.me.user_id && open(f) : T[2]);
  if (flt) rows = rows.filter((f) => f.filing_slug === flt);
  if (q) rows = rows.filter((f) => `${ref(f)} ${cust(f)} ${f.businesses?.rc_number || ''} ${f.registry_ref || ''}`.toLowerCase().includes(q));
  rows.sort((a, b) => Number(late(b)) - Number(late(a)) || new Date(start(a)) - new Date(start(b)));
  const unassigned = O.f.filter((f) => QT[0][2](f) && !f.assignee).length;
  const svcs = [...new Set(O.f.map((f) => f.filing_slug))];
  shell(mine ? 'workbench' : 'queue', [[mine ? 'Filing workbench' : 'Filings queue']], `${head(mine ? 'Filing workbench' : 'Filings queue', mine ? 'Open cases assigned to you, oldest first.' : 'Every filing in progress. Sorted by SLA risk.', mine ? '' : `<button class="b b-line b-sm" type="button" data-op="csv">${di('download', 14)}Export CSV</button>${unassigned ? `<button class="b b-blue b-sm" type="button" data-op="assignall">Assign ${unassigned} to me</button>` : ''}`)}
    ${mine ? '' : `<nav class="op-tabs">${QT.map(([k, t, fn]) => `<a href="${B()}queue/${k === 'ready' ? '' : k + '/'}" data-link${k === T[0] ? ' aria-current="page"' : ''}>${t}<span>${O.f.filter(fn).length}</span></a>`).join('')}</nav>`}
    <div class="op-bar"><button class="op-chip" type="button" data-op="svc" data-v="" aria-pressed="${!flt}">All services</button>${svcs.map((s) => `<button class="op-chip" type="button" data-op="svc" data-v="${s}" aria-pressed="${flt === s}">${esc(svc({ filing_slug: s }))}</button>`).join('')}<label class="op-search">${di('search', 14)}<input data-opf value="${esc(W.opF || '')}" placeholder="Filter by customer, ref…" aria-label="Filter"></label></div>
    ${tbl([['Ref'], ['Customer'], ['Service', 'hm'], ['Status'], ['Agent', 'hm'], ['SLA', 'hm'], ['Fee', 'hm rt']], rows.map((f) => `<tr data-href="${B()}case/${f.id}/"${late(f) ? ' class="hl"' : ''}>${td(ref(f), 'mono')}${td(nameCell(f))}${td(esc(svc(f)), 'hm')}${td(stPill(f))}${td(who(f.assignee), 'hm')}${td(slaTxt(f), 'hm')}${td(f.amount_ngn != null ? money(f.amount_ngn) : '—', 'hm rt')}</tr>`), mine ? 'No open cases are assigned to you. Pick some from the queue.' : 'Nothing here.')}`);
}


// Everything the customer typed into a filing, so nothing entered in the app is hidden from staff.
const DLABEL = { bank_account: 'Business bank account', want: 'Wants an account', names: 'Proposed names', reserved_name: 'Reserved name', type: 'Type', bn_type: 'Business name type', category: 'Category', activity: 'Main activity', description: 'What the business does', commencement: 'Start date', email: 'Email', phone: 'Phone', address: 'Address', proprietors: 'Proprietors', directors: 'Directors', secretary: 'Company secretary', share_capital: 'Share capital', shares: 'Shares', signed: 'Signed declaration', extras_ngn: 'Add-ons', pay_method: 'Payment method', prompt: 'What they asked Encirco AI', bank: 'Bank', account_type: 'Account type', signatories: 'Signatories', rule: 'Signing rule', business_id: 'Business', mark: 'Mark', mark_type: 'Mark type', classes: 'Classes', goods: 'Goods and services', owner: 'Owner', info: 'Extra information', domain: 'Domain', plan: 'Plan', count: 'Mailboxes', mailboxes: 'Mailboxes', first: 'First name', last: 'Last name', middle: 'Middle name', name: 'Name', dob: 'Date of birth', gender: 'Gender', nationality: 'Nationality', nin: 'NIN', bvn: 'BVN', occupation: 'Occupation', role: 'Role', street: 'Street', city: 'City', state: 'State', lga: 'LGA', mode: 'Mode', units: 'Units', percent: 'Share %', title: 'Title', rc_number: 'RC or BN number', team_size: 'Team size', tin: 'TIN', industry: 'Industry', created: 'Added' };
const DSKIP = /^(id|precheck_|prechecked$|ai_plan_ok$|step$)/;
const dlabel = (k) => DLABEL[k] || (k.charAt(0).toUpperCase() + k.slice(1)).replace(/_/g, ' ');
function dval(k, v) {
  if (v == null || v === '') return '';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (/_ngn$/.test(k) && typeof v === 'number') return money(v);
  if (Array.isArray(v)) {
    if (v.every((x) => x == null || typeof x !== 'object')) return esc(v.filter((x) => x != null && x !== '').join(', '));
    return v.map((x, i) => `<div class="op-dsub"><b>${esc(x?.first || x?.name ? `${x.first || ''} ${x.last || ''}`.trim() || x.name : `#${i + 1}`)}</b>${dlist(x)}</div>`).join('');
  }
  if (typeof v === 'object') return dlist(v);
  if (k === 'business_id') return esc(O.biz?.find((b) => b.id === v)?.name || v);
  return esc(String(v));
}
function dlist(o) {
  const rows = Object.entries(o || {}).filter(([k, v]) => !DSKIP.test(k) && v != null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => [k, dval(k, v)]).filter(([, v]) => v);
  return rows.length ? `<div class="op-dl">${rows.map(([k, v]) => `<div class="op-kv"><span>${esc(dlabel(k))}</span><span>${v}</span></div>`).join('')}</div>` : '';
}

// Image previews for documents: signed URLs fetched after render.
async function fillThumbs() {
  for (const im of document.querySelectorAll('img[data-thumb]:not([src])')) {
    try { const { data } = await sb.storage.from('enc-vault').createSignedUrl(im.dataset.thumb, 600); if (data?.signedUrl) im.src = data.signedUrl; } catch { /* keep the placeholder */ }
  }
}


// ---------- What the customer entered, in order ----------
// Each row can be copied, and queried on its own when the filing is still open.
// Add the suffix (LIMITED, LTD, ENTERPRISES…) only when the name doesn't already end with it.
const withSuffix = (n, sfx) => { const a = String(n || '').trim(), b = String(sfx || '').trim(); if (!b) return a; const norm = (x) => x.toLowerCase().replace(/[^a-z]/g, ''); const end = norm(a); return end.endsWith(norm(b)) || (norm(b) === 'limited' && /(limited|ltd)$/.test(end)) ? a : `${a} ${b}`; };
const BANKN_ = { gtbank: 'GTBank', moniepoint: 'Moniepoint', sterling: 'Sterling', uba: 'UBA', premiumtrust: 'PremiumTrust' };
function orderly(f, d, D_, canQ) {
  const row = (label, val, q) => { const v = val == null || val === '' ? '' : String(val); return `<div class="op-or"><span class="l">${esc(label)}</span><span class="v">${v ? esc(v) : '<i>Not given</i>'}</span><span class="a">${v ? `<button type="button" class="b b-ghost b-sm" data-op="copy" data-v="${esc(v)}" aria-label="Copy ${esc(label)}">${di('copy', 14)}</button>` : ''}${canQ ? `<button type="button" class="b b-ghost b-sm" data-op="fqpick" data-t="${esc(q || '')}" data-l="${esc(label)}">Query</button>` : ''}</span></div>`; };
  const sec = (title, body) => (body ? `<section class="op-osec"><h3>${esc(title)}</h3>${body}</section>` : '');
  const docOf = (p, kinds) => D_.find((x) => kinds.includes(x.kind) && (x.person === p.id || x.person === `${p.first || ''} ${p.last || ''}`.trim() || x.person === p.name));
  const thumbs = (p) => [['NIN slip', ['nin', 'nin_slip']], ['Passport photo', ['photo', 'passport_photo']], ['Signature', ['signature']]].map(([t, k]) => { const x = docOf(p, k); return `<div class="op-oth">${x ? `<button type="button" class="op-thumb sm" data-op="view" data-path="${esc(x.path)}" aria-label="Open ${t}">${/\.(jpe?g|png|webp|gif)$/i.test(x.path || '') ? `<img alt="" data-thumb="${esc(x.path)}">` : di('file', 18)}</button>` : '<span class="op-thumb sm none">Missing</span>'}<small>${t}${x?.verified ? ' · verified' : ''}</small>${canQ ? `<button type="button" class="b b-ghost b-sm" data-op="fqpick" data-t="person|${k[0] === 'nin' ? 'nin_slip' : k[0]}|${esc(p.id || '')}|upload" data-l="${esc(t)}">Query</button>` : ''}</div>`; }).join('');
  const slug = f.filing_slug;
  if (slug === 'company' || slug === 'business-name') {
    const co = slug === 'company', a = d.address || {};
    const ppl = d.directors || d.proprietors || [];
    return (d.customer ? sec('Customer (filed by a marketer)', row('Name', d.customer.name) + row('Email', d.customer.email) + row('Phone', d.customer.phone)) : '') + sec('Business', row('Type', co ? 'Limited company' : 'Business name') + row('First name choice', d.names?.[0], 'name|n1||text') + row('Second name choice', d.names?.[1], 'name|n2||text') + (d.reserved_name ? row('Reserved name', d.reserved_name) : '') + row('Main activity', d.activity, 'details|activity||text') + row('What the business does', d.description, 'details|description||text') + (co ? row('Share capital', d.share_capital ? money(d.share_capital) : '', 'other|note||text') : ''))
      + sec('Address and contact', row('Registered address', a.street, 'details|street||text') + row('State', a.state, 'details|state||text') + row('Business email', d.email, 'details|email||text') + row('Business phone', d.phone, 'details|phone||text'))
      + ppl.map((p, i) => sec(`${co ? 'Director / shareholder' : 'Proprietor'} ${i + 1}: ${`${p.first || ''} ${p.last || ''}`.trim() || p.name || ''}`,
        [['First name', 'first'], ['Surname', 'last'], ['Other names', 'other'], ['Role', 'role'], ['Date of birth', 'dob'], ['Gender', 'gender'], ['Nationality', 'nationality'], ['State of origin', 'origin'], ['Occupation', 'occupation'], ['Phone', 'phone'], ['Email', 'email'], ['NIN', 'nin']].map(([t, k]) => row(t, p[k], `person|${k}|${p.id || ''}|text`)).join('')
        + row('Home address', [p.house, p.street, p.city, p.res_state, p.country].filter(Boolean).join(', '), `person|street|${p.id || ''}|text`)
        + (co && (p.shares || p.pct) ? row('Shares', `${p.shares ? `${Number(p.shares).toLocaleString()} shares` : ''}${p.pct ? ` (${p.pct}%)` : ''}`.trim()) : '')
        + (p.invite?.status ? row('Invite', p.invite.status === 'invited' ? `Invited, waiting (${p.invite.email || p.email || ''})` : 'Filled in by them') : '')
        + `<div class="op-othr">${thumbs(p)}</div>`)).join('')
      + (co && (d.shareholders || []).filter((x) => !ppl.some((p) => `${p.first || ''} ${p.last || ''}`.trim() === x.name)).length ? sec('Other shareholders', d.shareholders.filter((x) => !ppl.some((p) => `${p.first || ''} ${p.last || ''}`.trim() === x.name)).map((x) => row(x.name || 'Shareholder', `${x.shares ? `${Number(x.shares).toLocaleString()} shares` : ''}${x.pct ? ` (${x.pct}%)` : ''}`)).join('')) : '')
      + (d.secretary && typeof d.secretary === 'object' ? sec('Company secretary', row('Name', d.secretary.name || d.secretary.person_id) + row('Email', d.secretary.email) + row('Phone', d.secretary.phone)) : '')
      + (d.witness ? sec('Witness', d.witness.by === 'own' ? row('Name', d.witness.name, 'witness|name||text') + row('Address', d.witness.address, 'witness|address||text') + row('Occupation', d.witness.occupation, 'witness|occupation||text') + row('Phone', d.witness.phone, 'witness|phone||text') : row('Witness', 'Encirco provides the witness')) : '')
      + sec('Business bank account', d.bank_account?.want ? row('Bank', BANKN_[d.bank_account.bank] || d.bank_account.bank) + row('BVN', d.bank_account.bvn) : row('Business account', d.bank_account ? 'Not now' : ''));
  }
  if (slug === 'scuml') {
    const i = d.info || {}, r = d.director || {}, cb = d.cust_business || {};
    return sec('Business', (cb.kind ? row('Type', cb.kind === 'business-name' ? 'Business name' : 'Limited company') + row(cb.kind === 'business-name' ? 'BN number' : 'RC number', cb.number) : '') + row('Company TIN', i.tin, 'other|note||text') + row('Company address', i.address, 'other|note||text') + row('State', i.state) + row('Nature of business', i.activity, 'other|note||text'))
      + sec('Director', row('Full name', r.name) + row('NIN', r.nin) + row('BVN', r.bvn) + row('Bank', r.bank) + row('Account number', r.account) + row('Account name', r.account_name) + row('Email', r.email) + row('Phone', r.phone))
      + (d.consent_at ? sec('Consent', row('Agreed', new Date(d.consent_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))) : '');
  }
  if (slug === 'trademark') {
    return sec('The mark', row('Mark', d.mark) + row('Type', d.mark_type === 'logo' ? 'Logo' : 'Word mark') + row('Classes', (d.classes || []).join(', ')) + row('Goods or services', d.goods || d.description))
      + sec('Owner', row('Owner', d.owner === 'me' ? 'The customer personally' : d.owner === 'business' ? 'The business' : d.owner) + row('Address', typeof d.address === 'string' ? d.address : d.address?.street) + row('State', d.state || d.address?.state)) + (d.consent_at ? sec('Consent', row('Agreed', new Date(d.consent_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))) : '');
  }
  return '';
}

// ---------- AD3 · Case review ----------
async function caseView(id) {
  const f = O.f.find((x) => x.id === id) || (await sb.from('enc_filings').select(FSEL).eq('id', id).maybeSingle()).data;
  if (!f) return shell('queue', [['Filings queue', `${B()}queue/`], ['Not found']], '<p>Case not found.</p>');
  if (!O.f.includes(f)) O.f.push(f);
  const fqR = await sb.from('enc_filing_queries').select('*').eq('filing_id', f.id).order('created_at', { ascending: false });
  const ncR = await sb.from('enc_name_checks').select('*').eq('filing_id', f.id).order('created_at', { ascending: false }).limit(1);
  const NC = ncR.data?.[0] || null; if (NC) O.nameRows = [...(O.nameRows || []).filter((x) => x.id !== NC.id), NC];
  const FQ = fqR.data || [];
  const [docs, ev, notes, prof] = await Promise.all([sb.from('enc_documents').select('*').eq('filing_id', f.id).order('created_at'), sb.from('enc_filing_events').select('*').eq('filing_id', f.id).order('created_at', { ascending: false }).limit(40), sb.from('enc_staff_notes').select('*').eq('filing_id', f.id).order('created_at', { ascending: false }), sb.from('enc_profiles').select('full_name, phone, plan').eq('id', f.owner_id).maybeSingle()]);
  const D_ = docs.data || [], d = f.data || {}, p = prof.data || {};
  const dirs = d.directors || d.proprietors || [];
  const people = dirs.map((x) => ({ id: x.id, name: `${x.first || ''} ${x.last || ''}`.trim() || x.name || 'Person' }));
  const checks = [
    [f.payment_status === 'paid', 'Payment received', f.payment_status === 'paid' ? `${money(f.amount_ngn || 0)} · ${f.payment_method || 'paid'}` : f.payment_status === 'awaiting' ? `Customer says paid by ${f.payment_method || 'transfer'}, confirm` : 'Not paid'],
    ...(['company', 'business-name'].includes(f.filing_slug) ? [[!!d.reserved_name, 'Name reserved', d.reserved_name || 'No reserved name yet']] : []),
    ...(people.length ? [[people.every((x) => ['nin', 'photo', 'signature'].every((k) => D_.some((doc) => (doc.person === x.id || doc.person === x.name) && doc.kind === k))), 'Every person has a NIN slip, passport photo and signature', `${people.filter((x) => ['nin', 'photo', 'signature'].every((k) => D_.some((doc) => (doc.person === x.id || doc.person === x.name) && doc.kind === k))).length} of ${people.length} complete`],
      [D_.filter((x) => ['nin', 'signature', 'photo', 'id'].includes(x.kind)).every((x) => x.verified) && D_.length > 0, 'Identity documents verified', `${D_.filter((x) => x.verified).length} of ${D_.length} verified`]] : []),
    [!late(f), 'Within SLA', open(f) ? `Day ${days(start(f)) + 1} of ${sla(f.filing_slug)}` : 'Closed'],
  ];
  const bad = checks.filter((c) => !c[0]).length;
  const st = f.status;
  const acts = [];
  const payAct = (f.payment_status === 'awaiting' || f.payment_status === 'unpaid') ? `<button class="b b-blue" type="button" data-op="paid" style="width:100%">Confirm payment received</button>` : '';
  const filedAct = (st === 'submitted' && f.payment_status === 'paid') ? `<form class="op-form" data-opform="filed"><label>Registry reference (optional)</label><div class="op-in"><input name="ref" maxlength="60" placeholder="e.g. CAC-ONL-77120"></div><button class="b b-blue" type="submit" style="width:100%">Mark filed with ${agency(f)}</button></form>` : '';
  if (st === 'in_review' || st === 'submitted') acts.push(`<details><summary class="b b-line" style="width:100%;justify-content:center;list-style:none">Raise a query</summary><form class="op-form" data-opform="query" style="margin-top:8px"><div class="op-in"><textarea name="q" rows="3" maxlength="2000" placeholder="What the customer needs to fix or send" required></textarea></div><button class="b b-dark b-sm" type="submit">Send query to customer</button></form></details>`);
  const approveAct = (st === 'in_review') ? `<form class="op-form" data-opform="approve">${['company', 'business-name'].includes(f.filing_slug) ? `<label>${f.filing_slug === 'company' ? 'RC number' : 'BN number'}</label><div class="op-in"><input name="rc" maxlength="30" required placeholder="${f.filing_slug === 'company' ? '7741029' : 'BN 3618842'}"></div>` : ''}${(APPROVE_FILES[f.filing_slug] || APPROVE_FILES._).map(([n, t, req]) => `<label>${t}${req ? '' : ' <span style="color:var(--f);font-weight:400">(if you have it)</span>'}</label><div class="op-in" style="padding:6px 12px"><input type="file" name="${n}" accept="application/pdf,image/png,image/jpeg,image/webp"${req ? ' required' : ''}></div>`).join('')}<p class="op-sub" style="margin:0">These go straight into the customer’s vault.</p><button class="b b-dark b-sm" type="submit">Approve and notify customer</button></form>` : '';
  if (st === 'query') acts.push(`<button class="b b-line" type="button" data-op="resume" style="width:100%">Customer fixed it · back to review</button>`);
  // Query any one part of the filing: a field, a person's detail or a document. The customer (or the invited person) fixes just that.
  const T_ = [['name|n1||text', 'Company name (first choice)'], ['name|n2||text', 'Second name choice'], ['details|activity||text', 'What the business does'], ['details|description||text', 'Business description'],
    ['details|street||text', 'Registered address'], ['details|state||text', 'Registered address state'], ['details|email||text', 'Business email'], ['details|phone||text', 'Business phone'],
    ...dirs.flatMap((x) => { const n = `${x.first || ''} ${x.last || ''}`.trim() || x.name || 'Person'; return [['first', 'first name'], ['last', 'surname'], ['other', 'other names'], ['dob', 'date of birth'], ['gender', 'gender'], ['nationality', 'nationality'], ['origin', 'state of origin'], ['occupation', 'occupation'], ['phone', 'phone'], ['email', 'email'], ['nin', 'NIN'], ['street', 'home address'], ['city', 'city'], ['res_state', 'state of residence']].map(([k, t]) => [`person|${k}|${x.id}|text`, `${n}: ${t}`]).concat([[`person|nin_slip|${x.id}|upload`, `${n}: NIN slip (upload)`], [`person|signature|${x.id}|upload`, `${n}: signature (upload)`], [`person|photo|${x.id}|upload`, `${n}: passport photo (upload)`]]); }),
    ...(d.witness?.by === 'own' ? [['witness|name||text', 'Witness name'], ['witness|address||text', 'Witness address'], ['witness|occupation||text', 'Witness occupation'], ['witness|phone||text', 'Witness phone']] : []),
    ['document|other||upload', 'Another document (upload)'], ['other|note||text', 'Something else (typed answer)']];
  if (open(f) || st === 'submitted' || st === 'draft') acts.push(`<details${W.opFq ? ' open' : ''}><summary class="b b-line" style="width:100%;justify-content:center;list-style:none">Query something specific</summary><form class="op-form" data-opform="fq" style="margin-top:8px"><label>What needs fixing</label><div class="op-in"><select name="t">${T_.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></div><label>Tell them what’s wrong</label><div class="op-in"><textarea name="m" rows="3" maxlength="1000" required placeholder="e.g. The NIN doesn’t match the name on the slip. Please check it."></textarea></div><button class="b b-blue" type="submit" style="width:100%">Send query</button></form></details>`);
  if (open(f)) acts.push(`<button class="b b-ghost b-sm" type="button" data-op="reject" style="color:var(--rd)">${W.opRej === f.id ? 'Click again to reject' : 'Reject'}</button>`);
  // Step by step: what the team does on this filing, in order. Each step done ticks the matching step for the customer.
  const reg = ['company', 'business-name'].includes(f.filing_slug);
  const idsOk = !!d.docs_checked || D_.length > 0 && D_.filter((x) => ['nin', 'signature', 'photo', 'id', 'nin_slip', 'owner_id', 'cac', 'status', 'memart', 'tin_slip'].includes(x.kind)).every((x) => x.verified);
  const nameDone = !!(d.reserved_name || NC?.status === 'reserved');
  const filedDone = (Boolean(f.registry_ref) || ['in_review', 'approved'].includes(f.status) || (f.status === 'query' && f.data?.pre_query_status === 'in_review'));
  const nameForm = !NC ? `<p class="op-sub">The name check starts once payment clears.</p>` : NC.status === 'queried' ? `<p class="op-sub">Queried: ${esc(NC.reason || '')}. Waiting for the customer to pick another name.</p>` : `<div class="op-bar"><a class="b b-line b-sm" href="https://search.cac.gov.ng/home" target="_blank" rel="noopener">${di('external', 14)}Search the CAC register</a></div>
      <form class="op-form" data-opform="reserve" data-id="${NC.id}"><label>Available, reserve</label><div class="op-opts">${(NC.names || []).map((n, i) => { const full = withSuffix(n, NC.suffix); return `<label><input type="radio" name="name" value="${esc(full)}"${i ? '' : ' checked'}>${esc(full)}</label>`; }).join('')}</div><div class="op-in"><input name="no" maxlength="40" placeholder="CAC reservation number"></div><button class="b b-blue" type="submit">Reserve name</button></form>
      <details><summary class="b b-line b-sm" style="list-style:none">Not available, query it</summary><form class="op-form" data-opform="nquery" data-id="${NC.id}" style="margin-top:8px"><div class="op-in"><select name="why"><option>Too similar to an existing name</option><option>Contains a restricted word</option><option>Needs consent from a regulator</option><option>Offensive or misleading</option></select>${di('down', 14)}</div><div class="op-in"><input name="detail" maxlength="400" placeholder="Details, e.g. the existing name and RC"></div><div class="op-in"><input name="s1" maxlength="80" placeholder="Suggestion 1 (optional)"></div><div class="op-in"><input name="s2" maxlength="80" placeholder="Suggestion 2 (optional)"></div><button class="b b-dark b-sm" type="submit">Send to customer</button></form></details>`;
  const STEPS = [
    ['Payment confirmed', 'Customer sees “Paid and submitted”', f.payment_status === 'paid', payAct || `<p class="op-sub">${f.payment_status === 'paid' ? `${money(f.amount_ngn || 0)} received` : 'Waiting for the customer to pay.'}</p>`],
    ['Documents checked', 'Customer sees “Documents checked”', idsOk, `<p class="op-sub">${D_.filter((x) => x.verified).length} of ${D_.length} verified. Open and verify each one under Documents below${people.length ? ', and make sure every person has a NIN slip, passport photo and signature' : ''}.</p>`],
    ...(reg ? [['Name reserved with CAC', 'Customer sees “Name reserved” and gets an email', nameDone, nameDone ? `<p class="op-sub">${esc(d.reserved_name || NC?.reserved_name || '')}${NC?.reservation_no ? ` · ${esc(NC.reservation_no)}` : ''}</p>` : nameForm]] : []),
    [`Filed with ${agency(f)}`, `Customer sees “${{ scuml: 'In review', trademark: 'Filed' }[f.filing_slug] || `Filed with ${agency(f)}`}”`, filedDone, filedDone ? `<p class="op-sub">${f.registry_ref ? `Reference ${esc(f.registry_ref)}` : 'Filed'}</p>` : reg && !nameDone ? '<p class="op-sub">Reserve the name first.</p>' : filedAct || `<p class="op-sub">Do the steps above first.</p>`],
    ...(f.filing_slug === 'trademark' ? [
      ['Acknowledgement letter', 'Customer sees “Acknowledgement letter”', !!d.ack || st === 'approved', d.ack || st === 'approved' ? '<p class="op-sub">Received</p>' : filedDone ? '<button class="b b-blue b-sm" type="button" data-op="tmack">Mark acknowledgement received</button>' : '<p class="op-sub">After filing.</p>'],
      ['Published in the Trademark Journal', 'Customer sees “Published in the Trademark Journal”', !!d.published || st === 'approved', d.published || st === 'approved' ? '<p class="op-sub">Published</p>' : d.ack ? '<button class="b b-blue b-sm" type="button" data-op="tmpub">Mark published</button>' : '<p class="op-sub">After the acknowledgement.</p>'],
    ] : []),
    [reg ? 'Approved, certificate uploaded' : 'Approved, certificate uploaded', `Customer sees “${{ scuml: 'Certificate issued', trademark: 'Certificate' }[f.filing_slug] || (reg ? 'Certificate and documents' : 'Done')}” and gets them in their Vault`, st === 'approved', st === 'approved' ? `<p class="op-sub">${f.rc_number ? esc(rcTxt(f.rc_number)) : 'Approved'}</p>` : approveAct || `<p class="op-sub">After you mark it filed, the ${f.filing_slug === 'company' ? 'RC' : f.filing_slug === 'business-name' ? 'BN' : 'reference'} number and document uploads (certificate, TIN slip, status report, MEMART) appear here.</p>`],
  ];
  const BA = d.bank_account?.want ? d.bank_account : null;
  const BANKN = { gtbank: 'GTBank', moniepoint: 'Moniepoint', sterling: 'Sterling', uba: 'UBA', premiumtrust: 'PremiumTrust' };
  const curStep = STEPS.findIndex((x) => !x[2]);
  const stepsHtml = `<div class="op-card op-steps"><h2 class="op-ct">Steps</h2>${STEPS.map(([t, sub, done, body], i) => `<div class="op-step ${done ? 'done' : i === curStep ? 'cur' : 'later'}"><span class="n">${done ? di('checkc', 16) : i + 1}</span><div class="c"><b>${esc(t)}</b><small>${esc(sub)}</small>${done ? body : `<div class="op-stepbody">${body}</div>`}</div></div>`).join('')}${BA ? `<div class="op-step ${st === 'approved' ? 'cur' : 'later'}"><span class="n">${di('wallet', 14)}</span><div class="c"><b>Then: open a business account at ${esc(BANKN[BA.bank] || BA.bank || 'the bank')}</b><small>The customer asked for it during registration. BVN ${esc(BA.bvn || '—')}</small><div class="op-stepbody"><p class="op-sub">Once approved, send the certificate, status report, MEMART and this BVN to the bank.</p></div></div></div>` : ''}</div>`;
  setTimeout(fillThumbs, 0);
  shell('queue', [['Filings queue', `${B()}queue/`], [ref(f)]], `<div class="op-case"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">
      ${head(`${esc(cust(f))} · ${esc(svc(f))}${f.partner?.name ? ` · via API (${esc(f.partner.name)})` : ''}`, `${ref(f)}${f.businesses?.rc_number ? ` · ${esc(rcTxt(f.businesses.rc_number))}` : ''} · submitted ${f.submitted_at ? `${days(f.submitted_at)} day${days(f.submitted_at) === 1 ? '' : 's'} ago` : '—'}${f.registry_ref ? ` · ${esc(agency(f))} ref ${esc(f.registry_ref)}` : ''}`, bad ? pill('r', 'alert', `${bad} issue${bad === 1 ? '' : 's'}`) : pill('g', 'checkc', 'All clear'))}
      ${f.query_text && st === 'query' ? `<div class="op-ban">${di('alert', 16)}<span><b>Open query:</b> ${esc(f.query_text)}</span></div>` : ''}
      ${stepsHtml}
      <div class="op-checks"><b>Pre-check · ${checks.length} checks, ${bad} issue${bad === 1 ? '' : 's'}</b>${checks.map(([ok, t, s]) => `<div class="${ok ? '' : 'x'}">${di(ok ? 'checkc' : 'alert', 18)}<span>${esc(t)}</span><small>${esc(s)}</small></div>`).join('')}</div>
      ${FQ.length ? `<h2 class="op-h2">Queries on this filing</h2><div class="op-card" style="gap:10px">${FQ.map((q) => `<div class="op-fq ${q.status}"><div><b>${esc(q.label)}</b> ${q.status === 'open' ? opPl('a', 'Waiting on customer') : q.status === 'answered' ? opPl('b', 'Answered') : opPl('g', 'Resolved')}</div><small>${esc(q.message)}</small>${q.answer_text ? `<p><b>Answer:</b> ${esc(q.answer_text)}</p>` : ''}${q.answer_doc ? `<p><b>Answer:</b> uploaded a file${(() => { const dd = D_.find((x) => x.id === q.answer_doc); return dd ? ` <button class="b b-ghost b-sm" type="button" data-op="view" data-path="${esc(dd.path)}">Open</button>` : ''; })()}</p>` : ''}${q.status === 'answered' ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="b b-blue b-sm" type="button" data-op="fqok" data-id="${q.id}">Looks right</button><button class="b b-line b-sm" type="button" data-op="fqre" data-id="${q.id}">Still wrong, ask again</button></div>` : ''}${W.opFqRe === q.id ? `<form class="op-form" data-opform="fqre" data-id="${q.id}"><div class="op-in"><textarea name="m" rows="2" maxlength="1000" required placeholder="What’s still wrong?"></textarea></div><button class="b b-blue b-sm" type="submit">Ask again</button></form>` : ''}</div>`).join('')}</div>` : ''}
      <h2 class="op-h2">Documents</h2>
      ${D_.length ? `<div class="op-docs">${D_.map((x) => { const nm = String(x.name || ''); const who = people.find((p_) => p_.id === x.person || p_.name === x.person)?.name || (x.person && !/^[0-9a-f-]{36}$/.test(x.person) ? x.person : ''); const lbl = DOCKIND[x.kind] || nm.split(', ').pop() || 'Document'; const img = /\.(jpe?g|png|webp|gif|heic)$/i.test(x.path || ''); return `<div class="op-doc"><button type="button" class="op-thumb" data-op="view" data-path="${esc(x.path || '')}" aria-label="Open ${esc(lbl)}">${img ? `<img alt="" data-thumb="${esc(x.path)}">` : `<span>${di('file', 22)}<small>${esc((x.path || '').split('.').pop().toUpperCase() || 'FILE')}</small></span>`}</button><div class="op-docm"><b>${esc(lbl)}</b><small>${esc(who || (x.verified ? 'From Encirco' : 'Uploaded by customer'))}</small></div><div class="op-doca">${x.verified ? pill('g', 'checkc', 'Verified') : `<button class="b b-line b-sm" type="button" data-op="verify" data-id="${x.id}">Verify</button>`}${x.path ? `<button class="b b-ghost b-sm" type="button" data-op="view" data-path="${esc(x.path)}">Open</button>` : ''}</div></div>`; }).join('')}</div>` : '<p class="op-sub">No documents on this filing yet.</p>'}
      <h2 class="op-h2">Filing details</h2><div class="op-card">${[['Service', svc(f)], ['Name', d.reserved_name || d.names?.join(' / ') || d.name || cust(f)], ['People', people.map((x) => x.name).join(', ') || '—'], ['Address', d.address ? [d.address.street, d.address.city, d.address.state].filter(Boolean).join(', ') || (d.address.mode === 'virtual' ? 'Encirco virtual office' : '—') : '—'], ['Share capital', d.share_capital ? `₦${N(String(d.share_capital).replace(/\D/g, ''))}` : '—'], ['Mode', f.mode === 'ai' ? 'Started with Encirco AI' : 'Form']].map(([k, v]) => `<div class="op-kv"><span>${k}</span><span>${esc(v)}</span></div>`).join('')}</div>
      <h2 class="op-h2">What the customer entered</h2>${(() => { const o = orderly(f, d, D_, open(f) || st === 'submitted' || st === 'draft'); return o ? `<div class="op-card op-ord">${o}</div><details class="op-raw"><summary>Every field, as saved</summary><div class="op-card">${dlist(d)}</div></details>` : `<div class="op-card">${dlist(d) || '<p class="op-empty" style="padding:8px 0">Nothing entered yet.</p>'}</div>`; })()}
      <h2 class="op-h2">Timeline</h2><div class="op-card op-tl">${(ev.data || []).map((e) => `<div><small>${dt(e.created_at)}</small><span>${esc(e.title)}${e.detail ? `<em>${esc(e.detail)}</em>` : ''}${e.actor ? `<em>by ${esc(e.actor)}</em>` : ''}</span></div>`).join('') || '<p class="op-empty" style="padding:8px 0">No events yet.</p>'}</div>
    </div>
    <aside class="op-side"><div class="op-card"><h2>Actions</h2>${acts.join('') || '<p style="margin:0;font-size:13px;color:var(--m)">Nothing to do, this case is closed.</p>'}
      <div class="op-in"><select data-op="assign" aria-label="Assign to">${['', ...O.staff.map((s) => s.user_id)].map((u) => `<option value="${u}"${u === (f.assignee || '') ? ' selected' : ''}>${u ? esc(staffName(u)) : 'Unassigned'}</option>`).join('')}</select>${di('down', 14)}</div></div>
      <div class="op-card">${[...(d.customer ? [['Customer', d.customer.name || '—'], ['Customer email', d.customer.email || '—'], ['Filed by', `${p.full_name || 'Marketer'} (partner)${p.phone ? ` · ${p.phone}` : ''}`]] : [['Customer', cust(f)], ['Contact', [p.full_name, p.phone].filter(Boolean).join(' · ') || '—']]), ['Plan', p.plan ? p.plan[0].toUpperCase() + p.plan.slice(1) : '—'], ['Paid', f.payment_status === 'paid' ? `${money(f.amount_ngn || 0)} · ${f.payment_method || ''}` : f.payment_status], ['Agent', staffName(f.assignee) || 'Unassigned'], ['SLA', open(f) ? `Day ${days(start(f)) + 1} of ${sla(f.filing_slug)}` : '—']].map(([k, v]) => `<div class="op-kv"><span>${k}</span><span>${esc(v)}</span></div>`).join('')}<a class="b b-ghost b-sm" href="${B()}customer/${f.owner_id}/" data-link style="align-self:flex-start">Customer 360</a></div>
      <div class="op-card"><h2>Internal notes</h2>${(notes.data || []).map((n) => `<div class="op-note"><small>${esc(staffName(n.author) || 'Staff')} · ${age(n.created_at)}</small><p>${esc(n.body)}</p></div>`).join('')}<form class="op-form" data-opform="note"><div class="op-in"><textarea name="body" rows="2" maxlength="2000" placeholder="Add a note… only staff see these"></textarea></div><button class="b b-line b-sm" type="submit" style="align-self:flex-start">Add note</button></form></div>
    </aside></div>`, 'case');
  W.opCase = f;
}

// ---------- AD4 · Queries ----------
function queries() {
  const rows = O.f.filter((f) => f.status === 'query').sort((a, b) => new Date(a.updated_at) - new Date(b.updated_at));
  const answered = O.f.filter((f) => f.status === 'in_review' && f.query_text);
  shell('queries', [['Queries']], `${head('Queries', 'Questions raised by CAC, EFCC and the Trademarks Registry, and what the customer needs to fix. Customers answer from their filing; it comes back to review.')}
    <nav class="op-tabs"><a href="${B()}queries/" data-link aria-current="page">Open<span>${rows.length}</span></a></nav>
    ${tbl([['Case'], ['Query'], ['Raised', 'hm'], ['Agent', 'hm'], ['']], rows.map((f) => `<tr data-href="${B()}case/${f.id}/">${td(`<div class="op-n"><b>${ref(f)}</b><small>${esc(cust(f))} · ${esc(agency(f))}</small></div>`)}${td(`<span style="white-space:normal">${esc(f.query_text || '—')}</span>`)}${td(`<span style="color:${days(f.updated_at) >= 5 ? 'var(--rd)' : days(f.updated_at) >= 2 ? 'var(--am)' : 'inherit'}">${age(f.updated_at)} ago</span>`, 'hm')}${td(who(f.assignee), 'hm')}${td(`<a class="b b-line b-sm" href="${B()}case/${f.id}/" data-link>Open</a>`, 'rt')}</tr>`), 'No open queries.')}
    ${answered.length ? `<div class="op-ban grey">${di('info', 16)}<span>${answered.length} case${answered.length === 1 ? ' has' : 's have'} an answered query back in review.</span></div>` : ''}`);
}

// ---------- AD5 · KYC review ----------
async function kyc(docId) {
  const { data, error } = await sb.from('enc_documents').select('*').in('kind', ['nin', 'photo', 'signature', 'id']).eq('verified', false).order('created_at').limit(300);
  if (error) throw error;
  const byP = new Map();
  for (const x of (data || []).filter((d) => d.filing_id)) { const k = `${x.filing_id}:${x.person}`; if (!byP.has(k)) byP.set(k, []); byP.get(k).push(x); }
  const groups = [...byP.values()]; W.opKyc = groups.length;
  const cur = groups.find((g) => g.some((x) => x.id === docId)) || groups[0];
  const fOf = (g) => O.f.find((f) => f.id === g[0].filing_id);
  const pName = (g) => { const f = fOf(g); const ds = f?.data?.directors || f?.data?.proprietors || []; const p = ds.find((x) => x.id === g[0].person); return p ? `${p.first || ''} ${p.last || ''}`.trim() || p.name : g[0].person || 'Person'; };
  let panel = '<div class="op-card"><p class="op-empty">Nothing waiting for review.</p></div>';
  if (cur) {
    const f = fOf(cur), nm = pName(cur);
    const urls = await Promise.all(cur.map((x) => (x.path ? sb.storage.from('enc-vault').createSignedUrl(x.path, 600).then((r) => r.data?.signedUrl).catch(() => null) : null)));
    panel = `<div class="op-card">${head(esc(nm), `${f ? `${esc(cust(f))} · ${ref(f)}` : 'Filing'}`, pill('a', 'eye', `${cur.length} to check`))}
      <div class="op-ph">${cur.map((x, i) => `<figure><div class="im">${urls[i] && /^image\//.test(x.mime || '') ? `<img src="${esc(urls[i])}" alt="${esc(x.kind)}">` : urls[i] ? `<a href="${esc(urls[i])}" target="_blank" rel="noopener">Open PDF</a>` : 'No file'}</div><b>${esc({ nin: 'NIN slip or card', photo: 'Passport photo', signature: 'Signature', id: 'ID document' }[x.kind] || x.kind)}</b><small>${esc(x.name)} · ${short(x.created_at)}</small></figure>`).join('')}</div>
      <div class="op-ban grey">${di('info', 16)}<span>NIN isn’t checked against NIMC automatically yet. Compare the name and photo by eye; ask for a new upload if anything is unclear.</span></div>
      <div class="op-bar" style="justify-content:flex-end"><button class="b b-line b-sm" type="button" data-op="kycask" data-ids="${cur.map((x) => x.id).join(',')}" data-name="${esc(nm)}">Ask for new documents</button><button class="b b-blue b-sm" type="button" data-op="kycok" data-ids="${cur.map((x) => x.id).join(',')}" data-name="${esc(nm)}">Approve</button></div></div>`;
  }
  shell('kyc', [['KYC reviews'], ...(cur ? [[pName(cur)]] : [])], `<div class="op-kyc"><div class="op-q"><h2 class="op-h2">${groups.length} waiting</h2>${groups.map((g) => { const f = fOf(g); return `<a href="${B()}kyc/${g[0].id}/" data-link${g === cur ? ' aria-current="page"' : ''}><span class="op-av l">${ini(pName(g))}</span><span><b>${esc(pName(g))}</b><small>${f ? esc(cust(f)) : ''} · ${g.length} document${g.length === 1 ? '' : 's'}</small></span></a>`; }).join('') || '<p class="op-empty">All clear.</p>'}</div><div>${panel}</div></div>`, 'case');
}

// ---------- AD6 · Customers & AD7/AD14 · Customer 360 ----------
async function customers() {
  const { data, error } = await sb.rpc('enc_admin_customers'); if (error) throw error;
  const bz = (await sb.from('enc_businesses').select('*')).data || [];
  O.cust = data || []; O.biz = bz;
  const fl = W.opCf || 'all', q = (W.opCq || '').toLowerCase();
  const health = (u) => { const fs = O.f.filter((f) => f.owner_id === u.user_id); return fs.some((f) => f.status === 'query') ? ['p', 'Query open'] : fs.some((f) => f.payment_status === 'awaiting') ? ['a', 'Payment to confirm'] : fs.some(late) ? ['r', 'Over SLA'] : ['g', 'Good']; };
  let rows = O.cust;
  if (fl === 'growth' || fl === 'firms') rows = rows.filter((u) => u.plan === fl);
  if (fl === 'risk') rows = rows.filter((u) => health(u)[0] !== 'g');
  if (fl === 'team') rows = rows.filter((u) => u.staff_role);
  if (q) rows = rows.filter((u) => `${u.full_name} ${u.email} ${u.workspace_name} ${bz.filter((b) => b.owner_id === u.user_id).map((b) => `${b.name} ${b.rc_number}`).join(' ')}`.toLowerCase().includes(q));
  shell('customers', [['Customers']], `${head('Customers', `${N(O.cust.length)} workspaces · ${N(bz.length)} businesses`, `<button class="b b-line b-sm" type="button" data-op="ccsv">${di('download', 14)}Export</button>`)}
    <div class="op-bar">${[['all', 'All'], ['growth', 'Growth'], ['firms', 'Firms'], ['risk', 'Needs attention'], ['team', 'Encirco team']].map(([k, t]) => `<button class="op-chip" type="button" data-op="cf" data-v="${k}" aria-pressed="${fl === k}">${t}</button>`).join('')}<label class="op-search">${di('search', 14)}<input data-opcq value="${esc(W.opCq || '')}" placeholder="Name, email, RC or BN…" aria-label="Search customers"></label></div>
    ${tbl([['Workspace'], ['Businesses', 'hm'], ['Plan', 'hm'], ['Open filings', 'hm'], ['Paid to date', 'hm'], ['Health'], ['Joined', 'hm']], rows.slice(0, 300).map((u) => { const fs = O.f.filter((f) => f.owner_id === u.user_id), h = health(u); return `<tr data-href="${B()}customer/${u.user_id}/">${td(`<div class="op-n"><b>${esc(u.workspace_name || u.full_name || u.email)}${u.staff_role ? ' <span class="op-pl b">Encirco team</span>' : ''}</b><small>${esc(u.email)}</small></div>`)}${td(bz.filter((b) => b.owner_id === u.user_id).length, 'hm')}${td(esc((u.plan || 'starter')[0].toUpperCase() + (u.plan || 'starter').slice(1)), 'hm')}${td(fs.filter(open).length, 'hm')}${td(money(fs.filter((f) => f.payment_status === 'paid').reduce((s, f) => s + (f.amount_ngn || 0), 0)), 'hm')}${td(pill(h[0], h[0] === 'g' ? 'checkc' : 'alert', h[1]))}${td(new Date(u.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }), 'hm')}</tr>`; }), 'No customers match.')}`);
}
async function customer(uid, tab = 'businesses') {
  if (!O.cust) { const { data } = await sb.rpc('enc_admin_customers'); O.cust = data || []; O.biz = (await sb.from('enc_businesses').select('*')).data || []; }
  const u = O.cust.find((x) => x.user_id === uid);
  if (!u) return shell('customers', [['Customers', `${B()}customers/`], ['Not found']], '<p>Customer not found.</p>');
  const [pr, inv, rq, dc, fb, ap] = await Promise.all([
    q(sb.from('enc_profiles').select('*').eq('id', uid).maybeSingle()),
    q(sb.from('enc_invites').select('*').eq('owner_id', uid).order('created_at', { ascending: false })),
    q(sb.from('enc_support_requests').select('*').eq('owner_id', uid).order('created_at', { ascending: false })),
    q(sb.from('enc_documents').select('*').eq('owner_id', uid).order('created_at', { ascending: false }).limit(300)),
    q(sb.from('enc_feedback').select('*').eq('user_id', uid).order('created_at', { ascending: false })),
    q(sb.from('enc_partner_applications').select('*').eq('user_id', uid).order('created_at', { ascending: false })),
  ]);
  const P = pr || {}, ob = P.onboarding || {};
  const bz = O.biz.filter((b) => b.owner_id === uid), fs = O.f.filter((f) => f.owner_id === uid), paid = fs.filter((f) => f.payment_status === 'paid');
  const invs = inv || [], reqs = rq || [], docs = dc || [], fbs = fb || [], apps = ap || [];
  const tot = paid.reduce((s, f) => s + (f.amount_ngn || 0), 0), gov = paid.reduce((s, f) => s + Math.min(f.amount_ngn || 0, price(f.filing_slug).gov_fee_ngn || 0), 0);
  const NEED = { register: 'Register a business', email: 'Business email', trademark: 'Trademark', scuml: 'SCUML certificate', bank: 'Business bank account' };
  const tabs = [['businesses', 'Businesses', bz.length], ['profile', 'Profile', ''], ['filings', 'Filings', fs.length], ['payments', 'Payments', paid.length], ['team', 'Team', invs.length], ['support', 'Support', reqs.length], ['documents', 'Documents', docs.length]];
  const kv = (rows) => `<div class="op-card">${rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => `<div class="op-kv"><span>${esc(k)}</span><span>${v}</span></div>`).join('') || '<p class="op-empty" style="padding:8px 0">Nothing yet.</p>'}</div>`;
  const notif = ob.notif && typeof ob.notif === 'object' ? Object.entries(ob.notif).map(([k, v]) => `${dlabel(k)}: ${v ? 'on' : 'off'}`).join(', ') : '';
  let body;
  if (tab === 'filings') body = tbl([['Ref'], ['Service'], ['Status'], ['Updated', 'hm']], fs.map((f) => `<tr data-href="${B()}case/${f.id}/">${td(ref(f), 'mono')}${td(esc(svc(f)))}${td(stPill(f))}${td(short(f.updated_at), 'hm')}</tr>`), 'No filings.');
  else if (tab === 'payments') body = tbl([['Date'], ['For'], ['Method', 'hm'], ['Amount', 'rt']], paid.map((f) => `<tr data-href="${B()}case/${f.id}/">${td(short(f.paid_at))}${td(`${esc(svc(f))} · ${ref(f)}`)}${td(esc(f.payment_method || '—'), 'hm')}${td(money(f.amount_ngn || 0), 'rt')}</tr>`), 'No payments.');
  else if (tab === 'profile') body = `<h2 class="op-h2">Account</h2>${kv([['Full name', esc(P.full_name || '')], ['Email', esc(u.email || '')], ['Phone', esc(P.phone || '')], ['Role', esc(P.role || '')], ['Country', esc(P.country || '')], ['Workspace', esc(P.workspace_name || '')], ['Plan', esc((P.plan || 'starter')[0].toUpperCase() + (P.plan || 'starter').slice(1))], ['Trial ends', P.trial_ends_at ? short(P.trial_ends_at) : ''], ['Finished onboarding', P.onboarded_at ? short(P.onboarded_at) : 'Not yet'], ['Joined', short(u.created_at)], ['Profile photo', ob.avatar_path ? `<button class="b b-ghost b-sm" type="button" data-op="view" data-path="${esc(ob.avatar_path)}">View photo</button>` : '']])}
      <h2 class="op-h2">What they told us at sign-up</h2>${kv([['What they need', esc((ob.needs || []).map((n) => NEED[n] || n).join(', '))], ['Time zone', esc(ob.tz || '')], ['Notifications', esc(notif)], ['Onboarding step', esc(ob.step || '')]])}
      ${apps.length ? `<h2 class="op-h2">Partner application</h2>${apps.map((a) => kv([['Kind', esc(APPKIND[a.kind] || a.kind || '')], ['Company', esc(a.company || '')], ['Email', esc(a.work_email || a.email || '')], ['Clients', esc(a.clients || '')], ['Status', esc(a.status || '')], ['Sent', short(a.created_at)]])).join('')}` : ''}
      ${fbs.length ? `<h2 class="op-h2">Feedback</h2>${tbl([['Score'], ['What they said'], ['When', 'hm']], fbs.map((x) => `<tr>${td(esc(String(x.score ?? '—')))}${td(`<span style="white-space:normal">${esc(x.body || x.comment || x.text || '')}</span>`)}${td(short(x.created_at), 'hm')}</tr>`), '')}` : ''}`;
  else if (tab === 'team') body = tbl([['Email'], ['Role'], ['Businesses', 'hm'], ['Note', 'hm'], ['Sent', 'hm']], invs.map((i) => `<tr>${td(esc(i.email))}${td(esc(i.role))}${td(esc((i.business_ids || []).map((id) => O.biz.find((b) => b.id === id)?.name || '').filter(Boolean).join(', ') || 'All'), 'hm')}${td(`<span style="white-space:normal">${esc(i.note || '—')}</span>`, 'hm')}${td(short(i.created_at), 'hm')}</tr>`), 'No team invites.');
  else if (tab === 'support') body = tbl([['Request'], ['Topic', 'hm'], ['Status'], ['Sent', 'hm']], reqs.map((r) => `<tr data-href="${B()}inbox/r/${r.id}/">${td(`<div class="op-n"><b>${esc(r.subject)}</b><small>${esc(r.ref || '')}</small></div>`)}${td(esc(TOPIC[r.topic] || r.topic || ''), 'hm')}${td(esc(r.status || ''))}${td(short(r.created_at), 'hm')}</tr>`), 'No support requests.');
  else if (tab === 'documents') body = tbl([['Document'], ['Folder', 'hm'], ['Uploaded', 'hm'], ['']], docs.map((x) => `<tr>${td(`<div class="op-n"><b>${esc(x.name)}</b><small>${esc(x.kind || '')}${x.verified ? ' · verified' : ''}</small></div>`)}${td(esc(x.folder || '—'), 'hm')}${td(short(x.created_at), 'hm')}${td(x.path ? `<button class="b b-ghost b-sm" type="button" data-op="view" data-path="${esc(x.path)}">View</button>` : '', 'rt')}</tr>`), 'No documents.');
  else body = bz.length ? bz.map((b) => `<div class="op-card"><div class="op-n" style="margin-bottom:6px"><b>${esc(b.name)}</b><small>${b.status === 'registered' ? 'Registered' : 'Registering'} · ${fs.filter((f) => f.business_id === b.id && open(f)).length} open filing${fs.filter((f) => f.business_id === b.id && open(f)).length === 1 ? '' : 's'}</small></div>${dlist({ type: b.kind === 'company' ? 'Private company' : b.kind === 'trustees' ? 'Incorporated trustees' : 'Business name', rc_number: b.rc_number ? rcTxt(b.rc_number) : '', industry: b.industry, state: b.state, team_size: b.team_size, tin: b.tin, address: b.address, created: short(b.created_at) })}${b.logo_path ? `<button class="b b-ghost b-sm" type="button" data-op="view" data-path="${esc(b.logo_path)}">View logo</button>` : ''}</div>`).join('') : '<div class="op-card"><p class="op-empty">No businesses.</p></div>';
  shell('customers', [['Customers', `${B()}customers/`], [u.workspace_name || u.full_name || u.email]], `${head(esc(u.workspace_name || u.full_name || u.email), `Owner ${esc(u.full_name || '—')} · ${esc(u.email)}${u.phone ? ` · ${esc(u.phone)}` : ''}${P.role ? ` · ${esc(P.role)}` : ''} · ${esc((u.plan || 'starter')[0].toUpperCase() + (u.plan || 'starter').slice(1))} plan since ${new Date(u.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`, `${isAdmin() ? `<a class="b b-line b-sm" href="${B()}plans/" data-link data-plansq="${esc(u.email)}">Change plan</a>` : ''}<a class="b b-line b-sm" href="/dashboard/?view_as=${esc(uid)}" target="_blank" rel="noopener" title="Opens their app read-only in a new tab">View as customer</a><a class="b b-line b-sm" href="mailto:${esc(u.email)}">${di('message', 14)}Email</a>`)}
    <div class="op-kpis">${kpi('Businesses', bz.length, `${bz.filter((b) => b.kind === 'company').length} Ltd · ${bz.filter((b) => b.kind !== 'company').length} business name`)}${kpi('Filings', fs.length, `${fs.filter(open).length} open · ${fs.filter((f) => f.status === 'approved').length} done`)}${kpi('Lifetime spend', money(tot), `Fees ${big(tot - gov)} · Govt ${big(gov)}`)}${kpi('Last activity', fs[0] ? short(fs[0].updated_at) : '—', fs[0] ? `${esc(svc(fs[0]))} · ${fs[0].status}` : 'No filings yet')}</div>
    <nav class="op-tabs">${tabs.map(([k, t, n]) => `<a href="${B()}customer/${uid}/${k === 'businesses' ? '' : k + '/'}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}${n === '' ? '' : `<span>${n}</span>`}</a>`).join('')}</nav>${body}`);
}

// ---------- AD8 · Payments ----------
function payments(tab = 'confirm') {
  const t = today(), fs = O.f;
  const paidT = fs.filter((f) => f.payment_status === 'paid' && f.paid_at && iso(f.paid_at) === t);
  const aw = fs.filter((f) => f.payment_status === 'awaiting'), ref_ = fs.filter((f) => f.payment_status === 'refunded'), paid = fs.filter((f) => f.payment_status === 'paid');
  const gov = paid.filter((f) => f.status !== 'approved' && f.status !== 'rejected').reduce((s, f) => s + Math.min(f.amount_ngn || 0, price(f.filing_slug).gov_fee_ngn || 0), 0);
  const rows = tab === 'paid' ? paid : tab === 'refunded' ? ref_ : aw;
  const canRefund = ['admin', 'finance'].includes(O.me.role);
  // Paystack mode: test or real money. Loaded once, then refreshed after a switch.
  if (!W.payCfg) {
    W.payCfg = { loading: true };
    sb.functions.invoke('paystack', { body: { action: 'status' } }).then(({ data, error }) => { W.payCfg = error || !data?.mode ? { error: true } : data; rerender(); });
  }
  const pc = W.payCfg, live = pc.mode === 'live', other = live ? 'test' : 'live';
  const modeCard = pc.loading ? '' : pc.error ? `<div class="op-ban grey">${di('info', 16)}<span>We couldn’t read the Paystack mode. Refresh to try again.</span></div>`
    : `<div class="op-card op-pmode${live ? ' live' : ''}"><div class="op-pm-t"><b>${live ? 'Real money' : 'Test mode'}</b><span>${live ? 'Customers and partners pay real money through Paystack.' : 'Paystack test cards only. No real money moves, and payments are marked as test on each filing.'}</span>
      <small>Test key ${pc.keys?.test ? 'set' : '<b class="r">missing</b>'} · Live key ${pc.keys?.live ? 'set' : '<b class="r">missing</b>'}</small></div>
      ${canRefund ? (pc.keys?.[other] ? `<button class="b ${other === 'live' ? 'b-blue' : 'b-line'} b-sm" type="button" data-op="paymode" data-v="${other}">${W.opPm === other ? `Click again to switch to ${other === 'live' ? 'real money' : 'test mode'}` : `Switch to ${other === 'live' ? 'real money' : 'test mode'}`}</button>` : `<span class="op-pm-n">Add the ${other} key in Supabase to switch</span>`) : ''}</div>`;
  shell('payments', [['Payments']], `${head('Payments', 'Card, bank transfer and USSD payments through Paystack, plus transfers customers told us about. Finance confirms transfers here.')}
    ${modeCard}
    <div class="op-kpis">${kpi('Collected today', big(paidT.reduce((s, f) => s + (f.amount_ngn || 0), 0)), `${paidT.length} payment${paidT.length === 1 ? '' : 's'}`)}${kpi('Government fees held', big(gov), 'For filings not yet approved')}${kpi('To confirm', aw.length, aw.length ? money(aw.reduce((s, f) => s + (f.amount_ngn || 0), 0)) : 'None waiting', aw.length ? 'a' : '')}${kpi('Refunded', ref_.length, ref_.length ? money(ref_.reduce((s, f) => s + (f.amount_ngn || 0), 0)) : 'None')}</div>
    <nav class="op-tabs">${[['confirm', 'To confirm', aw.length], ['paid', 'Paid', paid.length], ['refunded', 'Refunded', ref_.length]].map(([k, tt, n]) => `<a href="${B()}payments/${k === 'confirm' ? '' : k + '/'}" data-link${k === tab ? ' aria-current="page"' : ''}>${tt}<span>${n}</span></a>`).join('')}</nav>
    ${tbl([['Ref'], ['Customer'], ['For', 'hm'], ['Method', 'hm'], ['Amount'], ['When', 'hm'], ['']], rows.map((f) => `<tr>${td(ref(f), 'mono')}${td(nameCell(f))}${td(esc(svc(f)), 'hm')}${td(esc(f.payment_method || '—'), 'hm')}${td(money(f.amount_ngn || 0))}${td(f.paid_at ? short(f.paid_at) : age(f.updated_at) + ' ago', 'hm')}${td(tab === 'confirm' ? `<button class="b b-blue b-sm" type="button" data-op="confirm" data-id="${f.id}">Confirm received</button>` : tab === 'paid' && canRefund && f.status !== 'approved' ? `<button class="b b-ghost b-sm" type="button" data-op="refund" data-id="${f.id}">${W.opRef === f.id ? 'Click again to mark refunded' : 'Mark refunded'}</button>` : `<a class="b b-ghost b-sm" href="${B()}case/${f.id}/" data-link>Open</a>`, 'rt')}</tr>`), tab === 'confirm' ? 'No payments waiting for confirmation.' : 'Nothing here.')}
    <div class="op-ban grey">${di('info', 16)}<span>Government fees already paid to an agency can’t be refunded. “Mark refunded” records a refund you’ve paid out from the bank; it doesn’t move money. Only finance and admins can mark refunds.</span></div>`);
}

// ---------- AD9 · Services & pricing ----------
async function pricing() {
  const { data, error } = await sb.from('enc_filing_prices').select('*').order('sort'); if (error) throw error;
  const formula = ['annual-returns', 'share-capital', 'trademark'];
  const ad = hasRole('finance');
  shell('pricing', [['Services & pricing']], `${head('Services & pricing', 'What customers see at checkout. Changing a fee rewrites that service’s receipt lines as service fee, government fee and VAT.')}
    ${tbl([['Service'], ['Govt fee'], ['Encirco fee'], ['VAT', 'hm'], ['Customer pays'], ['SLA', 'hm'], ['Live'], ['']], (data || []).map((p) => `<tr data-slug="${p.slug}">${td(`<div class="op-n"><b>${esc(p.service)}</b><small>${esc(p.slug)}${formula.includes(p.slug) ? ' · priced by formula' : ''}</small></div>`)}${td(ad && !formula.includes(p.slug) ? `<div class="op-in" style="width:110px"><span>₦</span><input name="gov" inputmode="numeric" value="${p.gov_fee_ngn}" aria-label="Government fee"></div>` : money(p.gov_fee_ngn))}${td(ad && !formula.includes(p.slug) ? `<div class="op-in" style="width:110px"><span>₦</span><input name="fee" inputmode="numeric" value="${p.encirco_fee_ngn}" aria-label="Encirco fee"></div>` : money(p.encirco_fee_ngn))}${td(money(p.vat_ngn), 'hm')}${td(`<b style="font-weight:500;color:var(--k)">${formula.includes(p.slug) ? 'From ' : ''}${money(p.total_ngn)}</b>`)}${td(ad ? `<div class="op-in" style="width:110px"><input name="time" value="${esc(p.typical_time)}" aria-label="Turnaround"></div>` : esc(p.typical_time), 'hm')}${td(`<input class="dk-toggle" type="checkbox" name="live"${p.published ? ' checked' : ''}${ad ? '' : ' disabled'} aria-label="Live">`)}${td(ad ? `<button class="b b-line b-sm" type="button" data-op="price" data-slug="${p.slug}">Save</button>` : '', 'rt')}</tr>`), 'No services.')}
    <div class="op-ban">${di('info', 16)}<span>${ad ? 'VAT is 7.5% of the Encirco fee and is worked out when you save. Annual returns, share capital and trademarks are priced by formula, so only their turnaround and live status change here.' : 'Only admins can change prices.'}</span></div>`);
}

// ---------- AD10 · Team ----------
// ---------- AD22 · Team & roles (Figma "Access & roles") ----------
// Everyone signs up with a normal Encirco account. Partner adds the Partner portal to their menu, Admin adds this console.
const KIND = { bank: 'Bank', reseller: 'Reseller', developer: 'Developer' };
const APPKIND = { bank: 'Bank', reseller: 'Accountant', developer: 'Developer' };
const tog = (on, attrs, label, dis) => `<button type="button" class="op-tog" role="switch" aria-checked="${on}" aria-label="${esc(label)}" ${attrs}${dis ? ' disabled' : ''}></button>`;
async function team() {
  const [acc, apps] = await Promise.all([sb.rpc('enc_access_list'), sb.from('enc_partner_applications').select('*').eq('status', 'pending').order('created_at')]);
  if (acc.error) throw acc.error;
  const rows = acc.data || [], pend = apps.data || [];
  const meP = rows.find((r) => r.user_id === O.me.user_id)?.primary_admin;
  const q = (W.opTq || '').toLowerCase();
  const list = rows.filter((r) => !q || `${r.email} ${r.full_name || ''} ${r.partner || ''}`.toLowerCase().includes(q)).slice(0, 200);
  const who2 = (r) => `<span class="op-who"><span class="op-av">${ini(r.full_name || r.email)}</span><span class="op-n"><b>${esc(r.full_name || r.email)}${r.primary_admin ? ' <span class="op-pl b">Primary admin</span>' : r.partner_kind ? ` <span class="op-pl p">${KIND[r.partner_kind]}</span>` : ''}</b><small>${r.primary_admin ? 'Primary admin · cannot be removed' : esc([r.full_name ? r.email : '', r.staff_title || (r.staff_role ? r.staff_role[0].toUpperCase() + r.staff_role.slice(1) : ''), r.partner || ''].filter(Boolean).join(' · ') || 'Customer')}</small></span></span>`;
  shell('team', [['Team & roles']], `${head('Team & roles', 'Everyone signs up with a normal Encirco account. Give them Partner or Admin here and it shows up in their menu.', meP ? '<button class="b b-blue" type="button" data-op="invadmin">Invite admin</button>' : '')}
    ${W.opInv ? `<form class="op-card" data-opform="invadmin" style="gap:10px"><h2 class="op-ct">Invite admin</h2><p style="margin:0;font-size:13px;color:var(--m)">They need an Encirco account first. Admins see every customer’s filings and documents.</p><div class="op-bar" style="align-items:stretch"><div class="op-in" style="flex:1 1 260px"><input name="email" type="email" required placeholder="Email they signed up with" aria-label="Email"></div><button class="b b-blue" type="submit">Make admin</button><button class="b b-line" type="button" data-op="invadmin">Cancel</button></div></form>` : ''}
    <div class="op-card" style="gap:6px"><div style="display:flex;align-items:center;justify-content:space-between"><h2 class="op-ct">Partner applications</h2>${pend.length ? opPl('a', `${pend.length} waiting`) : ''}</div>
      ${pend.length ? pend.map((a) => `<div class="op-approw"><span class="op-av sq">${ini(a.company)}</span><span class="op-n" style="flex:1"><b>${esc(a.company)}</b><small>${esc(a.work_email)}${a.clients ? ` · ${esc(a.clients)} clients` : a.kind === 'developer' ? ' · wants API and MCP access' : ''}</small></span>${opPl('p', APPKIND[a.kind])}<button class="b b-line b-sm" type="button" data-op="appdec" data-id="${a.id}">Decline</button><button class="b b-blue b-sm" type="button" data-op="appok" data-id="${a.id}">Approve</button></div>`).join('') : '<p style="margin:0;font-size:13px;color:var(--f)">No applications waiting. People apply from “Become a partner” in their menu.</p>'}</div>
    <div class="op-bar"><div class="op-in" style="flex:1 1 260px">${di('search', 14)}<input data-optq value="${esc(W.opTq || '')}" placeholder="Search accounts by email, name or partner" aria-label="Search accounts"></div><span style="font-size:13px;color:var(--f)">${rows.length} accounts</span></div>
    ${tbl([['Account'], ['Customer', 'ct'], ['Partner', 'ct'], ['Console role', 'ct'], ['']], list.map((r) => `<tr>${td(who2(r))}${td(tog(r.customer, '', `${r.email} has businesses`, true), 'ct')}${td(tog(Boolean(r.partner), `data-op="acc" data-u="${r.user_id}" data-w="partner" data-v="${r.partner ? 0 : 1}"`, `Partner portal for ${r.email}`), 'ct')}${td(r.primary_admin ? opPl('b', 'Admin') : `<div class="op-in" style="min-width:150px"><select data-oprole="${r.user_id}" aria-label="Role for ${esc(r.email)}">${[['', 'No console access'], ...Object.entries(ROLES)].map(([k, t]) => `<option value="${k}"${(r.staff_role || '') === k ? ' selected' : ''}${(k === 'admin' || r.staff_role === 'admin') && !meP && k !== (r.staff_role || '') ? ' disabled' : ''}>${t}</option>`).join('')}</select></div>`, 'ct')}${td(r.primary_admin ? di('lock', 14) : '', 'rt')}</tr>`), 'No accounts match.')}
    <div class="op-ban grey">${di('info', 16)}<span>Console roles: Admin sees everything. Support admin gets live chat, support requests and customers. Content admin gets Website &amp; CMS. Filing agent gets the filings queue, cases, queries, names and KYC. Finance admin gets payments, pricing and plans. Only the primary admin can add or remove admins.</span></div>`);
}

// ---------- AD11 · Audit log ----------
async function auditView() {
  const kind = W.opAk || '', q = (W.opAq || '').toLowerCase();
  let qy = sb.from('enc_audit').select('*').order('at', { ascending: false }).limit(300);
  if (kind) qy = qy.eq('actor_kind', kind);
  const { data, error } = await qy; if (error) throw error;
  const rows = (data || []).filter((a) => !q || `${a.action} ${a.actor_name} ${a.ref}`.toLowerCase().includes(q));
  O.auditRows = rows;
  shell('audit', [['Audit log']], `${head('Audit log', 'Staff actions in this console, and every status and payment change on a filing.', `<button class="b b-line b-sm" type="button" data-op="acsv">${di('download', 14)}Export</button>`)}
    <div class="op-bar">${[['', 'All actors'], ['staff', 'Staff'], ['customer', 'Customers'], ['system', 'System']].map(([k, t]) => `<button class="op-chip" type="button" data-op="ak" data-v="${k}" aria-pressed="${kind === k}">${t}</button>`).join('')}<label class="op-search">${di('search', 14)}<input data-opaq value="${esc(W.opAq || '')}" placeholder="Search by case, person, action…" aria-label="Search the audit log"></label></div>
    ${tbl([['Time'], ['Actor'], ['Action'], ['Case', 'hm']], rows.map((a) => `<tr${a.filing_id ? ` data-href="${B()}case/${a.filing_id}/"` : ''}>${td(dt(a.at), 'mono')}${td(`<span class="op-who"><span class="op-av">${a.actor_kind === 'system' ? 'S' : ini(a.actor_name)}</span>${esc(a.actor_name || (a.actor_kind === 'system' ? 'System' : a.actor_kind === 'customer' ? 'Customer' : 'Staff'))}</span>`)}${td(`<span style="white-space:normal">${esc(a.action)}</span>`)}${td(esc(a.ref || '—'), 'hm mono')}</tr>`), 'Nothing logged yet.')}`);
}

// ---------- AD21 · Name desk ----------
async function names(id) {
  const { data, error } = await sb.from('enc_name_checks').select('*').in('status', ['queued', 'checking']).order('timer_started_at'); if (error) throw error;
  const xs = data || []; W.opNames = xs.length;
  const left = (c) => Math.max(0, 300 - Math.floor((Date.now() - new Date(c.timer_started_at || c.created_at)) / 1000));
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const cur = xs.find((c) => c.id === id) || xs[0];
  const fOf = (c) => O.f.find((f) => f.id === c.filing_id);
  const RESTRICT = /\b(federal|national|nigeria|government|state|bank|insurance|holding|group|pay|payments|microfinance|pharma|chartered|cooperative|trust)\b/i;
  const today_ = O.f.length ? null : null; void today_;
  let panel = '<div class="op-card"><p class="op-empty">No names waiting. Paid requests appear here with a 5-minute timer.</p></div>';
  if (cur) {
    const flags = cur.names.map((n) => [n, n.match(RESTRICT)?.[0]]);
    panel = `<div class="op-card"><div class="op-h"><div class="t"><h1 style="font-size:16px;font-weight:500">${esc(cur.names[0])} ${esc(cur.suffix)}</h1><p>${fOf(cur) ? `${ref(fOf(cur))} · ${esc(svc(fOf(cur)))}` : 'Name check'} · attempt ${cur.attempts}</p></div><span class="op-t${left(cur) < 60 ? ' u' : ''}" data-opt="${cur.id}">${mmss(left(cur))}</span></div>
      ${flags.some(([, w]) => w) ? `<div class="op-ban">${di('alert', 16)}<span>${flags.filter(([, w]) => w).map(([n, w]) => `“${esc(w)}” in ${esc(n)} may need consent or be restricted`).join('; ')}.</span></div>` : ''}
      <div class="op-bar"><a class="b b-line b-sm" href="https://search.cac.gov.ng/home" target="_blank" rel="noopener">${di('external', 14)}Search the CAC register</a><button class="b b-ghost b-sm" type="button" data-op="checking" data-id="${cur.id}"${cur.status === 'checking' ? ' disabled' : ''}>${cur.status === 'checking' ? `Checking · ${esc(cur.agent_name || '')}` : 'I’m checking this'}</button></div>
      <form class="op-form" data-opform="reserve" data-id="${cur.id}"><label>Available, reserve</label><div class="op-opts">${cur.names.map((n, i) => `<label><input type="radio" name="name" value="${esc(n)} ${esc(cur.suffix)}"${i ? '' : ' checked'}>${esc(n)} ${esc(cur.suffix)}</label>`).join('')}</div><div class="op-in"><input name="no" maxlength="40" placeholder="CAC reservation number"></div><button class="b b-line" type="submit">Reserve name</button></form>
      <form class="op-form" data-opform="nquery" data-id="${cur.id}"><label>Not available, reason</label><div class="op-in"><select name="why"><option>Too similar to an existing name</option><option>Contains a restricted word</option><option>Needs consent from a regulator</option><option>Offensive or misleading</option></select>${di('down', 14)}</div><div class="op-in"><input name="detail" maxlength="400" placeholder="Details, e.g. the existing name and RC"></div><label>Suggestions to send (up to 3)</label><div class="op-in"><input name="s1" maxlength="160"></div><div class="op-in"><input name="s2" maxlength="160"></div><div class="op-in"><input name="s3" maxlength="160"></div><button class="b b-dark" type="submit">Query and stop timer</button><small style="font-size:12px;color:var(--f)">The customer sees the reason and suggestions on their filing.</small></form></div>`;
  }
  shell('names', [['Name desk']], `${head('Name desk', 'Only paid requests land here, the 5-minute timer starts when payment clears. You confirm or query.')}
    <div class="op-names"><div class="op-nq">${xs.map((c) => { const f = fOf(c); return `<a href="${B()}names/${c.id}/" data-link${c === cur ? ' aria-current="page"' : ''}><span class="op-t${left(c) < 60 ? ' u' : ''}" data-opt="${c.id}">${mmss(left(c))}</span><span class="n"><b>${esc(c.names.join('  ·  alt: '))}</b><small>${f ? esc(cust(f)) : 'Customer'} · ${c.status === 'checking' ? `checking · ${esc(c.agent_name || '')}` : 'queued'}</small></span>${pill('g', 'checkc', 'Paid')}</a>`; }).join('') || '<p class="op-empty">Queue empty.</p>'}</div>${panel}</div>`, 'case');
  O.nameRows = xs;
  clearInterval(W.opTick);
  W.opTick = setInterval(() => { if (!/\/ops\/names/.test(location.pathname)) return clearInterval(W.opTick); for (const el of $$('[data-opt]')) { const c = O.nameRows.find((x) => x.id === el.dataset.opt); if (c) { const l = left(c); el.textContent = mmss(l); el.classList.toggle('u', l < 60); } } }, 1000);
}

// ---------- Flow 10 second part: AD12 Command centre, AD15 Email centre, AD16 Automations, AD17 CX insights ----------
// Tables proposed in supabase/migrations/20261216120000_ops_partners.sql (enc_email_log, enc_automations, enc_feedback,
// enc_partners, enc_handoffs) may not exist yet: q() returns null when a read fails, and the screen shows an honest empty state.
const q = async (p) => { try { const { data, error } = await p; return error ? null : data || []; } catch { return null; } };
const opPl = (cls, t) => `<span class="op-pl ${cls}">${esc(t)}</span>`;
const none = (icon, t, s) => `<div class="op-none">${di(icon, 20)}<b>${t}</b>${s ? `<small>${s}</small>` : ''}</div>`;
const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}%` : '—');
const since = (d) => Date.now() - 864e5 * d;
const nps = (xs) => { const s = xs.filter((x) => x.score != null); if (!s.length) return null; return Math.round(((s.filter((x) => x.score >= 9).length - s.filter((x) => x.score <= 6).length) / s.length) * 100); };
async function custList() { if (!O.cust) { const { data } = await sb.rpc('enc_admin_customers'); O.cust = data || []; } return O.cust; }
async function settings() { const xs = await q(sb.from('enc_site_settings').select('key, value')); O.set = Object.fromEntries((xs || []).map((r) => [r.key, r.value])); return O.set; }
const SAVE_ERR = 'Couldn’t save, switches need the database update that’s waiting for approval.';
async function setSettings(rows) {
  const at = new Date().toISOString();
  const { data, error } = await sb.from('enc_site_settings').upsert(rows.map(([key, value]) => ({ key, value, updated_at: at })), { onConflict: 'key' }).select('key');
  if (error) throw (error.code === '42501' || /row-level security|permission denied/i.test(error.message || '') ? new Error(SAVE_ERR) : error);
  if (!data || data.length !== rows.length) throw new Error(SAVE_ERR);
  for (const [k, v] of rows) (O.set ||= {})[k] = v;
}

// ---------- AD12 · Command centre ----------
const SWITCHES = [
  ['site_live', 'Website live', () => 'encir.co, public pages', true],
  ['signups_open', 'New sign-ups', () => 'Accept new accounts', true],
  ['announcement_on', 'Announcement bar', (s) => (s.announcement ? `“${s.announcement}”` : 'No message yet, use Broadcast'), false],
  ['compass_ai', 'Compass AI', () => 'AI answers in the Encirco app', true],
  ['autopilot_filings', 'Autopilot filings', () => 'Auto-submit approved filings', true],
  ['maintenance_mode', 'Maintenance mode', () => 'Shows status page to customers', false],
  ['birthday_messages', 'Birthday messages', () => '9:00 WAT, email', false],
];
const swOn = (s, k, def) => (s[k] == null ? def : /^(on|true|1|yes)$/i.test(String(s[k])));
async function command() {
  const [cs, set, ev, au, mail, ho, fb, pt] = await Promise.all([custList(), settings(), q(sb.from('enc_filing_events').select('id, filing_id, kind, title, detail, actor, created_at').order('created_at', { ascending: false }).limit(15)), q(sb.from('enc_audit').select('*').order('at', { ascending: false }).limit(15)), q(sb.from('enc_email_log').select('status, at').gte('at', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()).limit(5000)), q(sb.from('enc_handoffs').select('status, kind')), q(sb.from('enc_feedback').select('score, created_at').gte('created_at', new Date(since(60)).toISOString())), q(sb.from('enc_partners').select('kind, status'))]);
  const op = O.f.filter(open), wk = cs.filter((u) => new Date(u.created_at) > since(7)).length;
  const hoOpen = ho && ho.filter((h) => !['done', 'declined'].includes(h.status)), hoBank = hoOpen && hoOpen.filter((h) => h.kind === 'bank_account' && ['sent', 'opened'].includes(h.status)).length;
  const fb30 = fb && fb.filter((x) => new Date(x.created_at) > since(30)), fb60 = fb && fb.filter((x) => new Date(x.created_at) <= since(30));
  const n30 = fb30 && nps(fb30), n60 = fb60 && nps(fb60);
  const delivered = mail ? mail.filter((m) => ['delivered', 'opened', 'clicked'].includes(m.status)).length : 0;
  const kpis = [
    kpi('Customers', N(cs.length), `+${wk} this week`, wk ? 'g' : ''),
    kpi('Filings in flight', N(op.length), `${op.filter(late).length} at SLA risk`, op.some(late) ? 'a' : ''),
    mail && mail.length ? kpi('Emails sent today', N(mail.length), `${pct(delivered, mail.length)} delivered`) : kpi('Emails sent today', '—', mail ? 'None logged today' : 'Email logging not on yet'),
    hoOpen ? kpi('Partner handoffs', N(hoOpen.length), hoBank ? `${hoBank} waiting on banks` : 'None waiting on banks', hoBank ? 'a' : '') : kpi('Partner handoffs', '—', 'Not set up yet'),
    n30 != null ? kpi('NPS (30 days)', n30, n60 != null ? `${n30 - n60 >= 0 ? '+' : ''}${n30 - n60} vs last month` : `${fb30.length} repl${fb30.length === 1 ? 'y' : 'ies'}`, n60 != null ? (n30 >= n60 ? 'g' : 'r') : '') : kpi('NPS (30 days)', '—', fb ? 'No replies yet' : 'Surveys not on yet'),
  ].join('');
  const ad = isAdmin();
  const sw = SWITCHES.map(([k, t, sub, def]) => `<label class="op-swr"><span><b>${t}</b><small title="${esc(sub(set))}">${esc(sub(set))}</small></span><input class="dk-toggle" type="checkbox" data-opsw="${k}" data-l="${esc(t)}"${swOn(set, k, def) ? ' checked' : ''}${ad ? '' : ' disabled title="Only admins can flip switches"'} aria-label="${esc(t)}"></label>`).join('');
  const fOf = (id) => O.f.find((f) => f.id === id);
  const EVI = { payment: ['card', ''], approved: ['checkc', 'g'], query: ['alert', 'a'], name: ['clock', 'b'], submitted: ['arrowne', 'b'], rejected: ['closec', 'r'], review: ['eye', 'b'] };
  const items = [
    ...(ev || []).map((e) => { const f = fOf(e.filing_id); const [i, c] = EVI[e.kind] || ['file', '']; return { at: e.created_at, href: `${B()}case/${e.filing_id}/`, i, c, t: `${e.title}${f ? `, ${cust(f)}` : ''}`, s: `Filing${f ? ` · ${ref(f)}` : ''}${e.actor ? ` · ${e.actor}` : ''}` }; }),
    ...(au || []).map((a) => ({ at: a.at, href: a.filing_id ? `${B()}case/${a.filing_id}/` : '', i: a.actor_kind === 'system' ? 'gear' : a.actor_kind === 'customer' ? 'users' : 'shield', c: '', t: `${a.action}${a.ref ? ` · ${a.ref}` : ''}`, s: `Audit · ${a.actor_name || (a.actor_kind === 'system' ? 'System' : a.actor_kind === 'customer' ? 'Customer' : 'Staff')}` })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 6);
  const feed = items.map((x) => { const inner = `${di(x.i, 16, `op-ic ${x.c}`)}<span class="c"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><time datetime="${esc(x.at)}">${age(x.at)}</time>`; return x.href ? `<a href="${x.href}" data-link>${inner}</a>` : `<div>${inner}</div>`; }).join('');
  const mine = O.f.filter((f) => f.assignee === O.me.user_id && open(f)).length;
  const banks = pt && pt.filter((p) => p.kind === 'bank').length, resellers = pt && pt.filter((p) => p.kind === 'reseller').length;
  shell('command', [['Command centre']], `${head('Command centre', 'Everything on encir.co, live. Flip a switch here and it changes everywhere.', `<a class="b b-line b-sm" href="${B()}audit/" data-link>Audit log</a><button class="b b-blue b-sm" type="button" data-op="broadcast"${ad ? '' : ' disabled title="Only admins can broadcast"'}>Broadcast</button>`)}
    <div class="op-kpis">${kpis}</div>
    <div class="op-cc"><div><div class="op-sw"><h2 class="op-ct">Platform switches</h2>${sw}<p class="op-err" data-opswerr role="alert" hidden></p>${ad ? '' : '<p class="op-err" style="color:var(--f)">Only admins can flip switches.</p>'}</div></div>
      <div><div class="op-card" style="gap:10px"><div class="op-ch"><h2 class="op-ct">Live across everything</h2><span class="sp"></span><a href="${B()}audit/" data-link>View all</a></div>${feed ? `<div class="op-feed">${feed}</div>` : none('clock', 'Nothing has happened yet', 'Filing updates and staff actions show here as they happen.')}</div>
        <div class="op-quick"><a href="${B()}workbench/" data-link>${di('edit', 18)}<b>Filing workbench</b><small>${mine ? `${mine} open case${mine === 1 ? '' : 's'} for you` : 'Your open cases'}</small></a><a href="${B()}emails/" data-link>${di('message', 18)}<b>Email centre</b><small>${EMAILS.length} automatic emails</small></a><a href="${B()}cms/" data-link>${di('globe', 18)}<b>Website &amp; CMS</b><small>Edit pages &amp; pricing</small></a><a href="${B()}partners/" data-link>${di('link', 18)}<b>Partner portal</b><small>${pt && pt.length ? `${banks} bank${banks === 1 ? '' : 's'} · ${resellers} reseller${resellers === 1 ? '' : 's'}` : 'No partners yet'}</small></a></div></div></div>`);
}
function broadcastSheet() {
  const s = O.set || {};
  kit.openSheet(`<form class="dk-sheet" data-opform="broadcast" novalidate><div class="h"><h2>Broadcast</h2><button class="dk-icb" type="button" data-w="closesheet" aria-label="Close">${di('close', 20)}</button></div>
    <p class="op-sheet-note">Draft the announcement bar shown across encir.co. This saves the message only; it doesn’t send any email.</p>
    <div class="op-form"><label for="op-bc">Message</label><div class="op-in"><textarea id="op-bc" name="msg" rows="3" maxlength="160" required placeholder="e.g. CAC portal maintenance this Saturday, filings resume Monday.">${esc(s.announcement || '')}</textarea></div><small style="font-size:12px;color:var(--f)">Up to 160 characters.</small></div>
    <label style="display:flex;align-items:center;gap:10px;font-size:14px;color:var(--k)"><input class="dk-toggle" type="checkbox" name="show"${swOn(s, 'announcement_on', false) ? ' checked' : ''}>Show the announcement bar</label>
    <p class="op-err" data-opbcerr role="alert" hidden></p>
    <div class="ft"><button class="b b-line" type="button" data-w="closesheet">Cancel</button><button class="b b-blue" type="submit">Save announcement</button></div></form>`);
}

// ---------- AD15 · Email centre ----------
// The emails Encirco sends today: the enc_notify database trigger posts each of these to the encirco-email function.
const EMAILS = [
  ['filing_submitted', 'Filing received', 'A filing is started (new filing row)', 'Customer', ['full_name', 'service', 'business', 'total_ngn', 'typical_time']],
  ['filing_status', 'Filing status update', 'A filing’s status changes', 'Customer', ['full_name', 'service', 'business', 'typical_time']],
  ['contact_request', 'Contact request', 'Someone sends the contact form', 'Team', ['name', 'email', 'company', 'topic', 'message']],
  ['newsletter_welcome', 'Newsletter welcome', 'Someone subscribes to the newsletter', 'Subscriber', ['email', 'source']],
];
async function emails() {
  const [set, log] = await Promise.all([settings(), q(sb.from('enc_email_log').select('template, status, at').gte('at', new Date(since(14)).toISOString()).limit(20000))]);
  const l7 = (log || []).filter((m) => new Date(m.at) > since(7)), p7 = (log || []).filter((m) => new Date(m.at) <= since(7));
  const ok = (m) => ['delivered', 'opened', 'clicked'].includes(m.status), op_ = (m) => ['opened', 'clicked'].includes(m.status);
  const top = Object.entries(l7.filter((m) => m.status === 'clicked').reduce((a, m) => ((a[m.template] = (a[m.template] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1])[0];
  const name = (k) => EMAILS.find((e) => e[0] === k)?.[1] || k;
  const kp = l7.length ? [
    kpi('Sent (7 days)', N(l7.length), p7.length ? `${l7.length >= p7.length ? '+' : ''}${Math.round(((l7.length - p7.length) / p7.length) * 100)}% vs last week` : 'First week logged', p7.length && l7.length >= p7.length ? 'g' : ''),
    kpi('Delivered', pct(l7.filter(ok).length, l7.length), `${pct(l7.filter((m) => m.status === 'bounced').length, l7.length)} bounced`),
    kpi('Opened', pct(l7.filter(op_).length, l7.length), 'Of emails sent'),
    kpi('Clicked', pct(l7.filter((m) => m.status === 'clicked').length, l7.length), top ? `Top: ${esc(name(top[0]))}` : 'No clicks yet'),
  ] : [kpi('Sent (7 days)', '—', 'No email log yet'), kpi('Delivered', '—', '—'), kpi('Opened', '—', '—'), kpi('Clicked', '—', '—')];
  const cur = EMAILS.find((e) => e[0] === W.opTpl) || EMAILS[0];
  const rows = EMAILS.map(([k, t, trig]) => { const xs = l7.filter((m) => m.template === k); return `<tr data-op="tpl" data-v="${k}"${k === cur[0] ? ' class="on"' : ''}>${td(esc(t), 'k')}${td(esc(trig))}${td(log && xs.length ? N(xs.length) : '—', 'hm')}${td(log && xs.length ? pct(xs.filter(op_).length, xs.length) : '—', 'hm')}${td(opPl('g', 'Live'))}</tr>`; });
  const from = set.email_from || 'Encirco', to = cur[3] === 'Team' ? set.team_notify_email : null;
  shell('emails', [['Emails']], `${head('Email centre', `${EMAILS.length} automatic emails · sent from ${esc(from)}`, `<button class="b b-line b-sm" type="button" disabled title="Test sends need the email log switched on">Send test</button><button class="b b-blue b-sm" type="button" disabled title="Email wording lives in the encirco-email function for now">New template</button>`)}
    <div class="op-kpis">${kp.join('')}</div>
    ${l7.length ? '' : `<div class="op-ban grey">${di('info', 16)}<span>No emails logged yet. Sends from encir.co will appear here once email logging is switched on.</span></div>`}
    <div class="op-split"><div>${tbl([['Template'], ['Trigger'], ['Sent 7d', 'hm'], ['Open', 'hm'], ['Status']], rows, '', 'sm')}</div>
      <div class="op-pv"><div class="op-ch"><h2 class="op-ct">${esc(cur[1])}</h2>${opPl('g', 'Live')}</div>
        <div class="op-meta"><b>Goes to: ${esc(cur[3] === 'Team' ? `Encirco team${to ? ` <${to}>` : ''}` : cur[3] === 'Customer' ? 'The filing’s owner' : 'The new subscriber')}</b><small>From: ${esc(from)}${set.email_reply_to ? ` · Reply-to ${esc(set.email_reply_to)}` : ''} · Email</small></div>
        <div class="op-mail"><div class="hd"><small>encirco</small><b>${esc(cur[1])}</b></div><div class="bd">Sent automatically when: ${esc(cur[2].toLowerCase())}. The wording lives in the encirco-email function, so it can’t be previewed or edited here yet.</div></div>
        <div class="op-vars">${cur[4].map((v) => `<code>{{${esc(v)}}}</code>`).join('')}</div></div></div>`);
}

// ---------- AD16 · Automations ----------
// Encirco's built-in automations are database triggers (read from the live schema); they can't be switched off here.
const AUTOS = [
  ['paid', 'Payment received', 'Filing marked paid · timeline · name desk', 'card', [['WHEN', 'card', 'A filing’s payment is marked paid', 'By finance or the customer’s checkout'], ['DO', 'clock', 'Stamp the payment time', 'Kept on the filing'], ['DO', 'clock', 'Start the 5-minute name desk timer', 'Only if a name check was waiting for payment'], ['THEN', 'list', 'Add “Payment received” to the customer’s timeline', 'With the method and amount']]],
  ['femail', 'Filing emails', 'Filing started or status changes · Email', 'message', [['WHEN', 'filings', 'A filing is started or its status changes', 'Status changes only, edits don’t send'], ['DO', 'message', 'Email the customer', 'Filing received / Filing status update'], ['THEN', 'external', 'Hand off to the encirco-email function', 'Failures are logged, the filing still saves']]],
  ['approved', 'Approval registers the business', 'Company or business name approved', 'checkc', [['WHEN', 'checkc', 'A filing is approved', 'Company or business-name filings'], ['IF', 'building', 'It’s linked to a business', 'Skipped otherwise'], ['DO', 'building', 'Mark the business registered', 'Saves the RC or BN number and the reserved name']]],
  ['name', 'Name decisions', 'Name desk reserves or queries a name', 'clock', [['WHEN', 'clock', 'The name desk reserves or queries a name', 'From Name desk'], ['DO', 'edit', 'Save the reserved name on the filing', 'Only when reserved'], ['THEN', 'list', 'Add the decision to the customer’s timeline', '“Name reserved” or “Name not available”']]],
  ['audit', 'Audit trail', 'Status or payment changes · Audit log', 'shield', [['WHEN', 'shield', 'A filing’s status or payment changes', 'By anyone'], ['DO', 'users', 'Work out who did it', 'Staff, customer or system'], ['THEN', 'list', 'Write it to the audit log', 'Shows in Audit log and here']]],
  ['contact', 'Contact form alert', 'New contact request · Email to team', 'users', [['WHEN', 'message', 'Someone sends the contact form', 'encir.co/contact'], ['DO', 'message', 'Email the Encirco team', 'Contact request']]],
  ['news', 'Newsletter welcome', 'New subscriber · Email', 'spark', [['WHEN', 'spark', 'Someone subscribes to the newsletter', 'From the website'], ['DO', 'message', 'Send the welcome email', 'Newsletter welcome']]],
];
async function automations() {
  const custom = await q(sb.from('enc_automations').select('*').order('created_at'));
  const all = [...AUTOS.map((a) => ({ id: a[0], t: a[1], s: a[2], i: a[3], steps: a[4], built: true })), ...(custom || []).map((a) => ({ id: a.id, t: a.name, s: `${a.trigger} · ${a.channel === 'email' ? 'Email' : a.channel}`, i: 'refresh', steps: [['WHEN', 'clock', a.trigger, ''], ['DO', a.channel === 'email' ? 'message' : 'refresh', a.action, a.channel === 'email' ? 'Email' : a.channel]], on: a.active, runs: a.runs, last: a.last_run_at }))];
  const cur = all.find((a) => a.id === W.opAuto) || all[0];
  const list = all.map((a) => `<button class="op-auto" type="button" data-op="auto" data-v="${esc(a.id)}" aria-pressed="${a === cur}"><span class="ic">${di(a.i, 15)}</span><span class="c"><b>${esc(a.t)}</b><small>${esc(a.s)}</small></span><em>${a.built ? 'Built in' : a.on ? `${N(a.runs)} run${a.runs === 1 ? '' : 's'}` : 'Draft'}</em><span class="op-tg${a.built || a.on ? ' on' : ''}" role="img" aria-label="${a.built || a.on ? 'On' : 'Off'}"></span></button>`).join('');
  const steps = cur.steps.map(([k, i, t, s]) => `<div class="op-step"><span class="k${k === 'WHEN' ? ' w' : ''}">${k}</span>${di(i, 15)}<span class="c"><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span></div>`).join('<div class="op-ln"></div>');
  const live = all.filter((a) => a.built || a.on).length;
  shell('automations', [['Automations']], `${head('Automations', `Messages and actions that run on their own. ${live} live${custom && custom.length ? ` · ${custom.length} custom` : ''}`, `<a class="b b-line b-sm" href="${B()}emails/" data-link>Templates</a><button class="b b-blue b-sm" type="button" disabled title="${custom ? 'Building automations here is coming next' : 'Needs the automations table that’s waiting for approval'}">New automation</button>`)}
    <div class="op-split n"><div class="op-autos">${list}${custom && custom.length ? '' : `<div class="op-ban grey">${di('info', 16)}<span>${custom ? 'No custom automations yet.' : 'Custom automations (reminders, birthday wishes, NPS surveys) need the database update that’s waiting for approval.'} The ones above are built into Encirco and always run.</span></div>`}</div>
      <div class="op-bld"><div class="op-ch"><h2 class="op-ct">${esc(cur.t)}</h2><span class="sp"></span>${cur.built || cur.on ? opPl('g', 'Live') : opPl('a', 'Draft')}</div>${steps}<div class="ft">${cur.built ? 'Built into the Encirco database. Changing it needs a code change, not a switch.' : cur.last ? `Last run ${dt(cur.last)}` : 'Hasn’t run yet.'}</div></div></div>`);
}

// ---------- AD17 · CX insights ----------
async function insights() {
  const [cs, prof, starts, fb] = await Promise.all([custList(), q(sb.from('enc_profiles').select('id, onboarded_at, plan')), q(sb.from('enc_filings').select('owner_id').limit(20000)), q(sb.from('enc_feedback').select('*').order('created_at', { ascending: false }).limit(500))]);
  O.fb = fb || [];
  const fb30 = (fb || []).filter((x) => new Date(x.created_at) > since(30)), fbPrev = (fb || []).filter((x) => new Date(x.created_at) <= since(30) && new Date(x.created_at) > since(60));
  const n = nps(fb30), np = nps(fbPrev);
  const appr = O.f.filter((f) => f.filing_slug === 'company' && f.status === 'approved' && f.submitted_at && new Date(f.updated_at) > since(30));
  const avg = appr.length ? appr.reduce((s, f) => s + (new Date(f.updated_at) - new Date(f.submitted_at)) / 864e5, 0) / appr.length : null;
  const kp = [
    n != null ? kpi('NPS', n, `${np != null ? `${n - np >= 0 ? '+' : ''}${n - np} · ` : ''}${fb30.length} repl${fb30.length === 1 ? 'y' : 'ies'}`, 'g') : kpi('NPS', '—', fb ? 'No replies yet' : 'Surveys not on yet'),
    kpi('CSAT', '—', 'Not measured yet'),
    kpi('First reply', '—', 'Needs the inbox'),
    kpi('Avg filing time', avg != null ? `${avg.toFixed(1)} days` : '—', avg != null ? `CAC incorporation · ${appr.length} approved` : 'No incorporations approved in 30 days'),
    kpi('Churn risk', '—', 'No churn signal yet'),
  ].join('');
  const ids = new Set(cs.map((u) => u.user_id)), P = new Map((prof || []).map((p) => [p.id, p]));
  const started = new Set((starts || []).map((x) => x.owner_id)), paidO = new Set(O.f.filter((f) => f.payment_status === 'paid').map((f) => f.owner_id));
  const cnt = (fn) => [...ids].filter(fn).length, total = ids.size;
  const steps = [['Created account', total], ['Finished onboarding', prof ? cnt((id) => P.get(id)?.onboarded_at) : null], ['Started a filing', starts ? cnt((id) => started.has(id)) : null], ['On a paid plan', prof ? cnt((id) => ['growth', 'firms'].includes(P.get(id)?.plan)) : null], ['First filing paid', cnt((id) => paidO.has(id))]];
  const fun = total ? `<div class="op-fun">${steps.map(([t, v]) => { const p = v == null ? null : Math.round((v / total) * 100); return `<div><span>${t}</span><i>${p == null ? '' : `<s class="${p < 40 ? 'lo' : ''}" style="width:${Math.max(p, 1)}%"></s>`}</i><b>${p == null ? '—' : `${N(v)} · ${p}%`}</b></div>`; }).join('')}</div>` : none('users', 'No sign-ups yet', 'The funnel fills in as people create accounts.');
  const topics = Object.entries((fb30.length ? fb30 : fb || []).filter((x) => x.topic && (x.score == null || x.score <= 6)).reduce((a, x) => ((a[x.topic] = (a[x.topic] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const latest = (fb || []).filter((x) => x.comment).slice(0, 3);
  const bzName = (x) => O.biz?.find((b) => b.id === x.business_id)?.name || O.cust?.find((u) => u.user_id === x.user_id)?.workspace_name || O.cust?.find((u) => u.user_id === x.user_id)?.full_name || 'Customer';
  if (latest.some((x) => x.business_id) && !O.biz) O.biz = (await q(sb.from('enc_businesses').select('*'))) || [];
  shell('insights', [['CX insights']], `${head('Customer experience', 'How customers feel, where they get stuck, and who needs a call, last 30 days', `<button class="b b-line b-sm" type="button" data-op="fbcsv"${fb && fb.length ? '' : ' disabled'}>Export</button><button class="b b-blue b-sm" type="button" disabled title="Surveys need email sending, which isn’t switched on yet">Send NPS survey</button>`)}
    <div class="op-kpis">${kp}</div>
    <div class="op-split"><div class="op-card" style="gap:10px"><h2 class="op-ct">Sign-up funnel · where people drop off</h2><small style="margin-top:-6px;font-size:12px;color:var(--f)">All accounts to date</small>${fun}</div>
      <div style="display:flex;flex-direction:column;gap:16px;min-width:0"><div class="op-card" style="gap:8px"><h2 class="op-ct">What customers complain about</h2>${topics.length ? `<div class="op-iss">${topics.map(([t, c], i) => `<div><span>${esc(t)}</span>${opPl(i === 0 ? 'r' : i < 3 ? 'a' : '', `${c} mention${c === 1 ? '' : 's'}`)}</div>`).join('')}</div>` : none('alert', 'No complaints logged', fb ? 'Topics from low scores show here.' : 'Feedback collection needs the database update that’s waiting for approval.')}</div>
        <div class="op-card" style="gap:10px"><h2 class="op-ct">Latest feedback</h2>${latest.length ? `<div class="op-fb">${latest.map((x) => `<div>${opPl(x.score == null ? '' : x.score >= 9 ? 'g' : x.score >= 7 ? 'a' : 'r', x.score == null ? '–' : String(x.score))}<span class="c"><b>${esc(shortCo(bzName(x)))}</b><q>${esc(x.comment)}</q></span></div>`).join('')}</div>` : none('message', 'No feedback yet', 'Replies to the NPS survey will appear here.')}</div></div></div>`);
}

// ---------- Inbox: support requests and filing messages from the customer app ----------
const RQS = { open: ['', 'Received'], in_progress: ['b', 'In progress'], waiting: ['a', 'Waiting on customer'], solved: ['g', 'Solved'] };
const TOPIC = { filing: 'A filing', payment: 'A payment', account: 'Account', other: 'Other' };
async function inbox(tab, id) {
  const [rq, ms, ch] = await Promise.all([
    q(sb.from('enc_support_requests').select('*').order('updated_at', { ascending: false }).limit(300)),
    q(sb.from('enc_messages').select('*').order('created_at', { ascending: false }).limit(500)),
    q(sb.from('enc_chats').select('*').order('updated_at', { ascending: false }).limit(200)),
  ]);
  const reqs = rq || [], msgs = ms || [], chats = ch || [];
  const owners = [...new Set([...reqs.map((r) => r.owner_id), ...msgs.map((m) => m.owner_id), ...chats.map((c) => c.owner_id)])].filter(Boolean);
  const people = owners.length ? (await q(sb.from('enc_profiles').select('id, full_name, phone, workspace_name').in('id', owners))) || [] : [];
  const pn = (uid) => people.find((x) => x.id === uid)?.full_name || 'Customer';
  // One thread per filing; it needs a reply when the last message is from the customer.
  const threads = new Map();
  for (const m of [...msgs].reverse()) { if (!threads.has(m.filing_id)) threads.set(m.filing_id, []); threads.get(m.filing_id).push(m); }
  const th = [...threads.entries()].map(([fid, list]) => ({ fid, list, last: list.at(-1), f: O.f.find((x) => x.id === fid) })).sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
  const needs = th.filter((t) => t.last.sender === 'customer');
  const openReqs = reqs.filter((r) => r.status !== 'solved');
  const live = chats.filter((c) => c.status === 'waiting' || (c.status === 'open' && c.last_sender === 'customer'));
  W.opInbox = openReqs.length + needs.length + live.length;
  const T = tab === 'messages' ? 'messages' : tab === 'chat' ? 'chat' : 'requests';
  const tabs = `<nav class="op-tabs"><a href="${B()}inbox/" data-link${T === 'requests' ? ' aria-current="page"' : ''}>Support requests<span>${openReqs.length}</span></a><a href="${B()}inbox/messages/" data-link${T === 'messages' ? ' aria-current="page"' : ''}>Filing messages<span>${needs.length}</span></a><a href="${B()}inbox/chat/" data-link${T === 'chat' ? ' aria-current="page"' : ''}>Live chat<span>${live.length}</span></a></nav>`;
  if (T === 'chat') return chatView(chats, id, pn, people, tabs);
  const sub = 'Requests from Support and messages customers send from a filing or Business email. Replies here show on the customer’s page; nothing is emailed yet.';
  if (T === 'requests' && id) {
    const r = reqs.find((x) => x.id === id);
    if (!r) return shell('inbox', [['Inbox', `${B()}inbox/`], ['Request']], none('message', 'Request not found', ''));
    const f = O.f.find((x) => x.id === r.filing_id);
    return shell('inbox', [['Inbox', `${B()}inbox/`], [r.ref]], `${head(esc(r.subject), `${esc(r.ref)} · ${esc(pn(r.owner_id))} · ${esc(TOPIC[r.topic] || r.topic)} · ${age(r.created_at)} ago`, opPl(RQS[r.status][0], RQS[r.status][1]))}
      <div class="op-split"><div class="op-card"><h2 class="op-ct">What they wrote</h2><p style="white-space:pre-wrap;font-size:14px;line-height:21px;margin:0">${esc(r.body)}</p>
        ${r.attachment_path ? `<div><button class="b b-line b-sm" type="button" data-op="view" data-path="${esc(r.attachment_path)}">${di('doc', 14)}Open attachment</button></div>` : ''}
        ${r.business_id ? `<p style="margin:0;font-size:13px;color:var(--m)">Business: ${esc(O.biz?.find((b) => b.id === r.business_id)?.name || (await q(sb.from('enc_businesses').select('name').eq('id', r.business_id)))?.[0]?.name || '—')}</p>` : ''}${f ? `<div><a class="b b-line b-sm" href="${B()}case/${f.id}/" data-link>Open ${esc(ref(f))}</a></div>` : ''}</div>
        <div><a class="b b-ghost b-sm" href="${B()}customer/${r.owner_id}/" data-link>Customer 360</a></div>
      <div class="op-card"><h2 class="op-ct">Status</h2><div style="display:flex;flex-wrap:wrap;gap:8px">${Object.entries(RQS).map(([k, [, t]]) => `<button class="b ${k === r.status ? 'b-blue' : 'b-line'} b-sm" type="button" data-op="rqst" data-id="${r.id}" data-v="${k}"${k === r.status ? ' disabled' : ''}>${t}</button>`).join('')}</div>
        <small style="font-size:12px;color:var(--f)">The customer sees this status on their request. Reply to them by phone${people.find((x) => x.id === r.owner_id)?.phone ? ` (${esc(people.find((x) => x.id === r.owner_id).phone)})` : ''} or from your own email until sending is switched on.</small></div></div>`);
  }
  if (T === 'requests') return shell('inbox', [['Inbox']], `${head('Inbox', sub)}${tabs}
    ${tbl([['Request'], ['Customer', 'hm'], ['Topic', 'hm'], ['Updated', 'hm'], ['Status'], ['']], reqs.map((r) => `<tr data-href="${B()}inbox/r/${r.id}/">${td(`<div class="op-n"><b>${esc(r.subject)}</b><small>${esc(r.ref)}</small></div>`)}${td(esc(pn(r.owner_id)), 'hm')}${td(esc(TOPIC[r.topic] || r.topic), 'hm')}${td(`${age(r.updated_at)} ago`, 'hm')}${td(opPl(RQS[r.status][0], RQS[r.status][1]))}${td(`<a class="b b-line b-sm" href="${B()}inbox/r/${r.id}/" data-link>Open</a>`, 'rt')}</tr>`), 'No support requests yet.')}`);
  const cur = th.find((t) => t.fid === id);
  const list = th.map((t) => `<tr data-href="${B()}inbox/messages/${t.fid}/">${td(`<div class="op-n"><b>${esc(t.f ? `${ref(t.f)} · ${cust(t.f)}` : 'Filing')}</b><small style="white-space:normal">${esc(t.last.body.slice(0, 110))}</small></div>`)}${td(esc(t.f ? svc(t.f) : ''), 'hm')}${td(`${age(t.last.created_at)} ago`, 'hm')}${td(t.last.sender === 'customer' ? opPl('a', 'Needs reply') : opPl('g', 'Replied'))}</tr>`);
  const conv = cur ? `<div class="op-card"><h2 class="op-ct">${esc(cur.f ? `${ref(cur.f)} · ${cust(cur.f)} · ${svc(cur.f)}` : 'Conversation')}</h2>
    <div style="display:flex;flex-direction:column;gap:10px;max-height:460px;overflow:auto">${cur.list.map((m) => `<div style="align-self:${m.sender === 'staff' ? 'flex-end' : 'flex-start'};max-width:85%;padding:10px 12px;border-radius:10px;background:${m.sender === 'staff' ? 'var(--blbg)' : 'var(--bg, #f4f4f4)'};font-size:14px;line-height:20px"><small style="display:block;font-size:12px;color:var(--f);margin-bottom:2px">${esc(m.sender === 'staff' ? m.author_name || 'Encirco' : m.author_name || pn(m.owner_id))} · ${age(m.created_at)} ago${m.kind === 'query_reply' ? ' · query reply' : ''}</small>${esc(m.body)}</div>`).join('')}</div>
    <form data-opreply="${cur.fid}" data-owner="${cur.last.owner_id}" style="display:flex;flex-direction:column;gap:8px"><label class="sr" for="opr">Reply</label><textarea id="opr" name="body" rows="3" maxlength="2000" required placeholder="Reply as ${esc(O.me?.name || 'Encirco')}" style="padding:10px;border:1px solid var(--ln);border-radius:8px;font:inherit;font-size:14px"></textarea><div style="display:flex;gap:8px;justify-content:flex-end">${cur.f ? `<a class="b b-line b-sm" href="${B()}case/${cur.fid}/" data-link>Open case</a>` : ''}<button class="b b-blue b-sm" type="submit">Send reply</button></div></form></div>` : none('message', 'Pick a conversation', 'Messages customers send from a filing or Business email show here.');
  shell('inbox', [['Inbox']], `${head('Inbox', sub)}${tabs}<div class="op-split">${tbl([['Conversation'], ['Service', 'hm'], ['Last', 'hm'], ['']], list, 'No filing messages yet.')}${conv}</div>`);
}

// ---------- Live chat: customers who asked for a person after Compass. Replies show instantly in their chat as Queen. ----------
const CHS = { compass: ['', 'With Compass'], waiting: ['a', 'Waiting for a person'], open: ['b', 'In conversation'], closed: ['g', 'Ended'] };
async function chatView(chats, id, pn, people, tabs) {
  W.opChat = id || null;
  const order = { waiting: 0, open: 1, compass: 2, closed: 3 };
  const list = [...chats].sort((a, b) => (order[a.status] - order[b.status]) || (new Date(b.updated_at) - new Date(a.updated_at)));
  const rows = list.map((c) => `<tr data-href="${B()}inbox/chat/${c.id}/"${c.id === id ? ' class="on"' : ''}>${td(`<div class="op-n"><b>${esc(pn(c.owner_id))}</b><small>${esc(O.biz?.find((b) => b.id === c.business_id)?.name || '')}</small></div>`)}${td(`${age(c.updated_at)} ago`, 'hm')}${td(opPl(...(c.status === 'open' && c.last_sender === 'customer' ? ['a', 'Needs reply'] : CHS[c.status] || ['', c.status])))}</tr>`);
  const cur = chats.find((c) => c.id === id);
  let conv = none('message', 'Pick a chat', 'Chats show here when a customer taps “Talk to a person”. You can also read what Compass told them.');
  if (cur) {
    const ms = (await q(sb.from('enc_chat_messages').select('*').eq('chat_id', cur.id).order('created_at').limit(400))) || [];
    const phone = people.find((x) => x.id === cur.owner_id)?.phone;
    const bub = (m) => m.sender === 'system' ? `<div style="align-self:center;font-size:12px;color:var(--f);text-align:center;max-width:90%">${esc(m.body)}</div>`
      : `<div style="align-self:${m.sender === 'agent' ? 'flex-end' : 'flex-start'};max-width:85%;padding:10px 12px;border-radius:10px;background:${m.sender === 'agent' ? 'var(--blbg)' : m.sender === 'compass' ? '#f3f0ff' : 'var(--bg, #f4f4f4)'};font-size:14px;line-height:20px;white-space:pre-wrap"><small style="display:block;font-size:12px;color:var(--f);margin-bottom:2px">${esc(m.sender === 'customer' ? pn(cur.owner_id) : m.sender === 'compass' ? 'Compass (AI)' : 'Queen (you)')} · ${age(m.created_at)} ago</small>${esc(m.body)}</div>`;
    conv = `<div class="op-card"><h2 class="op-ct">${esc(pn(cur.owner_id))} · ${opPl(...(CHS[cur.status] || ['', cur.status]))}</h2>
      <p style="margin:0;font-size:13px;color:var(--m)">${phone ? `Phone ${esc(phone)} · ` : ''}<a href="${B()}customer/${cur.owner_id}/" data-link>Customer 360</a></p>
      <div data-opchat-list style="display:flex;flex-direction:column;gap:10px;max-height:480px;overflow:auto">${ms.map(bub).join('') || '<small>No messages yet.</small>'}</div>
      ${cur.status === 'closed' ? '<small style="color:var(--f)">This chat has ended.</small>' : `<form data-opchat="${cur.id}" style="display:flex;flex-direction:column;gap:8px"><label class="sr" for="opc">Reply</label><textarea id="opc" name="body" rows="3" maxlength="4000" required placeholder="Reply as Queen. The customer sees it instantly." style="padding:10px;border:1px solid var(--ln);border-radius:8px;font:inherit;font-size:14px"></textarea><div style="display:flex;gap:8px;justify-content:flex-end"><button class="b b-line b-sm" type="button" data-op="chatend" data-id="${cur.id}">End chat</button><button class="b b-blue b-sm" type="submit">Send</button></div></form>`}</div>`;
  }
  shell('inbox', [['Inbox', `${B()}inbox/`], ['Live chat']], `${head('Inbox', 'Live chat: Compass answers first. When a customer asks for a person, the chat waits here. You reply as Queen and they see it straight away.')}${tabs}<div class="op-split">${tbl([['Customer'], ['Updated', 'hm'], ['']], rows, 'No chats yet.')}${conv}</div>`);
  const l = document.querySelector('[data-opchat-list]'); if (l) l.scrollTop = l.scrollHeight;
  watchChats();
}
let opChan = null;
function watchChats() {
  if (opChan || !sb.channel) return;
  let t; const again = () => { clearTimeout(t); t = setTimeout(() => { if (/\/dashboard\/ops\/inbox\/chat\b/.test(location.pathname) && !document.activeElement?.matches('textarea')) rerender(); }, 300); };
  opChan = sb.channel('ops-chats')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'enc_chat_messages' }, again)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'enc_chats' }, again)
    .subscribe();
}

// ---------- Routes ----------
FLOW_ROUTES.unshift(
  [/^\/dashboard\/ops\/?$/, () => view('', overview), 'more'],
  [/^\/dashboard\/ops\/queue\/?$/, () => view('queue', () => queue('ready')), 'more'],
  [/^\/dashboard\/ops\/queue\/(waiting|submitted|approved)\/?$/, (t) => view('queue', () => queue(t)), 'more'],
  [/^\/dashboard\/ops\/workbench\/?$/, () => view('workbench', () => queue('ready', true)), 'more'],
  [/^\/dashboard\/ops\/case\/([0-9a-f-]{36})\/?$/, (id) => view('queue', () => caseView(id)), 'more'],
  [/^\/dashboard\/ops\/queries\/?$/, () => view('queries', queries), 'more'],
  [/^\/dashboard\/ops\/kyc\/?$/, () => view('kyc', () => kyc()), 'more'],
  [/^\/dashboard\/ops\/kyc\/([0-9a-f-]{36})\/?$/, (id) => view('kyc', () => kyc(id)), 'more'],
  [/^\/dashboard\/ops\/customers\/?$/, () => view('customers', customers), 'more'],
  [/^\/dashboard\/ops\/customer\/([0-9a-f-]{36})\/?$/, (id) => view('customers', () => customer(id)), 'more'],
  [/^\/dashboard\/ops\/customer\/([0-9a-f-]{36})\/(filings|payments|profile|team|support|documents)\/?$/, (id, t) => view('customers', () => customer(id, t)), 'more'],
  [/^\/dashboard\/ops\/payments\/?$/, () => view('payments', () => payments('confirm')), 'more'],
  [/^\/dashboard\/ops\/payments\/(paid|refunded)\/?$/, (t) => view('payments', () => payments(t)), 'more'],
  [/^\/dashboard\/ops\/pricing\/?$/, () => view('pricing', pricing), 'more'],
  [/^\/dashboard\/ops\/team\/?$/, () => view('team', team), 'more'],
  [/^\/dashboard\/ops\/audit\/?$/, () => view('audit', auditView), 'more'],
  [/^\/dashboard\/ops\/names\/?$/, () => view('names', () => names()), 'more'],
  [/^\/dashboard\/ops\/names\/([0-9a-f-]{36})\/?$/, (id) => view('names', () => names(id)), 'more'],
  [/^\/dashboard\/ops\/command\/?$/, () => view('command', command), 'more'],
  [/^\/dashboard\/ops\/emails\/?$/, () => view('emails', emails), 'more'],
  [/^\/dashboard\/ops\/automations\/?$/, () => view('automations', automations), 'more'],
  [/^\/dashboard\/ops\/insights\/?$/, () => view('insights', insights), 'more'],
  [/^\/dashboard\/ops\/inbox\/?$/, () => view('inbox', () => inbox('requests')), 'more'],
  [/^\/dashboard\/ops\/inbox\/r\/([0-9a-f-]{36})\/?$/, (id) => view('inbox', () => inbox('requests', id)), 'more'],
  [/^\/dashboard\/ops\/inbox\/messages\/?$/, () => view('inbox', () => inbox('messages')), 'more'],
  [/^\/dashboard\/ops\/inbox\/chat\/?$/, () => view('inbox', () => inbox('chat')), 'more'],
  [/^\/dashboard\/ops\/inbox\/chat\/([0-9a-f-]{36})\/?$/, (id) => view('inbox', () => inbox('chat', id)), 'more'],
  [/^\/dashboard\/ops\/inbox\/messages\/([0-9a-f-]{36})\/?$/, (id) => view('inbox', () => inbox('messages', id)), 'more'],
);

// ---------- Events ----------
const onO = () => /\/dashboard\/ops\b/.test(location.pathname);
const rerender = () => C().render?.();
const csv = (name, rows) => { const s = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'); const u = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); const a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); };
document.addEventListener('click', async (e) => {
  if (!onO()) return;
  const tr = e.target.closest('.op-tbl tr[data-href]');
  if (tr && !e.target.closest('a,button,input,select,label')) return C().go(tr.dataset.href);
  const b = e.target.closest('[data-op]'); if (!b || b.tagName === 'SELECT' || b.type === 'checkbox') return;
  const a = b.dataset.op, f = W.opCase;
  if (a === 'copy') { navigator.clipboard?.writeText(b.dataset.v || '').then(() => C().toast('Copied.'), () => C().toast('Couldn’t copy.')); return; }
  if (a === 'fqpick') {
    const det = [...document.querySelectorAll('details')].find((x) => x.querySelector('[data-opform="fq"]')); if (!det) return C().toast('This filing can’t be queried now.');
    det.open = true; const sel = det.querySelector('select[name=t]'), ta = det.querySelector('textarea[name=m]');
    const want = b.dataset.t || ''; const opt = [...sel.options].find((o) => o.value === want) || [...sel.options].find((o) => o.value === 'other|note||text');
    if (opt) sel.value = opt.value; if (opt?.value !== want || want.startsWith('other|')) ta.value = `About ${b.dataset.l}: `;
    det.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => ta.focus(), 300); return;
  }
  const run = async (fn, ok) => { b.disabled = true; try { await fn(); if (ok) C().toast(ok); O.loaded = 0; rerender(); } catch (err) { b.disabled = false; C().toast(friendly(err)); } };
  if (a === 'opsw') { W.opSw = !W.opSw; return nav(location.pathname.replace(/^\/dashboard\/ops\/?/, '').split('/')[0]); }
  if (a === 'invadmin') { W.opInv = !W.opInv; return rerender(); }
  if (a === 'acc') return run(async () => { const { error } = await sb.rpc('enc_set_access', { p_user: b.dataset.u, p_what: b.dataset.w, p_on: b.dataset.v === '1' }); if (error) throw error; }, b.dataset.v === '1' ? `${b.dataset.w === 'admin' ? 'Admin' : 'Partner'} access on.` : 'Access removed.');
  if (a === 'appok' || a === 'appdec') return run(async () => { const { error } = await sb.rpc('enc_decide_partner_app', { p_id: b.dataset.id, p_approve: a === 'appok' }); if (error) throw error; }, a === 'appok' ? 'Approved. The Partner portal now shows in their menu.' : 'Declined.');
  if (a === 'rqst') return run(async () => { const { error } = await sb.from('enc_support_requests').update({ status: b.dataset.v, updated_at: new Date().toISOString() }).eq('id', b.dataset.id); if (error) throw error; await audit(`Support request set to ${b.dataset.v}`); }, 'Status updated.');
  if (a === 'chatend') return run(async () => { const { error } = await sb.rpc('enc_chat_close', { p_chat: b.dataset.id }); if (error) throw error; }, 'Chat ended.');
  if (a === 'optheme') { const d = document.documentElement.getAttribute('data-theme') !== 'dark'; document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light'); try { localStorage.setItem('enc-ops-theme', d ? 'dark' : 'light'); } catch (_) { /* keep for this visit */ } return rerender(); }
  if (a === 'tpl') { W.opTpl = b.dataset.v; return rerender(); }
  if (a === 'auto') { W.opAuto = b.dataset.v; return rerender(); }
  if (a === 'broadcast') return isAdmin() && broadcastSheet();
  if (a === 'fbcsv') return csv(`encirco-feedback-${today()}.csv`, [['Date', 'Score', 'Topic', 'Comment', 'Status'], ...(O.fb || []).map((x) => [x.created_at, x.score, x.topic, x.comment, x.status])]);
  if (a === 'svc') { W.opSvc = b.dataset.v; return rerender(); }
  if (a === 'cf') { W.opCf = b.dataset.v; return rerender(); }
  if (a === 'ak') { W.opAk = b.dataset.v; return rerender(); }
  if (a === 'csv') return csv(`encirco-queue-${today()}.csv`, [['Ref', 'Customer', 'Service', 'Status', 'Payment', 'Amount', 'Agent', 'Submitted'], ...O.f.filter(open).map((x) => [ref(x), cust(x), svc(x), x.status, x.payment_status, x.amount_ngn, staffName(x.assignee), x.submitted_at])]);
  if (a === 'ccsv') return csv(`encirco-customers-${today()}.csv`, [['Workspace', 'Name', 'Email', 'Phone', 'Plan', 'Joined'], ...(O.cust || []).map((u) => [u.workspace_name, u.full_name, u.email, u.phone, u.plan, u.created_at])]);
  if (a === 'acsv') return csv(`encirco-audit-${today()}.csv`, [['Time', 'Actor', 'Kind', 'Action', 'Ref'], ...(O.auditRows || []).map((x) => [x.at, x.actor_name, x.actor_kind, x.action, x.ref])]);
  if (a === 'assignall') return run(async () => { const xs = O.f.filter((x) => QT[0][2](x) && !x.assignee); for (const x of xs) await upd(x, { assignee: O.me.user_id }, `Assigned to ${O.me.name}`); }, 'Assigned to you.');
  if (a === 'paid' && f) return run(async () => { await upd(f, { payment_status: 'paid', paid_at: new Date().toISOString() }, `Confirmed payment ${money(f.amount_ngn || 0)}`); }, 'Payment confirmed.');
  if (a === 'paymode') { const v = b.dataset.v; if (W.opPm !== v) { W.opPm = v; return rerender(); } W.opPm = null; return run(async () => { const { error } = await sb.rpc('enc_set_payment_mode', { p_mode: v }); if (error) throw error; await audit(`Switched payments to ${v === 'live' ? 'real money' : 'test mode'}`); W.payCfg = null; }, v === 'live' ? 'Payments now take real money.' : 'Payments are in test mode.'); }
  if (a === 'confirm') { const x = O.f.find((y) => y.id === b.dataset.id); return run(() => upd(x, { payment_status: 'paid', paid_at: new Date().toISOString() }, `Confirmed payment ${money(x.amount_ngn || 0)}`), 'Payment confirmed.'); }
  if (a === 'refund') { const x = O.f.find((y) => y.id === b.dataset.id); if (W.opRef !== x.id) { W.opRef = x.id; return rerender(); } W.opRef = null; return run(async () => { await upd(x, { payment_status: 'refunded' }, `Marked refunded ${money(x.amount_ngn || 0)}`); await event(x, 'payment', 'Refund sent', `${money(x.amount_ngn || 0)} refunded by Encirco`); }, 'Marked refunded.'); }
  if (a === 'fqok') return run(async () => { const { error } = await sb.rpc('enc_resolve_field_query', { p_query: b.dataset.id, p_reopen: null }); if (error) throw error; await audit('Accepted a query answer', f); }, 'Marked resolved.');
  if (a === 'fqre') { W.opFqRe = b.dataset.id; return rerender(); }
  if (a === 'resume' && f) return run(async () => { const back = f.data?.pre_query_status || (f.registry_ref ? 'in_review' : 'submitted'); const dd = { ...(f.data || {}) }; delete dd.pre_query_status; await upd(f, { status: back, query_text: null, data: dd }, 'Query resolved · back to review'); await event(f, 'review', 'Back in review', 'Your filing agent is checking your answer.'); }, 'Back in review.');
  if (a === 'reject' && f) { if (W.opRej !== f.id) { W.opRej = f.id; return rerender(); } W.opRej = null; return run(async () => { await upd(f, { status: 'rejected' }, 'Rejected'); await event(f, 'rejected', `${agency(f)} didn’t accept this filing`, 'Your filing agent will explain what to do next.'); }, 'Rejected.'); }
  if (a === 'verify') return run(async () => {
    const { error } = await sb.from('enc_documents').update({ verified: true }).eq('id', b.dataset.id); if (error) throw error; await audit('Verified a document', f);
    // Once every document on the filing is verified, the customer's "Documents checked" step ticks.
    const { count } = await sb.from('enc_documents').select('id', { count: 'exact', head: true }).eq('filing_id', f.id).eq('verified', false);
    if (!count && !f.data?.docs_checked) { await upd(f, { data: { ...(f.data || {}), docs_checked: true } }); await event(f, 'docs_checked', 'Documents checked', 'Queen checked every document'); }
  }, 'Verified.');
  if (a === 'tmack' || a === 'tmpub') return run(async () => {
    const key = a === 'tmack' ? 'ack' : 'published';
    await upd(f, { data: { ...(f.data || {}), [key]: true } }, a === 'tmack' ? 'Acknowledgement letter received' : 'Published in the Trademark Journal');
    await event(f, key, a === 'tmack' ? 'Acknowledgement letter received' : 'Published in the Trademark Journal', a === 'tmack' ? 'The registry acknowledged your application' : 'Two months for anyone to object');
  }, 'Done. The customer can see it.');
  if (a === 'view') { const w = window.open('', '_blank'); try { const { data, error } = await sb.storage.from('enc-vault').createSignedUrl(b.dataset.path, 300); if (error) throw error; w.location = data.signedUrl; } catch (err) { w?.close(); C().toast(friendly(err)); } return; }
  if (a === 'kycok' || a === 'kycask') {
    const ids = b.dataset.ids.split(','), nm = b.dataset.name;
    return run(async () => {
      const { data: docs } = await sb.from('enc_documents').select('id, filing_id, kind').in('id', ids);
      const fl = O.f.find((x) => x.id === docs?.[0]?.filing_id);
      if (a === 'kycok') { const { error } = await sb.from('enc_documents').update({ verified: true }).in('id', ids); if (error) throw error; await audit(`Approved KYC · ${nm}`, fl); }
      else if (fl) { await upd(fl, { status: 'query', query_text: `Please upload clearer identity documents for ${nm} (${docs.map((x) => x.kind).join(', ')}).` }, `KYC · asked for new documents for ${nm}`); await event(fl, 'query', 'Your filing agent needs something', `Please upload clearer identity documents for ${nm}.`); }
    }, a === 'kycok' ? 'Approved.' : 'Customer asked for new documents.');
  }
  if (a === 'checking') return run(async () => { const { error } = await sb.from('enc_name_checks').update({ status: 'checking', agent: O.me.user_id, agent_name: O.me.name }).eq('id', b.dataset.id); if (error) throw error; });
  if (a === 'price') {
    const r = b.closest('tr'), v = (n) => r.querySelector(`[name=${n}]`);
    return run(async () => { const { error } = await sb.rpc('enc_admin_set_price', { p_slug: b.dataset.slug, p_gov: Number(String(v('gov')?.value ?? '').replace(/\D/g, '')) || 0, p_fee: Number(String(v('fee')?.value ?? '').replace(/\D/g, '')) || 0, p_time: v('time')?.value || '', p_live: !!v('live')?.checked }); if (error) throw error; }, 'Price saved.');
  }
});
document.addEventListener('change', async (e) => {
  if (!onO()) return;
  const t = e.target;
  if (t.matches('select[data-oprole]')) {
    t.disabled = true;
    const { error } = await sb.rpc('enc_set_staff_role', { p_user: t.dataset.oprole, p_role: t.value || null });
    t.disabled = false;
    if (error) { C().toast(friendly(error)); return rerender(); }
    C().toast(t.value ? `Role set: ${ROLES[t.value]}.` : 'Console access removed.'); return rerender();
  }
  if (t.matches('select[data-op=assign]') && W.opCase) { try { await upd(W.opCase, { assignee: t.value || null }, t.value ? `Assigned to ${staffName(t.value)}` : 'Unassigned'); C().toast('Assigned.'); rerender(); } catch (err) { C().toast(friendly(err)); } }
  if (t.matches('[data-opsw]')) {
    const err = $('[data-opswerr]'), k = t.dataset.opsw, v = t.checked;
    if (err) err.hidden = true;
    t.disabled = true;
    try { if (!isAdmin()) throw new Error('Only admins can flip switches.'); await setSettings([[k, v ? 'on' : 'off']]); await audit(`Switched ${t.dataset.l} ${v ? 'on' : 'off'}`); C().toast(`${t.dataset.l} ${v ? 'on' : 'off'}.`); }
    catch (er) { t.checked = !v; if (err) { err.textContent = er.message === SAVE_ERR ? SAVE_ERR : `Couldn’t save, ${friendly(er)}`; err.hidden = false; } }
    t.disabled = !isAdmin();
    return;
  }
  if (t.matches('[data-op=shift]')) { const { error } = await sb.from('enc_staff').update({ on_shift: t.checked }).eq('user_id', O.me.user_id); if (error) return C().toast(friendly(error)); O.me.on_shift = t.checked; rerender(); }
});
let qT;
document.addEventListener('input', (e) => {
  const t = e.target; if (!onO()) return;
  const key = t.matches('[data-opf]') ? 'opF' : t.matches('[data-opcq]') ? 'opCq' : t.matches('[data-opaq]') ? 'opAq' : t.matches('[data-optq]') ? 'opTq' : null;
  if (!key) return;
  W[key] = t.value; clearTimeout(qT);
  qT = setTimeout(() => { const sel = `[data-${key.replace('op', 'op').toLowerCase()}]`; rerender(); setTimeout(() => { const i = $(sel); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); }, 250);
});
document.addEventListener('keydown', (e) => {
  if (e.target.matches?.('[data-opq]') && e.key === 'Enter') {
    const q = e.target.value.trim().toLowerCase(); if (!q) return;
    const hit = O.f.find((f) => ref(f).toLowerCase() === q || ref(f).toLowerCase().includes(q) || (f.businesses?.rc_number || '').toLowerCase().includes(q.replace(/^rc\s*/, '')) || cust(f).toLowerCase().includes(q));
    if (hit) return C().go(`${B()}case/${hit.id}/`);
    W.opCq = e.target.value; C().go(`${B()}customers/`);
  }
});
document.addEventListener('submit', async (e) => {
  if (e.target.matches('[data-opchat]')) {
    e.preventDefault();
    const fm = e.target, body = fm.body.value.trim(), btn = $('button[type=submit]', fm); if (!body) return;
    btn.disabled = true;
    const { error } = await sb.from('enc_chat_messages').insert({ chat_id: fm.dataset.opchat, sender: 'agent', body });
    if (error) { btn.disabled = false; return C().toast(friendly(error)); }
    fm.body.value = ''; return rerender();
  }
  if (e.target.matches('[data-opreply]')) {
    e.preventDefault();
    const fm = e.target, body = fm.body.value.trim(), btn = $('button[type=submit]', fm); if (!body) return;
    btn.disabled = true;
    const { error } = await sb.from('enc_messages').insert({ filing_id: fm.dataset.opreply, owner_id: fm.dataset.owner, sender: 'staff', kind: 'message', author_name: O.me?.name || 'Encirco', body });
    if (error) { btn.disabled = false; return C().toast(friendly(error)); }
    await audit('Replied to a customer message', O.f.find((x) => x.id === fm.dataset.opreply)); C().toast('Reply sent. It shows on the customer’s filing page.'); return rerender();
  }
  const fm = e.target; if (!fm.matches('[data-opform]')) return;
  e.preventDefault();
  const k = fm.dataset.opform, fd = new FormData(fm), f = W.opCase, btn = $('button[type=submit]', fm);
  if (btn) btn.disabled = true;
  if (k === 'broadcast') {
    const m = String(fd.get('msg') || '').trim(), err = $('[data-opbcerr]', fm);
    err.hidden = true;
    if (!m) { err.textContent = 'Write the message.'; err.hidden = false; btn.disabled = false; return; }
    try { if (!isAdmin()) throw new Error('Only admins can broadcast.'); await setSettings([['announcement', m], ['announcement_on', fd.get('show') ? 'on' : 'off']]); await audit('Saved the announcement bar'); kit.closeSheet(); C().toast('Announcement saved. No email was sent.'); rerender(); }
    catch (er) { err.textContent = er.message === SAVE_ERR ? SAVE_ERR : `Couldn’t save, ${friendly(er)}`; err.hidden = false; btn.disabled = false; }
    return;
  }
  try {
    if (k === 'filed') { await upd(f, { status: 'in_review', registry_ref: String(fd.get('ref') || '').trim() || null }, `Filed with ${agency(f)}`); await event(f, 'submitted', `Filed with ${agency(f)}`, fd.get('ref') ? `Reference ${fd.get('ref')}` : null); C().toast(`Marked filed with ${agency(f)}.`); }
    if (k === 'fq') { const [sec, fld, pid, need] = String(fd.get('t') || '').split('|'); const lab = fm.querySelector('select[name=t]').selectedOptions[0]?.textContent || fld; const m = String(fd.get('m') || '').trim(); if (m.length < 3) throw new Error('Say what needs fixing.'); const { error } = await sb.rpc('enc_raise_field_query', { p_filing: f.id, p_section: sec, p_field: fld, p_label: lab.replace(/ \((upload|typed answer)\)$/, ''), p_person: pid || null, p_message: m, p_need: need }); if (error) throw error; await audit(`Queried: ${lab}`, f); W.opFq = false; C().toast('Query sent. The customer sees it on their filing.'); }
    if (k === 'fqre') { const m = String(fd.get('m') || '').trim(); if (m.length < 3) throw new Error('Say what’s still wrong.'); const { error } = await sb.rpc('enc_resolve_field_query', { p_query: fm.dataset.id, p_reopen: m }); if (error) throw error; W.opFqRe = null; C().toast('Asked again.'); }
    if (k === 'query') { const q = String(fd.get('q') || '').trim(); if (q.length < 3) throw new Error('Write the query.'); await upd(f, { status: 'query', query_text: q, data: f.status === 'query' ? f.data : { ...(f.data || {}), pre_query_status: f.status } }, 'Raised a query'); await event(f, 'query', 'Your filing agent needs something', q); C().toast('Query sent to the customer.'); }
    if (k === 'approve') {
      const rc = String(fd.get('rc') || '').trim().replace(/^(rc|bn)[\s:.-]*/i, '').trim();
      if (['company', 'business-name'].includes(f.filing_slug) && !rc) throw new Error('Enter the registration number.');
      const all = (APPROVE_FILES[f.filing_slug] || APPROVE_FILES._).map(([n, t, req, folder, kind]) => ({ file: fd.get(n), t, req, folder, kind }));
      const missing = all.filter((x) => x.req && !(x.file && x.file.size)).map((x) => x.t);
      if (missing.length) throw new Error(`Upload the ${missing.join(', ')}.`);
      const ups = all.filter((x) => x.file && x.file.size);
      for (const x of ups) if (x.file.size > 10485760 || !/^(application\/pdf|image\/(png|jpeg|webp))$/.test(x.file.type)) throw new Error(`${x.t}: upload a PDF, JPG or PNG under 10 MB.`);
      for (const x of ups) {
        const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[x.file.type];
        const path = `${f.owner_id}/filings/${f.id}/${x.kind}-${Date.now()}.${ext}`;
        const up = await sb.storage.from('enc-vault').upload(path, x.file, { contentType: x.file.type }); if (up.error) throw up.error;
        const { error } = await sb.from('enc_documents').insert({ owner_id: f.owner_id, business_id: f.business_id, filing_id: f.id, folder: x.folder, name: `${x.t}.${ext}`, path, size_bytes: x.file.size, mime: x.file.type, kind: x.kind, verified: true });
        if (error) throw error;
      }
      await upd(f, { status: 'approved', rc_number: rc || f.rc_number || null }, `Approved${rc ? ` · ${rcTxt(rc)}` : ''}`);
      await event(f, 'approved', `${agency(f)} approved your filing`, rc ? `Registration number ${rcTxt(rc)}` : null);
      C().toast('Approved. The customer can see it now.');
    }
    if (k === 'note') { const body = String(fd.get('body') || '').trim(); if (!body) throw new Error('Write a note.'); const { error } = await sb.from('enc_staff_notes').insert({ filing_id: f.id, body }); if (error) throw error; }
    if (k === 'invadmin') {
      const em = String(fd.get('email') || '').trim().toLowerCase();
      const { data, error } = await sb.rpc('enc_access_list'); if (error) throw error;
      const u = (data || []).find((r) => (r.email || '').toLowerCase() === em);
      if (!u) throw new Error('No Encirco account uses that email. Ask them to sign up first, then try again.');
      const r = await sb.rpc('enc_set_access', { p_user: u.user_id, p_what: 'admin', p_on: true }); if (r.error) throw r.error;
      W.opInv = false; C().toast(`${em} is now an admin.`);
    }
    if (k === 'staff') { const { error } = await sb.rpc('enc_admin_add_staff', { p_email: fd.get('email'), p_name: fd.get('name'), p_role: fd.get('role'), p_title: '', p_specialty: fd.get('specialty') || '' }); if (error) throw error; C().toast('Added to the team.'); }
    if (k === 'reserve') { const n = String(fd.get('name')); const { error } = await sb.from('enc_name_checks').update({ status: 'reserved', reserved_name: n, reservation_no: String(fd.get('no') || '').trim() || null, agent: O.me.user_id, agent_name: O.me.name }).eq('id', fm.dataset.id); if (error) throw error; await audit(`Reserved name ${n}`, O.f.find((x) => x.id === O.nameRows?.find((c) => c.id === fm.dataset.id)?.filing_id)); C().toast('Name reserved.'); }
    if (k === 'nquery') { const sug = ['s1', 's2', 's3'].map((x) => String(fd.get(x) || '').trim().toUpperCase()).filter(Boolean); const reason = [fd.get('why'), String(fd.get('detail') || '').trim()].filter(Boolean).join('. '); const { error } = await sb.from('enc_name_checks').update({ status: 'queried', reason, suggestions: sug, agent: O.me.user_id, agent_name: O.me.name }).eq('id', fm.dataset.id); if (error) throw error; await audit('Queried a name', O.f.find((x) => x.id === O.nameRows?.find((c) => c.id === fm.dataset.id)?.filing_id)); C().toast('Query sent.'); }
    O.loaded = 0; rerender();
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
});

// Shared with src/js/f-ops-p.js (Partner handoffs, Partners & API, Website & CMS).
export const opsKit = { O, B, $, $$, C, W, sb, esc, di, money, friendly, shell, view, head, kpi, tbl, td, pill, audit, isAdmin, hasRole, short, dt, age, days, ini, N, big, cust, ref, csv };
