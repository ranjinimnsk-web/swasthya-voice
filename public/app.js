'use strict';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const TIMES = ['08:00','13:00','18:00','21:00'], EN = ['Morning','Afternoon','Evening','Night'];
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fresh = () => ({ user: { name:'', age:'', emergency:'', caregiver:'', caregiverPhone:'', lang:'ta-IN', dialect:'Standard' },
  voice: { rate: 0.9, volume: 1 }, settings: { missedMin: 30, alertMissed: true },
  meds: [], doses: {}, log: [], alerts: [], appts: [] });
let S;
try { S = { ...fresh(), ...JSON.parse(localStorage.getItem('sv') || '{}') }; } catch { S = fresh(); }
const save = () => { try { localStorage.setItem('sv', JSON.stringify(S)); } catch { warn('Could not save data in this browser.'); } };
const L = () => LANG[S.user.lang];
function say(key, v = {}) {
  let t = L()[key].replace(/\{(\w)\}/g, (_, k) => v[k] ?? (k === 'n' ? S.user.name : ''));
  for (const [a, b] of DIALECT_WORDS[S.user.dialect] || []) t = t.replaceAll(a, b);
  return t.replace(/,\s*([.।])/g, '$1').replace(/^[,\s]+/, '').replace(/,\s*,/g, ',').replace(/,\s+(?=(சாப்|వేసు|ఏసు|കഴി|लीजिए|ନିଅ))/, ' ');
}
let cloud = false, view = 'home', caregiverOpen = false, chat = [], lastSpoken = '';
const warn = m => { const a = $('#alert'); a.textContent = m ? '⚠️ ' + m : ''; a.hidden = !m; };
const log = text => { S.log.unshift({ at: new Date().toLocaleString(), text }); S.log.length = Math.min(S.log.length, 200); save(); };
const alertCare = text => { S.alerts.unshift({ at: new Date().toLocaleString(), text }); save(); };

/* ---------- Text to speech: recording -> cached/cloud audio -> device voice ---------- */
let audio = null, speakId = 0, release = null;
function stopSpeaking() { speakId++; audio?.pause(); window.speechSynthesis?.cancel(); release?.(); }
const idb = new Promise(ok => {
  const r = indexedDB.open('sv-audio', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null);
});
async function store(key, val) {
  const db = await idb; if (!db) return null;
  return new Promise(ok => {
    const s = db.transaction('a', val === undefined ? 'readonly' : 'readwrite').objectStore('a');
    const r = val === undefined ? s.get(key) : s.put(val, key); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null);
  });
}
const cacheKey = (text, lang) => `${lang}|${S.voice.rate}|${text}`;
async function cloudAudio(text, lang) {
  const key = cacheKey(text, lang), hit = await store(key); if (hit) return hit;
  if (!cloud) throw new Error('cloud voice is not set up');
  let err;
  for (let i = 0; i < 2; i++) {          // one retry
    try {
      const r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang, pace: S.voice.rate }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      const url = 'data:audio/wav;base64,' + j.audio; await store(key, url); return url;
    } catch (e) { err = e; }
  }
  throw err;
}
function playUrl(url) {
  return new Promise((ok, no) => {
    audio = new Audio(url); audio.volume = S.voice.volume;
    release = ok; audio.onended = ok; audio.onerror = () => no(new Error('audio could not play')); audio.play().catch(no);
  });
}
const voices = () => new Promise(ok => {
  if (!window.speechSynthesis) return ok([]);
  const v = speechSynthesis.getVoices(); if (v.length) return ok(v);
  speechSynthesis.onvoiceschanged = () => ok(speechSynthesis.getVoices());
  setTimeout(() => ok(speechSynthesis.getVoices()), 2000);
});
async function deviceSpeak(text, lang, id) {
  // Odia is "od-IN" for Sarvam but "or-IN" on most devices. Never use another language's voice.
  const codes = lang === 'od-IN' ? ['or', 'od'] : [lang.slice(0, 2)];
  const voice = (await voices()).find(v => codes.includes(v.lang.slice(0, 2).toLowerCase()));
  if (!voice) throw new Error(`this device has no ${lang} voice`);
  if (id !== speakId) return;
  await new Promise((ok, no) => {
    const u = new SpeechSynthesisUtterance(text);
    Object.assign(u, { voice, lang: voice.lang, rate: S.voice.rate, volume: S.voice.volume });
    const t = setTimeout(() => no(new Error('device voice did not start')), 6000);
    release = ok; u.onstart = () => clearTimeout(t); u.onend = () => { clearTimeout(t); ok(); };
    u.onerror = e => { clearTimeout(t); ['interrupted','canceled'].includes(e.error) ? ok() : no(new Error(e.error)); };
    speechSynthesis.speak(u);
  });
}
async function speak(text, recordingKey) {
  stopSpeaking(); const id = speakId, lang = S.user.lang, errors = []; lastSpoken = text; warn('');
  chat.push({ who: 'bot', text }); drawChat();
  const stopped = () => id !== speakId;
  const rec = recordingKey && await store(`rec|${lang}|${recordingKey}`);
  if (rec && !stopped()) { try { await playUrl(rec); } catch (e) { warn('Saved recording failed: ' + e.message); } }
  if (stopped()) return 'stopped';
  try { const url = await cloudAudio(text, lang); if (stopped()) return 'stopped'; await playUrl(url); return stopped() ? 'stopped' : 'cloud'; }
  catch (e) { errors.push('Cloud: ' + e.message); }
  if (stopped()) return 'stopped';
  try { await deviceSpeak(text, lang, id); return stopped() ? 'stopped' : 'device'; }
  catch (e) { errors.push('Device: ' + e.message); }
  if (stopped()) return 'stopped';
  warn('Voice failed. ' + errors.join(' | ') + '. Press Repeat to try again.');
  return 'failed';
}
// Save reminder audio ahead of time so it can play offline (needs cloud voice).
async function prefetch() {
  if (!cloud || !navigator.onLine) return;
  for (const d of todaysDoses()) try { await cloudAudio(say('remind', vars(d)), S.user.lang); } catch { return; }
}

/* ---------- Schedule (verified medicines only) ---------- */
function todaysDoses() {
  const today = day();
  return S.meds.filter(m => m.verified && m.start <= today && today <= m.end)
    .flatMap(m => m.slots.map(i => ({ m, i, key: `${today}|${m.id}|${i}`, time: TIMES[i] })))
    .sort((a, b) => a.i - b.i);
}
const status = d => S.doses[d.key]?.status;
const vars = d => ({ s: L().slots[d.i], m: d.m.name, d: d.m.dose, f: L().food[d.m.food] });
const open = d => !['taken'].includes(status(d));
const dueNow = () => { const now = new Date().toTimeString().slice(0, 5); return todaysDoses().filter(d => d.time <= now && open(d)); };
function record(d, st) {
  S.doses[d.key] = { ...S.doses[d.key], status: st, at: Date.now() }; log(`${d.m.name} (${EN[d.i]}): ${st}`);
  if (st === 'forgot') alertCare(`${S.user.name || 'Patient'} forgot ${d.m.name} (${EN[d.i]}).`);
  save(); if (['home','table'].includes(view)) render();
}
let activeDose = null;
async function remind(d) { activeDose = d; await speak(say('remind', vars(d)), 'reminder'); }
let reminding = false;
async function tick() {
  if (reminding || listening || pending) return;
  const now = Date.now();
  for (const d of dueNow()) {
    const r = S.doses[d.key] || {}, due = new Date(`${day()}T${d.time}`).getTime();
    if (S.settings.alertMissed && !r.alerted && !['forgot'].includes(r.status) && now - due > S.settings.missedMin * 60000) {
      S.doses[d.key] = { ...r, alerted: true }; alertCare(`No "taken" reply for ${d.m.name} (${EN[d.i]}, due ${d.time}).`); if (view === 'home') render();
    }
    const cur = S.doses[d.key] || {};
    const first = !cur.reminded && now - due < 60 * 60000;
    const snoozed = cur.status === 'later' && now >= cur.snooze;
    if (first || snoozed) {
      S.doses[d.key] = { ...cur, reminded: true, snooze: undefined, status: snoozed ? 'reminded' : cur.status }; save();
      reminding = true; await remind(d); reminding = false; return;
    }
  }
  for (const a of S.appts) {
    if (!a.reminded && a.when.slice(0, 10) === day() && new Date(a.when) > new Date()) {
      a.reminded = true; save(); await speak(say('appt', { x: apptText(a) })); return;
    }
  }
}
const nextAppt = () => S.appts.filter(a => new Date(a.when) > new Date()).sort((a, b) => a.when.localeCompare(b.when))[0];
const apptText = a => `${a.doctor}, ${new Date(a.when).toLocaleString(S.user.lang, { dateStyle: 'long', timeStyle: 'short' })}`;

/* ---------- Understanding (keyword rules, not a general AI) ---------- */
let pending = null;   // question waiting for an answer
const has = (t, k) => L().k[k].some(w => {
  w = w.toLowerCase();
  // Short yes/no words must match a whole word.
  return (k === 'yes' || k === 'no') ? t.split(/[\s.,!?।]+/).includes(w) : t.includes(w);
});
async function handle(raw) {
  const t = raw.normalize('NFC').toLowerCase().trim();
  chat.push({ who: 'me', text: raw }); drawChat();
  if (!t) return speak(say('unclear'));
  if (has(t, 'danger')) {
    pending = null; log('Serious symptom reported: ' + raw); alertCare('URGENT symptom: ' + raw);
    go('emergency'); return speak(say('danger'));
  }
  if (pending) { const p = pending; pending = null; return p(t, raw); }
  if (has(t, 'forgot') || has(t, 'later') || has(t, 'taken')) {
    const intent = has(t, 'forgot') ? 'forgot' : has(t, 'later') ? 'later' : 'taken';
    const due = dueNow();
    const d = (activeDose && open(activeDose) && due.find(x => x.key === activeDose.key)) || due.find(x => t.includes(x.m.name.toLowerCase())) || (due.length === 1 ? due[0] : null);
    if (!d) {
      if (!due.length) return speak(say('none'));
      return askDose(due, 0, intent);
    }
    return act(d, intent);
  }
  if (has(t, 'change')) return speak(say('nochange'));
  const named = S.meds.find(m => m.verified && t.includes(m.name.toLowerCase()));
  if (has(t, 'why')) {
    const only = S.meds.filter(m => m.verified);
    const m = named || (only.length === 1 ? only[0] : null);
    return speak(m?.purpose ? say('purpose', { m: m.name, p: m.purpose }) : say('unknown'));
  }
  if (has(t, 'symptom')) {
    log('Symptom: ' + raw);
    pending = async (_, since) => {
      log('Symptom since: ' + since);
      pending = yesNo(() => { alertCare(`Symptom: "${raw}". Since: "${since}"`); return speak(say('queued')); });
      return ask(say('notify'));
    };
    return ask(say('since'));
  }
  if (has(t, 'message') && !has(t, 'med')) {
    pending = yesNo(() => { alertCare('Message from patient: ' + raw); return speak(say('queued')); });
    return ask(say('notify'));
  }
  if (has(t, 'appt')) { const a = nextAppt(); return speak(a ? say('appt', { x: apptText(a) }) : say('noappt')); }
  if (has(t, 'med') || named) {
    const list = todaysDoses().filter(open).filter(d => !named || d.m.id === named.id);
    return speak(list.length ? [say('today'), ...list.map(d => say('item', vars(d)))].join(' ') : say('none'));
  }
  return speak(say('unclear'));
}
function yesNo(onYes, onNo) {
  const f = async t => {
    if (has(t, 'no')) return onNo ? onNo() : speak(say('ok'));
    if (has(t, 'yes')) return onYes();
    pending = f; return ask(say('unclear'));
  };
  return f;
}
async function ask(text) { const r = await speak(text); if (r !== 'stopped' && r !== 'failed' && pending) listen(); }
function askDose(list, i, intent) {
  if (i >= list.length) return speak(say('ok'));
  pending = yesNo(() => { return act(list[i], intent); }, () => askDose(list, i + 1, intent));
  return ask(`${say('item', vars(list[i]))} ${say('which', vars(list[i]))}`);
}
const snooze = d => { S.doses[d.key].snooze = Date.now() + 600000; save(); };
function act(d, intent) {
  if (intent === 'taken') {       // always confirm before recording a dose as taken
    pending = yesNo(() => { record(d, 'taken'); activeDose = null; return speak(say('taken')); });
    return ask(say('confirm', vars(d)));
  }
  record(d, intent); if (intent === 'later') snooze(d);
  return speak(say(intent));
}

/* ---------- Speech to text ---------- */
let listening = false, stopListen = null;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function setMic(on) { listening = on; $('#mic')?.classList.toggle('on', on); const s = $('#state'); if (s) s.textContent = on ? 'Listening… tap to finish' : 'Tap and speak'; }
async function listen(onText = handle) {
  if (listening) return stopListen?.();
  stopSpeaking(); warn('');
  if (cloud && navigator.onLine && window.MediaRecorder) return cloudListen(onText);
  if (!SR) return warn('Speech recognition is not available. Use Chrome, add an API key, or type below.');
  const r = new SR(); r.lang = S.user.lang === 'od-IN' ? 'or-IN' : S.user.lang;
  let got = false, failed = false;
  r.onresult = e => { got = true; onText(e.results[0][0].transcript); };
  r.onerror = e => { failed = true; warn('Microphone/recognition error: ' + e.error); };
  r.onend = () => { setMic(false); if (!got && !failed) speak(say('unclear')); };
  stopListen = () => r.stop(); setMic(true); r.start();
}
async function cloudListen(onText) {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true } }); }
  catch (e) { return warn('Microphone blocked: ' + e.message); }
  const rec = new MediaRecorder(stream), chunks = [];
  const ctx = new AudioContext(), an = ctx.createAnalyser(); ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize); let spoke = false, quiet = 0; const began = Date.now();
  const timer = setInterval(() => {   // stop after 2.5 s of silence, allowing for slow speech
    an.getByteTimeDomainData(buf);
    const level = Math.sqrt(buf.reduce((s, v) => s + (v - 128) ** 2, 0) / buf.length);
    if (level > 4) { spoke = true; quiet = 0; } else quiet += 200;
    if ((spoke && quiet >= 2500) || (!spoke && Date.now() - began > 9000) || Date.now() - began > 25000) stopListen();
  }, 200);
  stopListen = () => { if (rec.state !== 'inactive') rec.stop(); };
  rec.ondataavailable = e => chunks.push(e.data);
  rec.onstop = async () => {
    clearInterval(timer); stream.getTracks().forEach(t => t.stop()); ctx.close(); setMic(false);
    try {
      const blob = new Blob(chunks, { type: rec.mimeType });
      const r = await fetch('/api/stt?lang=' + S.user.lang, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      onText(j.text);
    } catch (e) { warn('Speech recognition failed: ' + e.message + '. Please try again.'); }
  };
  rec.start(); setMic(true);
}

/* ---------- Screens ---------- */
const NAV = [['home','🏠','Home'],['table','🗓️','Timetable'],['care','👪','Caregiver'],['history','📋','History'],['voice','🔊','Voice'],['emergency','🚨','Emergency']];
const go = v => { view = v; if (v !== 'care') caregiverOpen = false; render(); scrollTo(0, 0); };
const opts = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
const field = (id, label, value = '', type = 'text') => `<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}">`;
const tel = n => String(n).replace(/[^\d+]/g, '');
function drawChat() { const c = $('#chat'); if (c) c.innerHTML = chat.slice(-8).map(m => `<div class="${m.who}">${m.who === 'me' ? '🗣️' : '🩺'} ${esc(m.text)}</div>`).join(''); }
const langPicker = () => `<label for="lang">Language</label><select id="lang">${opts(Object.entries(LANG).map(([k, v]) => [k, v.label]), S.user.lang)}</select>
<label for="dialect">Dialect</label><select id="dialect">${opts(L().dialects.map(d => [d, d]), S.user.dialect)}</select>
${S.user.dialect !== 'Standard' ? '<p class="muted">⚠️ No true dialect voice. The standard voice is used; only a few words may differ (not verified by native speakers).</p>' : ''}
<button data-a="test">🔊 Test Voice</button>`;

const SCREENS = {
  welcome: () => `<div class="card"><h2>Welcome · வணக்கம் · నమస్కారం · നമസ്കാരം · नमस्ते · ନମସ୍କାର</h2>${langPicker()}</div>
    <div class="card"><h2>Register</h2><button data-a="voicereg">🎤 Register by voice</button>
    ${field('name','Name',S.user.name)}${field('age','Age',S.user.age,'number')}${field('emergency','Emergency phone',S.user.emergency,'tel')}
    ${field('caregiver','Caregiver name',S.user.caregiver)}${field('caregiverPhone','Caregiver phone',S.user.caregiverPhone,'tel')}
    <button data-a="register">✅ Save and start</button><button class="alt" data-a="demo">Load fictional demo data</button></div>`,
  home: () => { const doses = todaysDoses(), next = dueNow()[0] || doses.find(d => open(d) && d.time > new Date().toTimeString().slice(0, 5));
    return `<div class="card center"><h2>${esc(say('hello'))}</h2><button id="mic" data-a="mic" aria-label="Speak">🎤</button><div id="state">Tap and speak</div>
    <button class="alt" data-a="repeat">🔁 Repeat</button><button class="alt" data-a="stop">⏹ Stop</button></div>
    <div class="card"><h2>⏰ Next medicine</h2>${next ? `<p><b>${esc(next.m.name)}</b> · ${esc(next.m.dose)} · ${next.time}</p>
      <button data-a="taken" data-k="${esc(next.key)}">✅ I took it</button><button class="alt" data-a="later" data-k="${esc(next.key)}">⏳ Later</button><button class="alt" data-a="forgot" data-k="${esc(next.key)}">❓ I forgot</button>
      <button class="alt" data-a="hear" data-k="${esc(next.key)}">🔊 Hear</button>` : '<p>No verified medicine pending.</p>'}
      <p>Today: ${doses.filter(d => status(d) === 'taken').length} of ${doses.length} taken</p></div>
    <div class="card" id="chat"></div>
    <div class="card"><label for="typed">Type (backup only)</label><input id="typed" placeholder="Innaiku enna marundhu saapdanum?"><button data-a="typed">Send</button></div>
    ${S.user.emergency ? `<a class="btn red" href="tel:${tel(S.user.emergency)}">📞 Emergency contact</a>` : ''}`; },
  table: () => `<h2>Today's timetable (verified only)</h2>` + EN.map((n, i) => `<div class="card"><h2>${n} · ${L().slots[i]} · ${TIMES[i]}</h2>${
    todaysDoses().filter(d => d.i === i).map(d => `<p>💊 <b>${esc(d.m.name)}</b> ${esc(d.m.dose)} ${esc(L().food[d.m.food])} — ${esc(status(d) || 'pending')}
    <button class="alt" data-a="hear" data-k="${esc(d.key)}">🔊</button></p>`).join('') || '<p class="muted">Nothing</p>'}</div>`).join(''),
  care: () => !caregiverOpen ? `<div class="card"><h2>Caregiver / professional</h2><p class="muted">Demo PIN: 1234. This is not real security.</p>${field('pin','PIN','','password')}<button data-a="unlock">Open</button></div>` :
    `<div class="card"><h2>🔔 Alerts</h2><p class="muted">Stored on this device only. Nothing is sent automatically.</p>${S.alerts.map(a => `<p>${esc(a.at)}: ${esc(a.text)}
      ${S.user.caregiverPhone ? `<a href="sms:${tel(S.user.caregiverPhone)}?body=${encodeURIComponent(a.text)}">Send SMS</a>` : ''}</p>`).join('') || '<p>None</p>'}</div>
    <div class="card"><h2>📷 Read a prescription</h2><p class="muted">OCR works for clear printed English only, needs internet, and often makes mistakes. Check every field against the paper.</p>
      <input type="file" id="rxfile" accept="image/*"><div id="rx"></div></div>
    <div class="card"><h2>➕ Add medicine draft</h2>${field('mname','Medicine name')}${field('mdose','Dose (e.g. 1 tablet)')}${field('mpurpose','Purpose, in the patient\'s language (optional)')}
      ${EN.map((n, i) => `<label><input type="checkbox" class="slot" value="${i}"> ${n}</label> `).join('')}
      <label for="mfood">Food</label><select id="mfood">${opts([['','Not stated'],['before','Before food'],['after','After food']], '')}</select>
      ${field('mstart','Start date',day(),'date')}${field('mend','End date','','date')}<button data-a="addmed">Save as unverified draft</button></div>
    <div class="card"><h2>✔️ Verification</h2>${S.meds.map(m => `<p><b>${esc(m.name)}</b> · ${esc(m.dose)} · ${m.slots.map(i => EN[i]).join(', ')} · ${esc(m.food || 'food not stated')} · ${esc(m.start)} to ${esc(m.end)}<br>Purpose: ${esc(m.purpose || '—')}<br>
      ${m.verified ? `✅ Verified by ${esc(m.verifiedBy)}` : `<button data-a="approve" data-id="${m.id}">Approve</button><button class="alt" data-a="edit" data-id="${m.id}">Edit</button>`}
      <button class="red" data-a="delmed" data-id="${m.id}">Remove</button></p>`).join('') || '<p>No medicines</p>'}</div>
    <div class="card"><h2>🏥 Appointments</h2>${field('adoc','Doctor / clinic')}${field('awhen','Date and time','','datetime-local')}<button data-a="addappt">Add</button>
      ${S.appts.map((a, i) => `<p>${esc(a.doctor)} · ${esc(a.when.replace('T', ' '))} <button class="red" data-a="delappt" data-id="${i}">Remove</button></p>`).join('')}</div>
    <div class="card"><h2>⚙️ Missed dose alerts</h2><label><input type="checkbox" id="alertMissed" ${S.settings.alertMissed ? 'checked' : ''}> Alert caregiver</label>${field('missedMin','Minutes to wait',S.settings.missedMin,'number')}</div>`,
  history: () => `<div class="card"><h2>Health history</h2>${S.log.map(l => `<p><span class="muted">${esc(l.at)}</span><br>${esc(l.text)}</p>`).join('') || '<p>Nothing yet</p>'}</div>`,
  voice: () => `<div class="card"><h2>Voice settings</h2><p>Cloud voice: <b>${cloud ? 'configured' : 'key not set (using device voice)'}</b></p>${langPicker()}
    <label for="rate">Speed ${S.voice.rate}</label><input type="range" id="rate" min="0.5" max="1.5" step="0.1" value="${S.voice.rate}">
    <label for="volume">Volume</label><input type="range" id="volume" min="0.1" max="1" step="0.1" value="${S.voice.volume}">
    <button data-a="testall">Test all 5 languages</button><div id="report"></div></div>
    <div class="card"><h2>Native speaker recording</h2><p class="muted">Plays before reminders in this language. The medicine details are still spoken after it. Record only a general greeting such as "time for your medicine".</p><input type="file" id="recfile" accept="audio/*"></div>
    <div class="card"><button class="alt" data-a="register-page">Edit profile</button><button class="red" data-a="reset">Erase all data</button></div>`,
  emergency: () => `<div class="card center"><h2>🚨 Emergency</h2><p>${esc(say('danger'))}</p><a class="btn red" href="tel:108">📞 Ambulance 108</a><a class="btn red" href="tel:112">📞 Emergency 112</a>
    ${S.user.emergency ? `<a class="btn" href="tel:${tel(S.user.emergency)}">📞 Family</a>` : ''}<button class="alt" data-a="hearhelp">🔊 Hear again</button></div>`
};
function render() {
  if (view === 'care' && caregiverOpen && $('#mname')?.value) return;   // do not wipe a half-typed form
  $('#view').innerHTML = SCREENS[view]();
  $('#nav').innerHTML = view === 'welcome' ? '' : NAV.map(([v, i, n]) => `<button data-a="nav" data-v="${v}" class="${v === view ? 'sel' : ''}"><b>${i}</b>${n}</button>`).join('');
  drawChat(); if (listening) setMic(true);
}
const rerender = () => { const n = $('#mname'); if (n) n.value = ''; render(); };
const val = id => $('#' + id).value.trim();

async function voiceRegister() {
  const keys = ['name','age','emergency','caregiver'];
  const step = async i => {
    if (i >= keys.length) return speak(say('ok'));
    const k = keys[i];
    await speak(L().ask[k]);
    listen(async text => {
      let v = text.trim().replace(/[.।]$/, '');
      if (k === 'age' || k === 'emergency') v = v.replace(/\D/g, '');
      const input = $('#' + k); if (!v || !input) { await speak(say('unclear')); return step(i); }
      input.value = v; S.user[k] = v; save(); step(i + 1);
    });
  };
  step(0);
}
function loadDemo() {
  const start = day(), end = day(new Date(Date.now() + 30 * 864e5));
  Object.assign(S.user, { name: 'Lakshmi', age: '68', emergency: '0000000000', caregiver: 'Demo Caregiver', caregiverPhone: '0000000000' });
  S.meds = [
    { id: 'd1', name: 'Demo Tablet A', dose: '1', purpose: '', slots: [0, 3], food: 'after', start, end, verified: true, verifiedBy: 'Demo verifier (fictional)' },
    { id: 'd2', name: 'Demo Tablet B', dose: '1', purpose: '', slots: [1], food: 'before', start, end, verified: false }];
  S.appts = [{ doctor: 'Dr. Demo', when: day(new Date(Date.now() + 2 * 864e5)) + 'T10:30' }];
}
async function ocr(file) {
  const box = $('#rx'); box.innerHTML = `<img class="rx" alt="Prescription" src="${URL.createObjectURL(file)}"><p id="ocrmsg">Reading…</p>`;
  try {
    if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.onload = ok; s.onerror = () => no(new Error('could not load the OCR library')); document.head.append(s); });
    const { data } = await Tesseract.recognize(file, 'eng');
    $('#ocrmsg').innerHTML = `<b>Unverified OCR text:</b><br>${esc(data.text).replace(/\n/g, '<br>') || '(nothing read)'}<br>Type each medicine into the form below after checking the paper.`;
  } catch (e) { const m = $('#ocrmsg'); if (m) m.textContent = 'OCR failed: ' + e.message + '. Enter the details by hand.'; }
}

const A = {
  nav: b => go(b.dataset.v), mic: () => listen(), stop: () => { pending = null; stopSpeaking(); stopListen?.(); },
  repeat: () => lastSpoken && speak(lastSpoken), typed: () => { const v = val('typed'); if (v) { stopSpeaking(); $('#typed').value = ''; handle(v); } },
  test: () => speak(say('test') + (S.user.dialect !== 'Standard' ? ' ' + say('accent') : '')),
  hear: b => { const d = todaysDoses().find(x => x.key === b.dataset.k); if (d) remind(d); },
  taken: b => A.dose(b, 'taken'), later: b => A.dose(b, 'later'), forgot: b => A.dose(b, 'forgot'),
  dose: (b, i) => { const d = todaysDoses().find(x => x.key === b.dataset.k); if (!d) return;
    // A button press is already a deliberate confirmation.
    record(d, i); if (i === 'later') snooze(d); speak(say(i)); },
  hearhelp: () => speak(say('danger')),
  voicereg: voiceRegister,
  register: () => { for (const k of ['name','age','emergency','caregiver','caregiverPhone']) S.user[k] = val(k);
    if (!S.user.name) return warn('Please enter or say your name.'); save(); go('home'); speak(say('hello')); },
  'register-page': () => go('welcome'),
  demo: () => { loadDemo(); save(); go('home'); speak(say('hello')); },
  unlock: () => { if (val('pin') !== '1234') return warn('Wrong PIN'); warn(''); caregiverOpen = true; render(); },
  addmed: () => {
    const m = { id: 'm' + Date.now(), name: val('mname'), dose: val('mdose'), purpose: val('mpurpose'), food: val('mfood'), start: val('mstart'), end: val('mend'),
      slots: [...document.querySelectorAll('.slot:checked')].map(c => +c.value), verified: false };
    if (!m.name || !m.dose || !m.slots.length || !m.start || !m.end || m.end < m.start) return warn('Enter name, dose, at least one time, and valid start and end dates.');
    S.meds.push(m); save(); warn(''); rerender();
  },
  approve: b => { const who = prompt('Verifier name (you confirm you checked this against the prescription):'); if (!who?.trim()) return;
    const m = S.meds.find(x => x.id === b.dataset.id); Object.assign(m, { verified: true, verifiedBy: who.trim() }); log(`${m.name} verified by ${who.trim()}`); rerender(); prefetch(); },
  edit: b => { const m = S.meds.find(x => x.id === b.dataset.id); S.meds = S.meds.filter(x => x !== m); save(); rerender();
    for (const [i, k] of [['mname','name'],['mdose','dose'],['mpurpose','purpose'],['mfood','food'],['mstart','start'],['mend','end']]) $('#' + i).value = m[k];
    document.querySelectorAll('.slot').forEach(c => c.checked = m.slots.includes(+c.value)); $('#mname').scrollIntoView(); },
  delmed: b => { if (confirm('Remove this medicine?')) { S.meds = S.meds.filter(x => x.id !== b.dataset.id); save(); rerender(); } },
  addappt: () => { const doctor = val('adoc'), when = val('awhen'); if (!doctor || !when) return warn('Enter doctor and time.'); S.appts.push({ doctor, when }); save(); rerender(); },
  delappt: b => { S.appts.splice(+b.dataset.id, 1); save(); rerender(); },
  testall: async () => {
    const original = { ...S.user }, rows = [];
    for (const lang of Object.keys(LANG)) {
      Object.assign(S.user, { lang, dialect: 'Standard' });
      const r = await speak(say('test'));
      rows.push(`${LANG[lang].label}: ${r === 'failed' ? '❌ failed — ' + $('#alert').textContent : r === 'stopped' ? 'stopped' : '▶️ played by ' + r + ' voice (confirm you heard it)'}`);
      const box = $('#report'); if (box) box.innerHTML = rows.map(x => `<p>${esc(x)}</p>`).join('');
      if (r === 'stopped') break;
    }
    S.user = original; save();
  },
  reset: async () => { if (!confirm('Erase everything?')) return; localStorage.removeItem('sv'); (await idb)?.transaction('a', 'readwrite').objectStore('a').clear(); location.reload(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'typed') A.typed(); });
document.addEventListener('change', async e => {
  const { id, value, files, checked } = e.target;
  if (id === 'lang' || id === 'dialect') {
    stopSpeaking(); pending = null; chat = [];
    if (id === 'lang') { S.user.lang = value; S.user.dialect = 'Standard'; } else S.user.dialect = value;
    // Keep typed registration details while redrawing.
    for (const k of ['name','age','emergency','caregiver','caregiverPhone']) if ($('#' + k)) S.user[k] = val(k);
    save(); render();
  }
  if (id === 'rate' || id === 'volume') { S.voice[id] = +value; save(); render(); }
  if (id === 'alertMissed') { S.settings.alertMissed = checked; save(); }
  if (id === 'missedMin') { S.settings.missedMin = Math.max(5, +value || 30); save(); }
  if (id === 'rxfile' && files[0]) ocr(files[0]);
  if (id === 'recfile' && files[0]) {
    if (files[0].size > 3e6) return warn('Recording must be under 3 MB.');
    const r = new FileReader(); r.onload = async () => { await store(`rec|${S.user.lang}|${S.user.dialect}|reminder`, r.result); warn(''); alert('Recording saved for ' + L().label); }; r.readAsDataURL(files[0]);
  }
});
const netState = () => $('#net').textContent = navigator.onLine ? '🟢 Online' : '🔴 Offline';
addEventListener('online', netState); addEventListener('offline', netState); netState();
view = S.user.name ? 'home' : 'welcome'; render();
fetch('/api/status').then(r => r.json()).then(j => { cloud = j.cloud; if (view === 'voice') render(); prefetch(); }).catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
// Browsers allow sound only after a tap, so reminders start after the first one.
let started = false;
document.addEventListener('click', () => { if (!started) { started = true; setInterval(() => { if (!audio || audio.paused || audio.ended) if (!window.speechSynthesis?.speaking) tick(); }, 20000); } });
