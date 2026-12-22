// Usage: node brand/blog-covers.cjs src/assets/img/blog  (needs playwright)
// Renders the blog covers (1600x1000) in the Encirco Kit style.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FONTS = require('path').resolve(__dirname, '../src/fonts');
const OUT = process.argv[2];

const CSS = `
@font-face{font-family:C;src:url(file://${FONTS}/Calamantus-Regular.woff2);font-weight:400}
@font-face{font-family:C;src:url(file://${FONTS}/Calamantus-Medium.woff2);font-weight:500}
@font-face{font-family:C;src:url(file://${FONTS}/Calamantus-SemiBold.woff2);font-weight:600}
*{box-sizing:border-box;margin:0}
body{width:1600px;height:1000px;font-family:C,Inter,sans-serif;color:#111;-webkit-font-smoothing:antialiased;overflow:hidden}
.cv{position:relative;width:1600px;height:1000px;background:#f7f7f7;display:flex;align-items:center;justify-content:center;overflow:hidden}
.cv.tm{background:#f5f8ff}
.cv:before{content:"";position:absolute;inset:0;background-image:radial-gradient(#dedee1 1.6px,transparent 1.6px);background-size:36px 36px;opacity:.55}
.mark{position:absolute;left:64px;top:56px;display:flex;align-items:center;gap:14px;font-size:26px;font-weight:500;color:#6b6b6b;letter-spacing:-.3px}
.mark i{width:12px;height:12px;border-radius:50%;background:#0061fe;display:block}
.card{position:relative;background:#fff;border:2px solid #ebebed;border-radius:28px;box-shadow:0 30px 60px -30px rgba(17,24,39,.18),0 2px 4px rgba(17,24,39,.04);padding:40px 44px}
.h{font-size:34px;font-weight:500;letter-spacing:-.6px;line-height:1.2}
.s{font-size:26px;color:#6b6b6b;letter-spacing:-.3px;line-height:1.35}
.row{display:flex;align-items:center;gap:20px}
.pill{display:inline-flex;align-items:center;gap:10px;height:48px;padding:0 20px;border-radius:12px;font-size:24px;font-weight:500;background:#ebf2ff;color:#0a3a8c;white-space:nowrap}
.pill.g{background:#ecfdf3;color:#15803d}.pill.a{background:#fff8e6;color:#a16207}.pill.r{background:#fef2f2;color:#b91c1c}.pill.n{background:#f0f0f0;color:#555}
.ok{width:40px;height:40px;border-radius:50%;background:#0061fe;display:grid;place-items:center;flex:none}
.ok:after{content:"";width:16px;height:9px;border:4px solid #fff;border-top:0;border-right:0;transform:rotate(-45deg) translate(1px,-2px)}
.av{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;font-size:24px;font-weight:500;flex:none;color:#fff}
.line{height:2px;background:#f1f1f2;margin:24px 0}
.btn{display:inline-flex;align-items:center;height:60px;padding:0 30px;border-radius:999px;background:#0061fe;color:#fff;font-size:26px}
`;

const C = {
  // 0 · Side door: talking to users before the product exists
  'how-to-get-users-before-you-build-the-product-the-side-door-strategy': { cls: '', html: `
    <div class="card" style="width:720px;margin-right:-60px;z-index:1">
      <div class="row" style="justify-content:space-between"><div class="h">Founders' questions</div><span class="pill">Community</span></div>
      <div class="line"></div>
      ${[['AO', '#0061fe', 'How do I register a business name?', '214 replies'], ['TK', '#16a34a', 'Do I need SCUML to open an account?', '96 replies'], ['FE', '#7c3aed', 'What does CAC actually check?', '58 replies']].map(([a, c, q, n]) => `<div class="row" style="margin:22px 0"><span class="av" style="background:${c}">${a}</span><span style="flex:1"><div class="h" style="font-size:28px">${q}</div><div class="s">${n}</div></span></div>`).join('')}
    </div>
    <div class="card" style="width:520px;margin-top:300px;z-index:2">
      <div class="s">Before launch</div>
      <div style="font-size:120px;font-weight:500;letter-spacing:-4px;line-height:1.05;margin:6px 0 10px">1,000</div>
      <div class="s">people who already have the problem</div>
      <div class="line"></div>
      <div class="row"><span class="ok"></span><span class="h" style="font-size:28px">Product: not built yet</span></div>
    </div>` },
  // 1 · Raise money without giving up equity: cap table still 100%
  'unconventional-ways-to-raise-money-for-your-business-without-giving-up-equity': { cls: '', html: `
    <div class="card" style="width:500px;margin-right:-50px;z-index:2;text-align:center">
      <div class="s" style="text-align:left">Cap table</div>
      <div style="width:300px;height:300px;border-radius:50%;margin:30px auto;background:conic-gradient(#0061fe 0 100%);display:grid;place-items:center"><div style="width:200px;height:200px;border-radius:50%;background:#fff;display:grid;place-items:center"><div><div style="font-size:72px;font-weight:500;letter-spacing:-2px">100%</div><div class="s">yours</div></div></div></div>
      <span class="pill g">No shares sold</span>
    </div>
    <div class="card" style="width:800px;z-index:1;padding-left:96px">
      <div class="h">Raised this year</div>
      <div class="line"></div>
      ${[['Pre-sales, 3 annual contracts', '₦15,000,000'], ['Customer-funded feature', '₦4,000,000'], ['Services revenue', '₦6,500,000'], ['Family loan, 12 months', '₦2,000,000']].map(([k, v]) => `<div class="row" style="margin:24px 0"><span class="ok"></span><span class="h" style="font-size:28px;flex:1">${k}</span><span class="h" style="font-size:28px">${v}</span></div>`).join('')}
      <div class="line"></div>
      <div class="row"><span class="s" style="flex:1">Equity given away</span><span class="h">0%</span></div>
    </div>` },
  // 2 · Six months of building nothing: a calendar full of meetings
  'why-domain-expertise-beats-great-ideas': { cls: '', html: `
    <div class="card" style="width:980px">
      <div class="row" style="justify-content:space-between"><div class="h">March</div><span class="pill n">26 meetings · 0 shipped</span></div>
      <div class="line"></div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:16px">
        ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => `<div class="s" style="font-size:22px">${d}</div>`).join('')}
        ${Array.from({ length: 15 }, (_, i) => { const m = [0, 2, 5, 7, 10, 12].includes(i); const s = [1, 6, 11].includes(i); return `<div style="height:110px;border-radius:16px;padding:14px 16px;${m ? 'background:#f0f0f0;' : s ? 'background:#ebf2ff;' : 'border:2px dashed #ebebed;'}font-size:21px;line-height:1.3;color:${m ? '#9b9b9b' : '#0a3a8c'};${m ? 'text-decoration:line-through;' : ''}">${m ? 'Product sync<br>10:00' : s ? 'Stakeholder<br>call' : ''}</div>`; }).join('')}
      </div>
      <div class="line"></div>
      <div class="row"><span class="pill a">Caresync</span><span class="s">→</span><span class="pill">Encirco</span><span class="s" style="margin-left:auto">Build what you understand</span></div>
    </div>` },
  // 3 · Co-founder: same bus, different destinations
  'how-to-choose-a-co-founder-in-2026-without-regretting-it-later': { cls: '', html: `
    <div class="card" style="width:1180px;padding:48px 56px">
      <div class="row" style="justify-content:space-between"><div class="h">Benin → Lagos</div><span class="pill">Same bus, same destination?</span></div>
      <div style="position:relative;height:250px;margin-top:20px">
        <div style="position:absolute;left:30px;right:30px;top:110px;height:6px;border-radius:3px;background:#ebebed"></div>
        <div style="position:absolute;left:30px;width:28%;top:110px;height:6px;border-radius:3px;background:#0061fe"></div>
        ${[['Benin', 0, 1], ['Ore', 28, 1], ['Ondo Jct', 50, 0], ['Sagamu', 74, 0], ['Lagos', 100, 0]].map(([n, x, on]) => `<div style="position:absolute;left:calc(30px + (100% - 60px) * ${x / 100});top:94px;transform:translateX(-50%);text-align:center"><div style="width:38px;height:38px;border-radius:50%;margin:0 auto;background:${on ? '#0061fe' : '#fff'};border:6px solid ${on ? '#0061fe' : '#dedee1'}"></div><div class="s" style="margin-top:16px;color:#111">${n}</div></div>`).join('')}
        <div style="position:absolute;left:calc(30px + (100% - 60px) * .28);top:0;transform:translateX(-50%)"><span class="pill a">Co-founder gets off</span></div>
        <div style="position:absolute;right:0;top:0"><span class="pill g">You, all the way</span></div>
      </div>
      <div class="line"></div>
      <div class="row"><span class="av" style="background:#0061fe;width:72px;height:72px;font-size:20px">You</span><span class="av" style="background:#9b9b9b;width:72px;height:72px;margin-left:-34px;border:4px solid #fff">CF</span><span class="s">“If someone offered $20m tomorrow, would you sell?”</span></div>
    </div>` },
  // 4 · Branding: a wall of identical AI logos, one distinct brand
  'ai-made-branding-easier': { cls: '', html: `
    <div style="display:grid;grid-template-columns:repeat(5,236px);gap:28px;position:relative;margin-top:70px">
      ${Array.from({ length: 15 }, (_, i) => i === 7 ? `<div class="card" style="padding:0;height:236px;display:grid;place-items:center;border:3px solid #0061fe;box-shadow:0 30px 60px -20px rgba(0,97,254,.35);transform:scale(1.12);z-index:2"><div style="text-align:center"><div style="font-size:52px;font-weight:600;letter-spacing:-1.8px">encirco</div><div style="font-size:20px;color:#0061fe;margin-top:6px">Clear. Yours.</div></div></div>` : `<div class="card" style="padding:0;height:236px;display:grid;place-items:center;box-shadow:none"><div style="text-align:center;opacity:.55"><div style="width:62px;height:62px;border-radius:18px;margin:0 auto 14px;background:linear-gradient(135deg,#9db8e8,#c9d6ee)"></div><div style="font-size:22px;color:#9b9b9b">${['NovaAI', 'Flowly', 'Synkr', 'Zenta', 'Lumio', 'Optiq', 'Brightr', '', 'Nexo', 'Vantly', 'Qubio', 'Stackr', 'Orbix', 'Kuro', 'Velo'][i]}</div></div></div>`).join('')}
    </div>` },
  // 5 · Trademarks: registered everywhere except where it counts
  'what-every-nigerian-entrepreneur-should-know-about-trademarks-before-it-s-too-late': { cls: 'tm', html: `
    <div class="card" style="width:900px">
      <div class="row" style="justify-content:space-between"><div><div class="h">Adaeze Foods Ltd</div><div class="s">Who owns the brand?</div></div><span class="pill">Brand check</span></div>
      <div class="line"></div>
      ${[['Registered with CAC', 'RC 7741029', 'g', 'Done'], ['Domain name', 'adaezefoods.ng', 'g', 'Done'], ['Instagram handle', '@adaezefoods', 'g', 'Done'], ['Trademark, Class 29 and 30', 'Name and logo', 'r', 'Not protected']].map(([k, v, c, t]) => `<div class="row" style="margin:26px 0">${c === 'g' ? '<span class="ok"></span>' : '<span style="width:40px;height:40px;border-radius:50%;border:4px solid #f87171;flex:none"></span>'}<span style="flex:1"><div class="h" style="font-size:30px">${k}</div><div class="s">${v}</div></span><span class="pill ${c}">${t}</span></div>`).join('')}
      <div class="line"></div>
      <div class="row"><span class="s" style="flex:1">Protect it before it’s worth copying</span><span class="btn">Register trademark</span></div>
    </div>` },
  // 6 · All 45 trademark classes, 9 and 42 picked
  'trademark-classes-in-nigeria': { cls: 'tm', html: `
    <div class="card" style="width:1260px;padding:44px 50px">
      <div class="row" style="justify-content:space-between"><div><div class="h">Pick your trademark classes</div><div class="s">1–34 goods · 35–45 services</div></div><span class="pill">2 selected</span></div>
      <div class="line"></div>
      <div style="display:grid;grid-template-columns:repeat(15,1fr);gap:12px">
        ${Array.from({ length: 45 }, (_, i) => { const n = i + 1; const on = n === 9 || n === 42; const sv = n >= 35; return `<div style="height:62px;border-radius:14px;display:grid;place-items:center;font-size:24px;font-weight:500;${on ? 'background:#0061fe;color:#fff;' : sv ? 'background:#ebf2ff;color:#0a3a8c;' : 'background:#f7f7f7;color:#555;'}">${n}</div>`; }).join('')}
      </div>
      <div class="line"></div>
      <div class="row" style="gap:16px"><span class="pill" style="background:#0061fe;color:#fff">9 · Software and apps</span><span class="pill" style="background:#0061fe;color:#fff">42 · Technology services</span><span class="s" style="margin-left:auto">Protected only where you register</span></div>
    </div>` },
  // 7 · Untapped markets: six busy suya spots vs an empty street
  marketgap: { cls: '', html: `
    <div class="card" style="width:560px;margin-right:40px">
      <div class="row" style="justify-content:space-between"><div class="h">Street A</div><span class="pill g">Busy every evening</span></div>
      <div class="s" style="margin-top:6px">6 suya sellers</div>
      <div style="display:flex;align-items:flex-end;gap:16px;height:260px;margin-top:30px">${[78, 92, 64, 100, 85, 72].map((h) => `<div style="flex:1;height:${h}%;border-radius:12px;background:#0061fe"></div>`).join('')}</div>
      <div class="line"></div><div class="row"><span class="s" style="flex:1">Buyers a night</span><span class="h">412</span></div>
    </div>
    <div class="card" style="width:560px">
      <div class="row" style="justify-content:space-between"><div class="h">Street B</div><span class="pill n">“Nobody is doing this”</span></div>
      <div class="s" style="margin-top:6px">0 suya sellers</div>
      <div style="display:flex;align-items:flex-end;gap:16px;height:260px;margin-top:30px">${[1, 2, 3, 4, 5, 6].map(() => `<div style="flex:1;height:6px;border-radius:3px;background:#ebebed"></div>`).join('')}</div>
      <div class="line"></div><div class="row"><span class="s" style="flex:1">Buyers a night</span><span class="h">0</span></div>
    </div>
    <div style="position:absolute;bottom:70px;left:0;right:0;text-align:center;font-size:30px;color:#6b6b6b;letter-spacing:-.3px">Gap dey the market. No be say market dey the gap.</div>` },
  // 8 · Customer support: a celebrated dashboard that hides the real number
  'customer-support-is-not-a-competitive-advantage': { cls: '', html: `
    <div class="card" style="width:600px;margin-right:-40px;z-index:1">
      <div class="row" style="justify-content:space-between"><div class="h">Support this week</div><span class="pill g">Award winner</span></div>
      <div class="line"></div>
      <div class="s">Average first reply</div>
      <div style="font-size:110px;font-weight:500;letter-spacing:-4px;line-height:1.05;margin:4px 0 10px">4 min</div>
      <div class="row"><span class="pill g">↓ 22% vs last week</span></div>
    </div>
    <div class="card" style="width:680px;margin-top:280px;z-index:2;border-color:#f87171">
      <div class="s">The number nobody shows</div>
      <div class="row" style="margin-top:6px"><div style="font-size:110px;font-weight:500;letter-spacing:-4px;line-height:1.05">1,284</div><span class="pill r" style="margin-left:auto">↑ 31%</span></div>
      <div class="s">customers who had a problem</div>
      <div class="line"></div>
      <div class="row" style="gap:12px;flex-wrap:wrap"><span class="pill n">Failed payment</span><span class="pill n">Lost package</span><span class="pill n">Confusing step</span></div>
    </div>` },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  for (const [slug, c] of Object.entries(C)) {
    const cat = c.cls === 'tm' ? 'Trademarks' : 'Startups';
    await pg.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="cv ${c.cls}"><div class="mark"><i></i>Encirco · ${cat}</div>${c.html}</div></body></html>`);
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(150);
    await pg.screenshot({ path: path.join(OUT, `${slug}.jpg`), type: 'jpeg', quality: 86 });
  }
  await b.close();
  console.log('done', Object.keys(C).length);
})();
