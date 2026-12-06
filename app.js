'use strict';
var API_URL = 'https://script.google.com/macros/s/AKfycbyljAvV6nTx_LmjAnAZVbZKZaBOm4zoloj3KChGrFuM-JtIBZ_WgfFb7WRf6dzPzkD-Yw/exec';
var SLUG = (function(){ var s = new URLSearchParams(location.search).get('obj') || ''; s = s.trim().toLowerCase(); return /^[a-z0-9][a-z0-9-]{0,39}$/.test(s) ? s : ''; })();
var state = { info: { ok: false, loading: true }, sel: '', sending: false, done: null, error: false };

function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function withTimeout(ms){ var c = new AbortController(); var t = setTimeout(function(){ c.abort(); }, ms); return { signal: c.signal, done: function(){ clearTimeout(t); } }; }
function parseJson(r){ return r.text().then(function(t){ try { return JSON.parse(t); } catch (e) { throw new Error('bad json'); } }); }
// GET: laisvi laikai. Jokių antraščių → CORS „simple request“. Apps Script nukreipia į script.googleusercontent.com (ten ACAO: *).
function apiSlots(){
  var to = withTimeout(25000);
  var url = API_URL + '?api=slots&obj=' + encodeURIComponent(SLUG) + '&origin=' + encodeURIComponent(location.origin);
  return fetch(url, { method: 'GET', redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: to.signal }).then(parseJson).then(function(j){ to.done(); return j; }, function(e){ to.done(); throw e; });
}
// POST: text/plain (be preflight). Serveris pats tikrina viską iš naujo.
function apiBook(form){
  var to = withTimeout(30000);
  var body = JSON.stringify({ action: 'book', obj: SLUG, start: form.start, name: form.name, phone: form.phone, consent: form.consent === true, website: form.website, origin: location.origin });
  return fetch(API_URL, { method: 'POST', redirect: 'follow', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body, signal: to.signal }).then(parseJson).then(function(j){ to.done(); return j; }, function(e){ to.done(); throw e; });
}
function toast(msg, err){ var t=document.getElementById('toast'); t.textContent=msg; t.className='toast'+(err?' err':''); t.style.display='block'; clearTimeout(toast._t); toast._t=setTimeout(function(){t.style.display='none';}, 4500); }

function render(){
  var info = state.info, app = document.getElementById('app');
  if (info.loading) { app.innerHTML = '<div class="spinner">Kraunama…</div>'; return; }
  if (state.error) { document.getElementById('title').textContent = 'Nepavyko užkrauti'; app.innerHTML = '<div class="card"><p>Nepavyko gauti laisvų laikų. Patikrinkite ryšį ir bandykite dar kartą.</p><button class="btn gold block" id="retry" type="button">Bandyti dar kartą</button></div>'; document.getElementById('retry').onclick = load; return; }
  if (!info.ok) { document.getElementById('title').textContent='Registracija neaktyvi'; app.innerHTML='<div class="card">Šio objekto apžiūrų registracija šiuo metu neaktyvi. Susisiekite su brokeriu.</div>'; return; }
  document.getElementById('title').textContent = info.title; document.title = info.title + ' — apžiūros registracija';
  if (state.done) {
    var brokerHref = (typeof brokerUrl === 'function') ? brokerUrl(new URLSearchParams(location.search).get('return')) : 'https://nt.bures.lt/';
    app.innerHTML = '<div class="card done"><h3>✓ Rezervacija užregistruota</h3><p>'+esc(state.done)+'</p><p class="muted">Brokeris susisieks ir patvirtins laiką. Kainos ir kitos informacijos klauskite brokerio.</p></div>'+
      '<a class="btn gold block" id="broker" href="'+esc(brokerHref)+'" rel="noopener">Susipažinkite su savo NT brokeriu</a>'+
      '<button class="btn ghost block" id="back" type="button">Grįžti</button>';
    document.getElementById('back').onclick = function(){ state.done = null; state.sel = ''; load(); };
    return;
  }
  var html = '';
  if (!info.slots.length) {
    html += '<div class="card"><h3>Laisvų laikų šiuo metu nėra</h3><p class="muted">Visi atvirų durų laikai užimti arba dar nepaskelbti. Susisiekite su brokeriu dėl kito laiko.</p></div>';
    app.innerHTML = html; return;
  }
  html += '<div class="card"><h3>1. Pasirinkite laiką</h3><div class="muted">Apžiūros trukmė ~'+esc(info.duration)+' min. Rodomi tik laisvi laikai.</div>';
  var lastDay = '';
  info.slots.forEach(function(s){
    if (s.day !== lastDay) { if (lastDay) html += '</div>'; html += '<div class="day">'+esc(s.dayLabel)+'</div><div class="slots">'; lastDay = s.day; }
    html += '<button type="button" class="slot'+(state.sel===s.start?' sel':'')+'" data-start="'+esc(s.start)+'">'+esc(s.time)+'</button>';
  });
  html += '</div></div>';
  html += '<form class="card" id="f" autocomplete="on"><h3>2. Jūsų kontaktai</h3>'+
    '<label for="name">Vardas</label><input type="text" id="name" name="name" autocomplete="given-name" maxlength="80" required>'+
    '<label for="phone">Telefonas</label><input type="tel" id="phone" name="phone" autocomplete="tel" inputmode="tel" placeholder="+370 6xx xxxxx arba 06xx xxxxx" required>'+
    '<div class="hp" aria-hidden="true"><input type="text" id="website" name="website" tabindex="-1" autocomplete="off"></div>'+
    '<label class="consent"><input type="checkbox" id="consent" required><span>Sutinku, kad CAPITAL brokeris naudotų mano vardą ir telefono numerį tik šios apžiūros organizavimui ir susisiekimui dėl jos.</span></label>'+
    '<button class="btn gold block" id="send" type="submit">'+(state.sel ? 'Registruotis '+esc(labelOf(state.sel)) : 'Pirmiausia pasirinkite laiką')+'</button>'+
    '<p class="muted center">Registracija bus NEPATVIRTINTA, kol brokeris jos nepatvirtins.</p></form>';
  app.innerHTML = html;
  [].forEach.call(document.querySelectorAll('.slot'), function(b){ b.onclick=function(){ keepForm(); state.sel=b.getAttribute('data-start'); render(); restoreForm(); }; });
  document.getElementById('f').onsubmit = submit;
  document.getElementById('send').disabled = !state.sel;
}
var formCache = {};
function keepForm(){ ['name','phone'].forEach(function(id){ var e=document.getElementById(id); if(e) formCache[id]=e.value; }); var c=document.getElementById('consent'); if(c) formCache.consent=c.checked; }
function restoreForm(){ ['name','phone'].forEach(function(id){ var e=document.getElementById(id); if(e && formCache[id]) e.value=formCache[id]; }); var c=document.getElementById('consent'); if(c) c.checked=!!formCache.consent; }
function labelOf(start){ var s=null; state.info.slots.forEach(function(x){ if(x.start===start) s=x; }); return s ? s.dayLabel.replace(/^[^,]+, /,'')+' '+s.time : start; }

function submit(ev){
  ev.preventDefault();
  if (state.sending || !state.sel) return;
  var form = { start: state.sel, name: document.getElementById('name').value, phone: document.getElementById('phone').value, consent: document.getElementById('consent').checked, website: document.getElementById('website').value };
  if (!form.consent) { toast('Pažymėkite sutikimą.', true); return; }
  state.sending = true; document.getElementById('send').disabled = true; document.getElementById('send').textContent = 'Siunčiama…';
  apiBook(form).then(function(r){
    state.sending = false;
    if (r && Array.isArray(r.slots)) state.info.slots = r.slots;
    if (r && r.ok === true) { state.done = r.message; formCache = {}; render(); window.scrollTo(0,0); }
    else { toast((r && r.message) || 'Nepavyko', true); keepForm(); if (r && r.status==='SLOT_FULL') state.sel=''; render(); restoreForm(); }
  }).catch(function(e){ state.sending=false; toast('Ryšio klaida, bandykite dar kartą.', true); keepForm(); render(); restoreForm(); });
}
function load(){
  state.info = { ok: false, loading: true }; state.error = false; render();
  if (!SLUG) { state.info = { ok: false }; render(); return; }
  apiSlots().then(function(j){
    state.info = (j && j.ok === true && Array.isArray(j.slots)) ? j : { ok: false };
    render();
  }).catch(function(){ state.error = true; state.info = { ok: false }; render(); });
}
load();
