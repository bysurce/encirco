// Live chat. Compass answers first; "Talk to a person" hands the chat to Queen (the Encirco team),
// who replies from the admin Inbox. Messages arrive in real time. Everything is stored in enc_chats / enc_chat_messages.
let C, chat = null, msgs = [], chan = null, open = false, busy = false, hist = [];
const $ = (s, r = document) => r.querySelector(s);

export function install(ctx) {
  C = ctx;
  C.openChat = (text) => { show(true); if (text) { const t = $('[data-chat-in]'); if (t) { t.value = text; t.focus(); } } };
  const b = document.createElement('button');
  b.className = 'ch1-fab'; b.type = 'button'; b.setAttribute('aria-label', 'Chat with Encirco'); b.dataset.chatFab = '';
  b.innerHTML = `${C.ic('Chat', 22)}<span>Chat</span><i hidden data-chat-dot></i>`;
  document.body.appendChild(b);
  b.addEventListener('click', () => show(!open));
  document.addEventListener('click', (e) => { if (e.target.closest('[data-open-chat]')) { e.preventDefault(); show(true); } });
  resume();
}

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
  const first = C.first(C.D.profile?.full_name) || 'there';
  const hello = `<div class="m in"><span class="n">Compass</span><div class="t">Hi ${C.esc(first)}, I’m Compass. Ask me anything about your business, a filing or a price. If I can’t help, I’ll get you to Queen on the Encirco team.</div></div>`;
  const row = (m) => m.sender === 'system' ? `<div class="m sys">${C.esc(m.body)}</div>`
    : `<div class="m ${m.sender === 'customer' ? 'out' : 'in'}">${m.sender === 'customer' ? '' : `<span class="n">${C.esc(m.sender === 'agent' ? 'Queen' : 'Compass')}</span>`}<div class="t">${m.sender === 'compass' ? C.aiHtml(m.body) : C.esc(m.body).replace(/\n/g, '<br>')}</div></div>`;
  const lastCompass = st === 'compass' && msgs.length && msgs[msgs.length - 1].sender === 'compass';
  const human = st === 'compass' && msgs.some((m) => m.sender === 'customer')
    ? `<div class="ch1-h">${lastCompass ? '<span>Not what you needed?</span>' : ''}<button class="k-btn secondary sm" type="button" data-chat-human>${C.ic('User', 16)}Talk to a person</button></div>` : '';
  const tail = st === 'closed' ? `<div class="ch1-h"><button class="k-btn secondary sm" type="button" data-chat-new>Start a new chat</button></div>`
    : st !== 'compass' ? `<div class="ch1-h"><button class="k-btn ghost sm" type="button" data-chat-end>End chat</button></div>` : '';
  const typing = busy ? `<div class="m in"><span class="n">Compass</span><div class="t dots"><i></i><i></i><i></i></div></div>` : '';
  const list = $('[data-chat-list]', p);
  list.innerHTML = hello + msgs.map(row).join('') + typing + human + tail;
  list.scrollTop = list.scrollHeight;
  const f = $('[data-chat-form]', p); f.hidden = st === 'closed';
  $('[data-chat-in]', p).placeholder = st === 'compass' ? 'Ask anything about your business' : 'Message Queen';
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
    if (chat.status !== 'compass') return;
    busy = true; draw();
    let a;
    try { a = await C.compass({ q, history: hist, business_id: C.curBiz()?.id }); }
    catch (e) { busy = false; msgs.push({ id: 'e' + Date.now(), sender: 'system', body: `${e.message || 'Compass couldn’t answer that.'} Tap “Talk to a person” and Queen will reply here.` }); draw(); return; }
    hist.push({ role: 'user', content: q }, { role: 'assistant', content: a }); hist = hist.slice(-8);
    busy = false; await post('compass', a); draw();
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
