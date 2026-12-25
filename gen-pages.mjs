// Writes the service landing pages from Figma "Website — encir.co" W13–W21 into src/pages/<slug>/index.html.
// Run it after changing copy here: `node gen-pages.mjs`. The output is committed; the build does not run this.
import { writeFileSync, mkdirSync } from 'node:fs';
import { ic as kit } from './src/js/v1-icons.js';

const ic = (n, s = 18) => kit(n, s, 'sv-i');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tag = (t, tone = 'grey') => `<span class="sv-tag ${tone}">${esc(t)}</span>`;
const btn = (style, label, href) => `<a class="w-btn ${style}" href="${href}">${label}</a>`;
const head = (t, h, sub = '', center = false) => `<div class="sv-head${center ? ' c' : ''}">${t ? tag(t) : ''}<h2 class="w-h2">${h}</h2>${sub ? `<p class="w-sub">${sub}</p>` : ''}</div>`;

const hero = ({ tag: t, h1, lead, ctas = [], img, alt, body = '' }) => `<section class="sv-hero" aria-labelledby="sv-h">
  ${tag(t)}
  <h1 class="w1-h1" id="sv-h">${h1}</h1>
  <p class="w1-lead">${lead}</p>
  ${ctas.length ? `<div class="w1-btns">${ctas.map(([s, l, h]) => `<a class="w1-btn ${s}" href="${h}"${s === 'dark' ? ' data-cta' : ''}>${l}</a>`).join('')}</div>` : ''}
  ${img ? `<figure class="w1-shot sv-shot"><img src="/assets/img/${img}" alt="${esc(alt)}" width="2432" height="1280" fetchpriority="high"></figure>` : ''}${body}
</section>`;
const cards = ({ t, h, sub, items, id }) => `<section class="w-sec sv-sec"${id ? ` id="${id}"` : ''}>${head(t, h, sub)}
  <div class="sv-cards">${items.map(([i, ti, tx, soon]) => `<article class="sv-card"><span class="sv-badge">${ic(i, 20)}</span><h3>${ti}${soon ? ` ${tag('Arriving soon', 'grey')}` : ''}</h3><p>${tx}</p></article>`).join('')}</div></section>`;
const steps = ({ h, items, id }) => `<section class="w-sec sv-sec sv-grey"${id ? ` id="${id}"` : ''}>${head('', h)}
  <ol class="sv-steps n${items.length}">${items.map(([ti, tx, tm], i) => `<li><span class="n" aria-hidden="true">${i + 1}</span><h3>${ti}</h3><p>${tx}</p>${tag(tm, 'blue')}</li>`).join('')}</ol></section>`;
const checklist = ({ t, h, sub, items }) => `<section class="w-sec sv-sec">${head(t, h, sub)}<ul class="sv-check">${items.map((x) => `<li>${ic('Check circle', 20)}<span>${x}</span></li>`).join('')}</ul></section>`;
const price = ({ h = 'Price', title, rows, total, note, side, id = 'price' }) => `<section class="w-sec sv-sec" id="${id}">${head('Price', h)}
  <div class="sv-price${side ? ' two' : ''}"><div class="sv-pc"><h3>${title}</h3>${rows.map(([k, v, g]) => `<div class="r${g ? ' g' : ''}"><span>${k}</span><span>${v}</span></div>`).join('')}<hr><div class="t"><span>You pay</span><b>${total}</b></div><p class="note">${note}</p></div>${side || ''}</div></section>`;
const faq = ({ h, qa }) => `<section class="w-sec w-faq sv-faq" id="faq">
  <div class="w-faq-l">${tag('Questions')}<h2 class="w-h2-36">${h}</h2></div>
  <div class="w-faq-r">${qa.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
</section>`;
const cta = (h, [l, u] = ['Start your business ›', '/signup/']) => `<section class="sv-cta"><div><h2>${h}</h2><div class="w1-btns">${btn('w-btn-acc', l, u)}${btn('w-btn-white', 'Talk to us', '/contact/')}</div></div></section>`;

// Answers shared with the home page FAQ.
const COMMON = {
  cancel: ['Can I cancel my plan any time?', 'Yes, any time from your dashboard. You keep access until the end of your billing period, and your Vault stays downloadable.'],
  partners: ['Do you work with accountants and lawyers?', 'Yes. Scale includes 10 team members, so your accountant or lawyer can work in the same account. Accountants who file for many clients can also apply to become an Encirco partner from their menu.'],
  refunds: ['How do refunds work?', 'Government fees already paid to an agency can’t be refunded. If a filing can’t be completed, we refund Encirco’s fee and any unused government fee.'],
};

const page = (file, { title, desc, html, script = '', image = '' }) => {
  mkdirSync(`src/pages/${file}`, { recursive: true });
  writeFileSync(`src/pages/${file}/index.html`, `<!--@head title="${esc(title)}" desc="${esc(desc)}" body="w"${image ? ` image="${image}"` : ''}-->
<!--@nav-->
<main id="main" class="w-c sv">
${html}
</main>
<!--@footer-->
${script}`);
};

// ---------- W13 · Business name checker ----------
page('name-check', {
  title: 'Business name checker, Encirco', desc: 'Check a business or company name against CAC’s naming rules for free, then reserve it with Encirco.',
  html: [
    hero({ tag: 'Free tool', h1: 'Is your business name free?', lead: 'Check your name against CAC’s naming rules in seconds: restricted words, misleading words and names that only differ by Ltd or spacing. Your agent runs the official CAC search when you reserve.',
      body: `<form class="sv-tool nc" data-nc novalidate>
    <div class="sv-search"><label class="in">${ic('Search', 20)}<span class="sr-only">Business name</span><input name="q" maxlength="80" placeholder="Chidera Ventures" autocomplete="off" required></label>
      <div class="sv-seg" role="radiogroup" aria-label="Type"><label><input type="radio" name="kind" value="bn" class="sr-only"><span>Business name</span></label><label><input type="radio" name="kind" value="co" class="sr-only" checked><span>Limited company</span></label></div>
      <button class="w-btn w-btn-acc w-btn-lg" type="submit">Check name</button></div>
    <div class="sv-res" data-res hidden></div>
  </form>` }),
    cards({ t: 'The rules', h: 'How CAC decides on a name', sub: 'Three checks decide most names. We run all three before you pay.', items: [['Copy', 'Not identical or too similar', 'No two businesses can share a name, and names that only differ by Ltd, Nigeria or spacing count as the same.'], ['Warning circle', 'No restricted words without consent', 'Words like Federal, Government, Bank, Insurance or Holdings need a letter from the right body.'], ['Shield', 'Nothing misleading or offensive', 'Names that suggest a link to the government or a public figure are not accepted.']] }),
    steps({ h: 'From name to company in three steps', items: [['Check', 'Search here for free, as many times as you like.', 'Instant'], ['Reserve', 'We hold the name with CAC for 60 days.', 'About 1 hour'], ['Register', 'Add directors and shares, and we file with CAC.', '2 to 5 working days']] }),
    faq({ h: 'Name questions', qa: [['How long does a name reservation last?', '60 days. If you register within that time, the name is yours. After that it goes back to the register.'], ['What if CAC rejects my name?', 'We suggest close alternatives and resubmit at no extra Encirco fee.'], ['Can I check a name for a business name and a company?', 'Yes. Pick Business name or Limited company before you check. Companies must end in Limited or Ltd, and we add it for you.'], ['Is this the official CAC search?', 'No. This tool checks CAC’s naming rules in your browser. It can’t see the register, so your agent runs the official CAC search when you reserve, before anything is filed.'], COMMON.partners, COMMON.refunds] }),
    cta('Found your name? Register it today.'),
  ].join('\n'),
  script: '<script src="/js/name-check.js" defer></script>',
});

// ---------- W14 · Business bank accounts ----------
const BANKS = [['Moniepoint', 'moniepoint', 'Opens in about 1 day', ['No opening deposit', 'Free POS terminal for retailers', 'Free transfers every month']], ['GTBank', 'gtbank', 'Opens in 2 to 3 days', ['No opening deposit through Encirco', 'Corporate internet banking', 'Debit card for directors']], ['Sterling', 'sterling', 'Opens in about 2 days', ['OneBank app for business', 'Low monthly fees', 'Good for agri and health businesses']], ['UBA', 'uba', 'Opens in about 3 days', ['Branches in 20 African countries', 'Dollar and naira accounts', 'Trade and import support']], ['PremiumTrust', 'premiumtrust', 'Opens in 1 to 2 days', ['Dedicated relationship manager', 'Quick account opening', 'SME loans after 6 months']]];
page('bank-accounts', {
  title: 'Business bank accounts, Encirco', desc: 'Open a business account with Moniepoint, GTBank, Sterling, UBA or PremiumTrust. Encirco sends your CAC documents for you.',
  html: [
    hero({ tag: 'Bank accounts', h1: 'Open a business account with the bank you want.', lead: 'Pick Moniepoint, GTBank, Sterling, UBA or PremiumTrust. We send your CAC documents and you get your account number by email.', ctas: [['dark', 'Open an account', '/signup/?need=bank'], ['white', 'How it works', '#how']], img: 'sv-bank.jpg', alt: 'Choosing a partner bank in Encirco' }),
    `<section class="w-sec sv-sec">${head('Partner banks', 'Five partner banks, one form', 'Free to open with any Encirco registration. You choose the bank, we do the paperwork.')}
  <div class="sv-banks">${BANKS.map(([n, s, t, l]) => `<article class="sv-card bk"><div class="t"><img src="/assets/img/bank-${s}.png" alt="" width="48" height="48" loading="lazy"><span><h3>${n}</h3><small>${t}</small></span></div><ul>${l.map((x) => `<li>${ic('Check', 16)}${x}</li>`).join('')}</ul>${btn('w-btn-white', `Open with ${n}`, `/signup/?need=bank&bank=${s}`)}</article>`).join('')}</div></section>`,
    steps({ h: 'How it works', id: 'how', items: [['Pick a bank', 'Compare the five banks and choose one, or two.', '2 minutes'], ['We send your documents', 'CAC certificate, status report and director IDs go straight to the bank.', 'Same day'], ['Sign with the bank', 'The bank confirms your signatories by video or at a branch.', '1 to 3 days'], ['Get your account number', 'By email and in Encirco. Your debit card follows.', 'Done']] }),
    checklist({ t: 'Checklist', h: 'What you need', sub: 'Most of this is already in Encirco if we registered your business.', items: ['CAC certificate and status report', 'NIN for every director and signatory', 'BVN for every signatory', 'Proof of business address, like a utility bill from the last 3 months', 'Board resolution to open the account, we write this for you'] }),
    faq({ h: 'Bank account questions', qa: [['Is it really free?', 'Yes. Opening the account is free with any Encirco registration. The bank may charge its normal monthly fees.'], ['Can I open accounts at two banks?', 'Yes. Free includes one account. On Growth and Scale you can open accounts at several banks at once.'], ['How long does it take?', 'Usually 1 to 3 days after the bank receives your documents, depending on the bank.'], ['Do I need to visit a branch?', 'Usually not. Most banks confirm signatories by video call. Some ask for one branch visit to sign.'], COMMON.partners, COMMON.refunds] }),
    cta('Open your business account this week.'),
  ].join('\n'),
});

// ---------- W15 · Limited company registration ----------
const compare = `<div class="sv-note"><h3>Not sure which you need?</h3><p>A limited company protects your personal assets and is better for raising money. A business name is cheaper and simpler for sole traders.</p>${btn('w-btn-white', 'Compare company and business name', '/business-name/')}</div>`;
page('company-registration', {
  title: 'Register a limited company in Nigeria, Encirco', desc: 'Name check, MEMART, director KYC and CAC filing, done for you in 2 to 5 working days. ₦50,000, all in.',
  html: [
    hero({ tag: 'Register a company', h1: 'Register your limited company in 2 to 5 working days.', lead: 'Name check, MEMART, director KYC and CAC filing, done for you. You see every fee before you pay.', ctas: [['dark', 'Start your company', '/signup/?need=company'], ['white', 'See prices', '#price']], img: 'sv-company.jpg', alt: 'Adding business details for a new company in Encirco' }),
    cards({ t: 'What is included', h: 'Everything a new company needs', items: [['Search', 'Name check and reservation', 'We check the naming rules, search the CAC register after you pay and hold your name for 60 days.'], ['File text', 'MEMART and articles', 'Written for your business, ready for e-signature.'], ['Users', 'Director and shareholder KYC', 'NIN checks for every director, done online.'], ['Building', 'CAC filing', 'We file and follow up until CAC approves.'], ['Shield', 'Certificate and status report', 'Saved in your Vault and sent by email.'], ['Bank', 'A business bank account', 'Free with Moniepoint, GTBank and three more.']] }),
    steps({ h: 'How it works', items: [['Choose a name', 'We check the naming rules now and search the CAC register after you pay.', 'Instant'], ['Add directors and shares', 'Upload IDs and sign online.', '10 minutes'], ['We file with CAC', 'We answer any question for you.', '2 to 5 working days'], ['Get your certificate', 'RC number, certificate and status report.', 'Done']] }),
    price({ h: 'Clear price, no surprises', title: 'Company with up to ₦1M share capital', rows: [['Price, all in', '₦50,000'], ['On Growth, 10% off', '₦45,000', 1]], total: '₦50,000', note: 'Includes VAT and government fees. ₦1,000,000 share capital is included; each extra ₦1,000,000 adds ₦20,000.', side: compare }),
    faq({ h: 'Company questions', qa: [['How long does registration take?', '2 to 5 working days once your documents are signed. CAC can take longer in busy weeks.'], ['Can a foreigner be a director?', 'Yes. Foreign directors need a valid passport, and companies with foreign shareholders have extra steps with the NIPC. Your agent tells you exactly what applies.'], ['What is the minimum share capital?', 'CAC’s minimum is ₦100,000 for a private company. Most founders start with ₦1,000,000, which keeps the filing fee at ₦10,000.'], ['Do I need a lawyer?', 'No. Encirco prepares your MEMART and files for you. If you want legal advice on your structure, we can connect you to a lawyer.'], COMMON.partners, COMMON.refunds] }),
    cta('Start your company in 30 seconds.'),
  ].join('\n'),
});

// ---------- W16 · Business name registration ----------
page('business-name', {
  title: 'Register a business name in Nigeria, Encirco', desc: 'For sole traders and partnerships. Your certificate in 1 to 3 working days for ₦40,000, all in.',
  html: [
    hero({ tag: 'Register a business name', h1: 'Register your business name for ₦40,000.', lead: 'For sole traders and partnerships. Get your certificate in 1 to 3 working days, then open a business account in your trading name.', ctas: [['dark', 'Register a business name', '/signup/?need=business-name'], ['white', 'Check a name', '/name-check/']], img: 'sv-business-name.jpg', alt: 'Choosing what to register in Encirco' }),
    cards({ t: 'Benefits', h: 'Why register a business name', items: [['Bank', 'Open a business account', 'Banks need your CAC certificate to open an account in your trading name.'], ['Shield', 'Protect your name', 'Nobody else can register the same name once it is yours.'], ['File text', 'Win bigger customers', 'Companies and government buyers ask for a registered supplier.']] }),
    steps({ h: 'How it works', items: [['Check the name', 'Check it against CAC’s naming rules for free.', 'Instant'], ['Add your details', 'Your NIN, address and what the business does.', '5 minutes'], ['We file with CAC', 'We handle any questions.', '1 to 3 working days'], ['Get your certificate', 'Saved in your Vault and emailed to you.', 'Done']] }),
    price({ title: 'Business name', rows: [['Price, all in', '₦40,000']], total: '₦40,000', note: 'Business names must file annual returns every year. On Growth we file them for you.' }),
    faq({ h: 'Business name questions', qa: [['Business name or limited company?', 'A business name is cheaper and simpler. A limited company keeps your personal assets separate from the business.'], ['Can I change it to a company later?', 'Yes. You register a new limited company, usually with the same name, and we move your filings across.'], ['Do I need to file annual returns?', 'Yes, every year. On Growth and Scale we file them for you.'], COMMON.cancel, COMMON.partners, COMMON.refunds] }),
    cta('Register your business name today.'),
  ].join('\n'),
});

// ---------- W17 · SCUML certificate ----------
page('scuml', {
  title: 'SCUML certificate, Encirco', desc: 'We check if you need SCUML, prepare the forms, arrange the address check and follow up until your certificate is issued.',
  html: [
    hero({ tag: 'SCUML', h1: 'Get your SCUML certificate without the queue.', lead: 'We check if you need it, prepare the forms, arrange the address check and follow up until your certificate is issued.', ctas: [['dark', 'Get SCUML', '/signup/?need=scuml'], ['white', 'Do I need it?', '#need']], img: 'sv-scuml.jpg', alt: 'A SCUML filing in Encirco' }),
    `<section class="w-sec sv-sec" id="need">${head('Check in 30 seconds', 'Do you need SCUML?', 'Banks ask for a SCUML certificate before they open an account for these businesses.')}
  <div class="sv-need"><div class="yes"><h3>You need it</h3><ul>${['Real estate agents and developers', 'Car and machine dealers', 'Jewellers and precious metal dealers', 'Hotels and restaurants', 'Supermarkets and wholesale traders', 'Accountants, lawyers and consultants', 'NGOs and churches'].map((x) => `<li>${ic('Check circle', 20)}${x}</li>`).join('')}</ul></div>
  <div class="no"><h3>You probably do not</h3><ul>${['Tech and software companies', 'Freelance designers and writers', 'Fashion designers who sell their own work', 'Farmers selling their own produce'].map((x) => `<li>${ic('Close', 20)}${x}</li>`).join('')}</ul></div></div></section>`,
    steps({ h: 'How it works', items: [['Tell us about the business', 'We confirm SCUML applies to you.', '5 minutes'], ['We prepare the forms', 'Using your registration records.', 'Same day'], ['Address check', 'An officer may stop by to confirm the address. We prepare you.', 'A few days'], ['Certificate issued', 'Saved in your Vault and sent to your bank.', '3 to 5 days']] }),
    price({ title: 'SCUML registration', rows: [['Price, all in', '₦55,000'], ['On Growth, 10% off', '₦49,500', 1]], total: '₦55,000', note: 'It is ₦55,000 all in.' }),
    faq({ h: 'SCUML questions', qa: [['What is SCUML?', 'A certificate that traders, dealers and some professionals need. Banks often ask for it.'], ['Why does my bank want it?', 'Banks must confirm that businesses in listed sectors are registered with SCUML before they open or keep an account for them.'], ['How long does it take?', 'Usually 3 to 5 working days, including the address check.'], ['Is there a late fee for not registering?', 'Yes. Businesses that must register and don’t can face fines and may have bank accounts restricted. Your agent can confirm whether it applies to you.'], COMMON.partners, COMMON.refunds] }),
    cta('Get your SCUML certificate this month.'),
  ].join('\n'),
});

// ---------- W18 · Trademarks ----------
page('trademarks', {
  title: 'Register a trademark in Nigeria, Encirco', desc: 'Protect your brand name and logo. Registry search, filing and every question handled until your certificate arrives.',
  html: [
    hero({ tag: 'Trademarks', h1: 'Protect your brand name and logo.', lead: 'Registry search, filing and every question handled until your certificate arrives. Most marks take 3 to 6 months.', ctas: [['dark', 'Register a trademark', '/signup/?need=trademark'], ['white', 'Search first', '/name-check/']], img: 'sv-trademarks.jpg', alt: 'Searching for a trademark in Encirco' }),
    cards({ t: 'What is included', h: 'What you can protect', items: [['Trademark', 'Your brand name', 'The word itself, in any font or colour.'], ['Image', 'Your logo', 'The design exactly as you use it.'], ['Message', 'A slogan', 'A short line you use in your marketing.'], ['Search', 'Registry search', 'We search the trademarks registry before you pay to file.'], ['Shield', 'Opposition watch', 'We alert you if someone files something similar.'], ['Refresh', 'Renewal reminders', 'Marks last 7 years. We remind you before they expire.']] }),
    steps({ h: 'From search to certificate', items: [['Search', 'We check the registry for conflicts.', '1 day'], ['File', 'We file in the right class, 25 for clothing, 30 for food and more.', 'Same day'], ['Acceptance and publication', 'The registry reviews and publishes your mark.', '2 to 4 months'], ['Certificate', 'Issued if nobody opposes it.', '3 to 6 months']] }),
    price({ title: 'Trademark, including search', rows: [['First class, all in', '₦60,000'], ['Each extra class', '₦50,000']], total: '₦60,000', note: 'Two classes are ₦110,000, three are ₦160,000. Pick from all 45 classes in the app.' }),
    faq({ h: 'Trademark questions', qa: [['Do I need a registered business first?', 'No. You can register a trademark as a person or a business.'], ['Which class do I need?', 'It depends on what you sell, for example class 25 for clothing and class 30 for food. Your agent recommends the classes when you start.'], ['What if someone opposes my mark?', 'Your agent prepares your response and tells you your options. Opposition proceedings can add time and fees, and we show you any extra cost first.'], COMMON.cancel, COMMON.partners, COMMON.refunds] }),
    cta('Protect your brand before someone else does.'),
  ].join('\n'),
});

// ---------- W19 · Business email ----------
page('business-email', {
  image: '/og-business-email.jpg',
  title: 'Business email at your own domain, Encirco', desc: 'Email at your own domain, with an inbox, shared inboxes and Compass. We buy the domain, create the mailboxes and connect everything for you.',
  html: [
    hero({ tag: 'Business email', h1: 'Look professional from day one.', lead: 'Email at your own domain, like chidera@chideraventures.ng. We buy the domain, create the mailboxes and connect everything for you.', ctas: [['dark', 'Set up business email', '/signup/?need=email'], ['white', 'See plans', '#plans']], img: 'sv-email.jpg', alt: 'Business email in Encirco' }),
    cards({ t: 'What is included', h: 'Everything you get', items: [['Globe', 'Your own domain', '.ng, .com.ng or .com, registered in your company name.'], ['Mail', 'Inbox, groups and shared inboxes', 'Read it in Encirco or any mail app, with Compass to draft replies.'], ['Inbox', 'Inbox inside Encirco', 'Read and reply without leaving Encirco, with Compass summaries.'], ['Users', 'Shared inboxes', 'hello@ and sales@ for the whole team, free.'], ['Sparkle', 'Compass drafts replies', 'A summary of each email and a reply ready to send.'], ['Shield', 'Security set up', 'SPF, DKIM and DMARC done right, so you do not land in spam.']] }),
    `<section class="w-sec sv-sec sv-grey" id="plans">${head('', 'Included in your plan', 'Business email comes with Growth and Scale. On Free you pay per mailbox.')}
  <div class="sv-plans">${[['Free', '₦4,500', 'a mailbox a month'], ['Growth', '2 included', '₦10,000 a month for the plan'], ['Scale', '20 included', '₦30,000 a month for the plan']].map(([a, b, c]) => `<div class="sv-plan"><h3>${a}</h3><b>${b}</b><small>${c}</small></div>`).join('')}</div></section>`,
    faq({ h: 'Email questions', qa: [['Can I use a domain I already own?', 'Yes. We connect it for you, or show you the 4 records to add yourself.'], ['Can I bring my old emails?', 'Yes. Queen can move old mail from Gmail, Yahoo, Outlook or most other providers into your new mailboxes, free.'], ['How long does setup take?', 'Usually a few hours once payment lands. Connecting a domain can take up to a day while the records spread.'], COMMON.cancel, COMMON.partners, COMMON.refunds] }),
    cta('Get your business email today.'),
  ].join('\n'),
});

// ---------- W20 · Company cost calculator ----------
const TABLE = [['Limited company, ₦1M shares (each extra ₦1M ₦20,000)', '₦50,000', '2 to 5 working days'], ['Business name', '₦40,000', '1 to 3 working days'], ['SCUML registration', '₦55,000', '3 to 5 working days'], ['Trademark, first class (each extra class ₦50,000)', '₦60,000', '3 to 6 months'], ['Annual returns', 'From ₦13,600', '1 to 3 working days'], ['Business bank account', 'Free', '1 to 3 days']];
page('cost-calculator', {
  title: 'Company cost calculator, Encirco', desc: 'Pick a service and see the full price before you start. One price, all in.',
  html: [
    hero({ tag: 'Calculator', h1: 'What will my company cost?', lead: 'Pick a service and see the full price before you start. One price, all in.',
      body: `<form class="sv-tool calc" data-calc novalidate>
    <div class="l"><p class="q">What do you need?</p><div class="sv-tiles" role="radiogroup" aria-label="Service">${[['company', 'Limited company', 'Building'], ['business-name', 'Business name', 'Briefcase'], ['scuml', 'SCUML', 'Shield'], ['trademark', 'Trademark', 'Trademark'], ['annual-returns', 'Annual returns', 'Calendar'], ['bank-account', 'Bank account', 'Bank']].map(([k, t, i], n) => `<label class="sv-tile"><input type="radio" name="svc" value="${k}" class="sr-only"${n ? '' : ' checked'}>${ic(i, 18)}${t}</label>`).join('')}</div>
      <label class="sv-field" data-only="company"><span>Share capital</span><span class="box"><span class="pre">₦</span><input name="cap" inputmode="numeric" value="1,000,000" aria-describedby="cap-msg"></span><small id="cap-msg" data-msg="cap">At least ₦100,000. Each ₦1,000,000 above ₦1,000,000 adds ₦20,000.</small></label>
      <label class="sv-field" data-only="trademark" hidden><span>Number of classes</span><span class="box"><input name="classes" type="number" min="1" max="45" value="1" aria-describedby="cls-msg"></span><small id="cls-msg" data-msg="classes">From 1 to 45 classes.</small></label>
      <label class="sv-field" data-only="annual-returns" hidden><span>Years to file</span><span class="box"><input name="years" type="number" min="1" max="10" value="1" aria-describedby="yrs-msg"></span><small id="yrs-msg" data-msg="years">From 1 to 10 years. For more, talk to us.</small></label>
      <p class="q">Your plan</p><div class="sv-seg" role="radiogroup" aria-label="Plan"><label><input type="radio" name="plan" value="free" class="sr-only" checked><span>Free</span></label><label><input type="radio" name="plan" value="growth" class="sr-only"><span>Growth, 10% off</span></label><label><input type="radio" name="plan" value="scale" class="sr-only"><span>Scale, 20% off</span></label></div></div>
    <div class="r" aria-live="polite"><h3>Your estimate</h3><div data-rows></div><hr><div class="t"><span>Total</span><b data-total></b></div><p class="tm">${ic('Clock', 16)}<span data-time></span></p><a class="w-btn w-btn-acc w-btn-lg" href="/signup/" data-go>Start this filing</a><small>Prices include VAT. You see the same numbers before you pay.</small></div>
  </form>` }),
    `<section class="w-sec sv-sec">${head('All prices', 'Every price, in one table')}
  <div class="sv-table" role="table"><div class="tr th" role="row"><span>Service</span><span>Price, all in</span><span>Time</span></div>${TABLE.map((r) => `<div class="tr" role="row">${r.map((c) => `<span>${c}</span>`).join('')}</div>`).join('')}</div></section>`,
    faq({ h: 'Price questions', qa: [['What does the price include?', 'Everything: our work, VAT and any government fees. You pay one price and we handle the rest.'], ['Do plans make filings cheaper?', 'Yes. Growth takes 10% off and Scale takes 20% off the full price of every filing, government fees included.'], ['Are there any hidden fees?', 'No. The price you see before you pay is the price you pay. If a government fee changes, we show you the new total first.'], COMMON.cancel, COMMON.partners, COMMON.refunds] }),
    cta('Know your number? Start today.'),
  ].join('\n'),
  script: '<script src="/js/calc.js" defer></script>',
});

// ---------- W21 · Compass ----------
page('compass', {
  title: 'Compass, your AI business advisor, Encirco', desc: 'Compass knows your filings, documents and deadlines. It answers in seconds, drafts replies and can start a filing for you.',
  html: [
    hero({ tag: 'Compass, your AI advisor', h1: 'Ask anything about your business.', lead: 'Compass knows your filings, documents and deadlines. It answers in seconds, drafts replies and can start a filing for you.', ctas: [['dark', 'Try Compass', '/signup/'], ['white', 'See plans', '#plans']], img: 'sv-compass.jpg', alt: 'Compass answering a question about SCUML' }),
    cards({ h: 'What Compass can do', items: [['Message', 'Answer from your own records', 'When is my annual return due? How much did we pay CAC last year? Compass checks your Vault.'], ['File text', 'Start filings for you', 'Ask Compass to register a business name and it fills the form for you to approve.'], ['Mail', 'Draft emails and replies', 'In your Encirco inbox: a summary of each email and a reply drafted for you to edit and send.'], ['Shield', 'Private to your business', 'Your data trains nothing. Every answer links to its source.'], ['Code', 'Works in Claude and Cursor', 'Use the Encirco MCP server to let your AI tools file for you.']] }),
    `<section class="w-sec sv-sec sv-grey" id="plans">${head('', 'Included in every plan')}
  <div class="sv-plans">${[['Free', '20 questions a month'], ['Growth', 'Unlimited'], ['Scale', 'Unlimited for your whole team']].map(([a, b]) => `<div class="sv-plan sm"><h3>${a}</h3><p>${b}</p></div>`).join('')}</div></section>`,
    faq({ h: 'Compass questions', qa: [['Is Compass a lawyer?', 'No. Compass explains rules and your records. For legal advice we connect you to a lawyer.'], ['Can Compass file without asking me?', 'No. Compass can fill in a filing, but nothing is submitted or paid until you approve it.'], ['Which languages does it speak?', 'Ask in the language you are most comfortable with and Compass replies in it. Filings themselves are prepared in English.'], COMMON.cancel, COMMON.partners, COMMON.refunds] }),
    cta('Ask Compass your first question.'),
  ].join('\n'),
});
// W22 · Bookings (Figma 724:10305)
page('bookings', {
  image: '/og-bookings.jpg',
  title: 'Booking page for your business, Encirco', desc: 'Your own booking page. Customers pick a time, pay by bank transfer and get the details by email. No more back and forth on WhatsApp.',
  html: [
    hero({ tag: 'Bookings', h1: 'Let customers book you, and pay before they come.', lead: 'Your own booking page at yourname.encir.co. Customers pick a time, pay by bank transfer and get the details by email. No more back and forth on WhatsApp.', ctas: [['dark', 'Create your booking page', '/signup/'], ['white', 'See an example', '#examples']], img: 'sv-bookings.jpg', alt: 'A booking page for Chidera Ventures with a calendar and open times' }),
    cards({ t: 'What you get', h: 'Everything you need to take bookings', items: [['Globe', 'Your own page', 'southcircle.encir.co, with your logo, your services and your prices. <a href="https://southcircle.encir.co">See an example</a>.'], ['Calendar', 'Pick a time', 'A calendar with your open days and times. Customers choose, you get notified.'], ['Bank', 'Paid when they book', 'Customers pay by bank transfer into your account before the booking is confirmed.'], ['Video', 'Your meeting link', 'Paste your Google Meet or Zoom link, or meet by phone, WhatsApp or in person.'], ['Clock', 'Your working hours', 'Set your hours, gaps between bookings, and block Nigerian public holidays.'], ['Palette', 'A background you choose', 'Photos, gradients or your own image behind your page, with Made with Encirco.']] }),
    `<section class="w-sec sv-sec sv-grey" id="examples">${head('', 'Looks like your brand', 'Pick a background for your page. Your details always sit on a clean white card.')}
  <div class="sv-ex">${[['dunes', 'Dunes'], ['mist', 'Misty forest'], ['sage', 'Sage gradient']].map(([f, n]) => `<img src="/assets/img/bk-ex-${f}.jpg" alt="Chidera Ventures booking page on a ${n.toLowerCase()} background" width="756" height="472" loading="lazy">`).join('')}</div></section>`,
    faq({ h: 'Booking questions', qa: [['Do my customers need an Encirco account?', 'No. They pick a time, add their name and phone number, and pay by bank transfer.'], ['How do customers pay?', 'By bank transfer into your own account. They see your bank details when they book, tell you once they have paid, and the booking is confirmed when you mark it paid.'], ['Can I use Google Meet or Zoom?', 'Yes. Connect Google Calendar or Zoom once and every booking gets its own meeting link, or paste a link you already use.']] }),
    cta('Get your booking page today.', ['Create your booking page', '/signup/']),
  ].join('\n'),
});
console.log('service pages written');
