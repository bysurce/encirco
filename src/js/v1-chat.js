// Live chat. Compass answers first; "Talk to a person" hands the chat to Queen (the Encirco team),
// who replies from the admin Inbox. Messages arrive in real time. Everything is stored in enc_chats / enc_chat_messages.
let C, chat = null, msgs = [], chan = null, open = false, busy = false, hist = [], toQueen = false, about = '', WA = '';
const $ = (s, r = document) => r.querySelector(s);

export function install(ctx) {
  C = ctx;
  C.openChat = (text) => { show(true); if (text) { const t = $('[data-chat-in]'); if (t) { t.value = text; t.focus(); } } };
  const b = document.createElement('button');
  b.className = 'ch1-fab'; b.type = 'button'; b.setAttribute('aria-label', 'Chat with Encirco'); b.dataset.chatFab = '';
  b.innerHTML = `${C.ic('Chat', 22)}<span>Chat</span><i hidden data-chat-dot></i>`;
  document.body.appendChild(b);
  b.addEventListener('click', () => show(!open));
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-open-chat]')) { e.preventDefault(); show(true); }
    const q = e.target.closest('[data-queen]'); if (q) { e.preventDefault(); pick(q.dataset.queen || ''); }
  });
  C.sb.from('enc_site_settings').select('value').eq('key', 'whatsapp_number').maybeSingle().then(({ data }) => { WA = String(data?.value || '').replace(/\D/g, ''); });
  resume();
}

// "Message Queen": chat here, or WhatsApp (faster, because Queen gets WhatsApp on her phone).
function pick(what) {
  about = what;
  document.querySelector('.qn1-bd')?.remove();
  const name = C.first(C.D.profile?.full_name) || '';
  const text = `Hi Queen, this is ${C.D.profile?.full_name || 'an Encirco customer'}${C.curBiz()?.name ? ` from ${C.curBiz().name}` : ''}.${what ? ` It’s about ${what}.` : ''} `;
  const wa = WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : '';
  const bd = document.createElement('div'); bd.className = 'qn1-bd';
  bd.innerHTML = `<div class="qn1" role="dialog" aria-modal="true" aria-labelledby="qn1h">
    <div class="qn1-h"><img src="/assets/img/queen.png" alt="" width="44" height="44"><div><b id="qn1h">Message Queen</b><small>Your agent at Encirco${what ? `, about ${C.esc(what)}` : ''}</small></div><button class="ib1" type="button" data-qx aria-label="Close">${C.ic('Close', 18)}</button></div>
    <p class="qn1-l">${name ? `${C.esc(name)}, how` : 'How'} would you like to reach her?</p>
    ${wa ? `<a class="qn1-o wa" href="${wa}" target="_blank" rel="noopener" data-qwa><span class="i">${WAI}</span><span class="c"><b>Chat on WhatsApp <em>2× faster</em></b><small>Queen gets WhatsApp messages on her phone, so she usually replies in about 5 minutes, about twice as fast as the chat here. Best if you’ll be away from Encirco.</small></span>${C.ic('Chevron right', 18)}</a>`
      : `<div class="qn1-o off"><span class="i">${WAI}</span><span class="c"><b>Chat on WhatsApp</b><small>Coming soon. Use the chat here for now.</small></span></div>`}
    <button class="qn1-o" type="button" data-qchat><span class="i">${C.ic('Chat', 20)}</span><span class="c"><b>Chat here in Encirco</b><small>Replies in about 10 minutes, 8am to 8pm. Your messages and her replies stay with your account, next to your filings.</small></span>${C.ic('Chevron right', 18)}</button>
  </div>`;
  document.body.appendChild(bd);
  const close = () => bd.remove();
  bd.addEventListener('click', (e) => {
    if (e.target === bd || e.target.closest('[data-qx]')) return close();
    if (e.target.closest('[data-qwa]')) return setTimeout(close, 300);
    if (e.target.closest('[data-qchat]')) { close(); toQueen = true; show(true); const t = document.querySelector('[data-chat-in]'); if (t && what && !t.value) t.value = `About ${what}: `; }
  });
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
  bd.querySelector('.qn1-o')?.focus();
}
const WAI = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7c-1.5 0-2.9-.4-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.4-.2Z"/></svg>';

async function resume() {
  const { data } = await C.sb.from('enc_chats').select('*').neq('status', 'closed').order('updated_at', { ascending: false }).limit(1);
  if (data?.[0]) { chat = data[0]; await load(); listen(); if (chat.last_sender === 'agent') dot(true); }
}
async function load() {
  const { data } = await C.sb.from('enc_chat_messages').select('*').eq('chat_id', chat.id).order('created_at').limit(300);
  msgs = data || [];
  hist = msgs.filter((m) => m.sender === 'customer' || m.sender === 'compass').map((m) => ({ role: m.sender === 'customer' ? 'user' : 'assistant', content: m.body })).slice(-8);
}
function listen() {
  if (chan || !C.sb.channel) return;
  chan = C.sb.channel(`chat-${chat.id}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'enc_chat_messages', filter: `chat_id=eq.${chat.id}` }, (p) => {
      if (msgs.some((m) => m.id === p.new.id)) return;
      msgs.push(p.new); if (!open && p.new.sender === 'agent') dot(true); draw();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'enc_chats', filter: `id=eq.${chat.id}` }, (p) => { chat = { ...chat, ...p.new }; draw(); })
    .subscribe();
}
const dot = (on) => { const d = $('[data-chat-dot]'); if (d) d.hidden = !on; };

function show(on) {
  open = on; dot(false);
  let p = $('.ch1');
  if (!on) { p?.remove(); $('[data-chat-fab]')?.classList.remove('on'); return; }
  $('[data-chat-fab]')?.classList.add('on');
  if (!p) {
    p = document.createElement('section'); p.className = 'ch1'; p.setAttribute('aria-label', 'Chat with Encirco');
    p.innerHTML = `<header><span class="who"><span class="av">${C.ic('Sparkle', 16)}</span><span><b data-chat-title></b><small data-chat-sub></small></span></span>
      <button class="ib1" type="button" data-chat-x aria-label="Close chat">${C.ic('Close', 18)}</button></header>
      <div class="ch1-b" data-chat-list aria-live="polite"></div>
      <form class="ch1-f" data-chat-form><label class="sr" for="chin">Message</label><textarea id="chin" data-chat-in rows="1" maxlength="4000" placeholder="Ask anything about your business"></textarea>
      <button class="k-btn brand md" type="submit" aria-label="Send">${C.ic('Arrow up', 18)}</button></form>`;
    document.body.appendChild(p);
    $('[data-chat-x]', p).addEventListener('click', () => show(false));
    const ta = $('[data-chat-in]', p);
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); p.querySelector('form').requestSubmit(); } });
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; });
    $('[data-chat-form]', p).addEventListener('submit', (e) => { e.preventDefault(); send(ta.value); });
    p.addEventListener('click', (e) => {
      if (e.target.closest('[data-chat-human]')) handoff();
      if (e.target.closest('[data-chat-new]')) { chat = null; msgs = []; hist = []; if (chan) { C.sb.removeChannel(chan); chan = null; } draw(); }
      if (e.target.closest('[data-chat-end]')) end();
    });
  }
  draw(); setTimeout(() => $('[data-chat-in]')?.focus(), 50);
}

function draw() {
  const p = $('.ch1'); if (!p) return;
  const st = chat?.status || 'compass';
  $('[data-chat-title]', p).textContent = st === 'compass' ? 'Compass' : 'Queen from Encirco';
  $('[data-chat-sub]', p).textContent = st === 'compass' ? 'Answers in seconds. A person is one tap away.' : st === 'waiting' ? 'Waiting for Queen, usually about 10 minutes' : st === 'open' ? 'Queen is here' : 'Chat ended';
  const q = st !== 'compass' || toQueen, av = $('.who .av', p);
  if (av && av.dataset.q !== String(q)) { av.dataset.q = String(q); av.innerHTML = q ? '<img src="/assets/img/queen.png" alt="" width="32" height="32">' : C.ic('Sparkle', 16); }
  const first = C.first(C.D.profile?.full_name) || 'there';
  const hello = `<div class="m in"><span class="n">Compass</span><div class="t">Hi ${C.esc(first)}, I’m Compass. Ask me anything about your business, a filing or a price. If I can’t help, I’ll get you to Queen on the Encirco team.</div></div>`;
  const helloQ = `<div class="m sys">Your message goes straight to Queen on the Encirco team. She replies here, usually within 10 minutes between 8am and 8pm.</div>`;
  const row = (m) => m.sender === 'system' ? `<div class="m sys">${C.esc(m.body)}</div>`
    : `<div class="m ${m.sender === 'customer' ? 'out' : 'in'}">${m.sender === 'customer' ? '' : `<span class="n">${C.esc(m.sender === 'agent' ? 'Queen' : 'Compass')}</span>`}<div class="t">${m.sender === 'compass' ? C.aiHtml(m.body) : C.esc(m.body).replace(/\n/g, '<br>')}</div></div>`;
  const lastCompass = st === 'compass' && msgs.length && msgs[msgs.length - 1].sender === 'compass';
  const human = st === 'compass' && msgs.some((m) => m.sender === 'customer')
    ? `<div class="ch1-h">${lastCompass ? '<span>Not what you needed?</span>' : ''}<button class="k-btn secondary sm" type="button" data-chat-human>${C.ic('User', 16)}Talk to a person</button></div>` : '';
  const tail = st === 'closed' ? `<div class="ch1-h"><button class="k-btn secondary sm" type="button" data-chat-new>Start a new chat</button></div>`
    : st !== 'compass' ? `<div class="ch1-h"><button class="k-btn ghost sm" type="button" data-chat-end>End chat</button></div>` : '';
  const typing = busy ? `<div class="m in"><span class="n">Compass</span><div class="t dots"><i></i><i></i><i></i></div></div>` : '';
  const list = $('[data-chat-list]', p);
  list.innerHTML = (toQueen && st === 'compass' && !msgs.length ? helloQ : hello) + msgs.map(row).join('') + typing + human + tail;
  list.scrollTop = list.scrollHeight;
  const f = $('[data-chat-form]', p); f.hidden = st === 'closed';
  $('[data-chat-in]', p).placeholder = st === 'compass' && !toQueen ? 'Ask anything about your business' : 'Message Queen';
  if (st === 'compass' && toQueen) { $('[data-chat-title]', p).textContent = 'Queen from Encirco'; $('[data-chat-sub]', p).textContent = 'Write your message. Queen replies here, usually in about 10 minutes.'; }
}

async function ensure() {
  if (chat) return chat;
  const { data, error } = await C.sb.from('enc_chats').insert({ owner_id: C.D.user.id, business_id: C.curBiz()?.id || null }).select('*').single();
  if (error) throw error; chat = data; listen(); return chat;
}
async function post(sender, body) {
  const { data, error } = await C.sb.from('enc_chat_messages').insert({ chat_id: chat.id, sender, body }).select('*').single();
  if (error) throw error;
  if (!msgs.some((m) => m.id === data.id)) msgs.push(data);
  return data;
}

async function send(text) {
  const q = String(text || '').trim(); if (!q || busy) return;
  const ta = $('[data-chat-in]'); if (ta) { ta.value = ''; ta.style.height = 'auto'; }
  try {
    await ensure(); await post('customer', q); draw();
    if (chat.status === 'compass' && toQueen) { toQueen = false; return handoff(); }
    if (chat.status !== 'compass') return;
    busy = true; draw();
    let a;
    try { a = await C.compass({ q, history: hist, business_id: C.curBiz()?.id }); }
    catch (e) { busy = false; msgs.push({ id: 'e' + Date.now(), sender: 'system', body: `${e.message || 'Compass couldn’t answer that.'} Tap “Talk to a person” and Queen will reply here.` }); draw(); return; }
    hist.push({ role: 'user', content: q }, { role: 'assistant', content: a }); hist = hist.slice(-8);
    busy = false;
    // They asked for a person while Compass was still thinking: Queen has it now, so Compass stays quiet.
    if (chat.status !== 'compass') { draw(); return; }
    await post('compass', a); draw();
  } catch (e) { busy = false; draw(); C.toast(C.friendly(e)); }
}
async function handoff() {
  try { await ensure(); const { error } = await C.sb.rpc('enc_chat_handoff', { p_chat: chat.id }); if (error) throw error; chat.status = 'waiting'; await load(); draw(); }
  catch (e) { C.toast(C.friendly(e)); }
}
async function end() {
  try { const { error } = await C.sb.rpc('enc_chat_close', { p_chat: chat.id }); if (error) throw error; chat.status = 'closed'; draw(); }
  catch (e) { C.toast(C.friendly(e)); }
}
