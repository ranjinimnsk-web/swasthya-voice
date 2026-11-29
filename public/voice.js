'use strict';
// Hands-free "Hey Swasthya" mode, dialect wording and dialect recordings.
const WAKE = { 'ta-IN':['ஸ்வஸ்','சுவஸ்','ஸ்வாஸ்','சுவாஸ்'], 'te-IN':['స్వస్థ','స్వాస్థ','స్వస్త'], 'ml-IN':['സ്വസ്','സ്വാസ്'],
  'hi-IN':['स्वस्थ','स्वास्थ','स्वास्थ्य'], 'od-IN':['ସ୍ୱସ୍','ସ୍ୱାସ୍'] };
const REPEAT = { 'ta-IN':['மறுபடி','திரும்ப'], 'te-IN':['మళ్ళీ','మళ్లీ'], 'ml-IN':['വീണ്ടും','ഒന്നുകൂടി'], 'hi-IN':['दोबारा','फिर से'], 'od-IN':['ଆଉ ଥରେ'] };
// Draft dialect wording. NOT verified by native speakers: correct it on the Voice screen.
const DIALECT_PHRASES = {
  'Kongu': { hello:'வணக்கமுங்க {n}. நான் உங்களுக்கு என்ன உதவி பண்ணட்டுமுங்க?', unclear:'மன்னிச்சுக்கோங்க, இன்னொருக்கா சொல்லுங்களா?' },
  'Madurai': { unclear:'மன்னிச்சுக்கங்க, இன்னொரு தடவ சொல்லுங்க.' },
  'Chennai': { unclear:'சாரிங்க, இன்னொரு வாட்டி சொல்லுங்க.' },
  'Telangana': { hello:'నమస్తే {n}. నేను మీకు ఎట్ల సాయం చేయాలె?', unclear:'క్షమించుండ్రి, మళ్ళొక్కసారి చెప్పుండ్రి.' }
};
const EDITABLE = { hello: ['Greeting', []], unclear: ['Please repeat', []], remind: ['Reminder', ['m','d','s','f']], confirm: ['Did you take it?', ['m']] };
const phraseKey = k => `${S.user.lang}|${S.user.dialect}|${k}`;

const baseSay = say;
say = (key, v = {}) => {
  const custom = S.phrases?.[phraseKey(key)] || DIALECT_PHRASES[S.user.dialect]?.[key];
  if (!custom) return baseSay(key, v);
  return custom.replace(/\{(\w)\}/g, (_, k) => v[k] ?? (k === 'n' ? S.user.name : '')).replace(/,\s*,/g, ',');
};

let hands = false, wake = null, talking = 0, followUntil = 0;
const stopWake = () => { const w = wake; wake = null; w?.abort(); };

const baseSpeak = speak;
speak = async (text, recordingKey) => {
  stopWake(); talking++;
  try {
    // A dialect recording replaces the greeting or "please repeat" completely.
    for (const k of ['hello', 'unclear']) {
      if (text !== say(k)) continue;
      const rec = await store(`rec|${phraseKey(k)}`);
      if (!rec) break;
      stopSpeaking(); lastSpoken = text; chat.push({ who: 'bot', text }); drawChat();
      try { await playUrl(rec); return 'recording'; } catch (e) { warn('Recording failed: ' + e.message); chat.pop(); }
    }
    return await baseSpeak(text, recordingKey);
  } finally { talking--; if (hands) followUntil = Date.now() + 8000; }
};
// Reminder recordings are also saved per dialect.
remind = async d => { activeDose = d; await speak(say('remind', vars(d)), `${S.user.dialect}|reminder`); };

const baseListen = listen;
listen = onText => { stopWake(); followUntil = 0; return baseListen(onText); };

const baseHandle = handle;
handle = async raw => {
  const t = raw.normalize('NFC').toLowerCase();
  if (REPEAT[S.user.lang].some(w => t.includes(w)) && lastSpoken) { chat.push({ who: 'me', text: raw }); return speak(lastSpoken); }
  return baseHandle(raw);
};

function heard(text) {
  const t = text.normalize('NFC').toLowerCase().trim();
  const words = ['swasthya', 'swasthiya', 'swastya', 'swasth', ...WAKE[S.user.lang]];
  const hit = words.find(w => t.includes(w));
  if (hit) {
    // Anything said after the wake word is treated as the question.
    const after = t.slice(t.indexOf(hit) + hit.length).replace(/^\S*[\s,.!?]*/, '').trim();
    stopWake(); followUntil = 0;
    return after.length > 2 ? handle(after) : speak(say('ok')).then(r => { if (r !== 'stopped') listen(); });
  }
  // Just after a reply, a follow-up needs no wake word, but only recognised requests are used.
  const known = Object.keys(L().k).some(k => !['yes', 'no'].includes(k) && has(t, k)) || REPEAT[S.user.lang].some(w => t.includes(w));
  if (Date.now() < followUntil && known) { stopWake(); followUntil = 0; handle(text); }
}
function startWake() {
  const r = new SR(); wake = r; r.continuous = true; r.interimResults = false;
  r.lang = S.user.lang === 'od-IN' ? 'or-IN' : S.user.lang;
  r.onresult = e => { if (wake === r) heard(e.results[e.results.length - 1][0].transcript); };
  r.onerror = e => { if (['not-allowed', 'service-not-allowed', 'language-not-supported', 'audio-capture'].includes(e.error)) { setHands(false); warn('Hands-free stopped: ' + e.error + '. Tap the mic instead.'); } };
  r.onend = () => { if (wake === r) wake = null; };
  try { r.start(); } catch { wake = null; }
}
function setHands(on) {
  if (on && !SR) return warn('Hands-free needs Chrome or Edge speech recognition. Tap the mic instead.');
  hands = on; if (!on) stopWake(); render();
}
setInterval(() => { if (hands && !wake && !listening && !talking) startWake(); }, 800);

const baseHome = SCREENS.home;
SCREENS.home = () => `<div class="card center"><button class="${hands ? '' : 'alt'}" data-a="hands" aria-pressed="${hands}">🗣️ Hands-free: ${hands ? 'ON' : 'OFF'}</button>
  <p class="muted">${hands ? 'Say “Hey Swasthya” and then your question. Tap the mic to interrupt.' : 'Turn on to call the assistant by voice. The browser keeps listening while it is on.'}</p></div>` + baseHome();

const baseVoice = SCREENS.voice;
SCREENS.voice = () => baseVoice() + `<div class="card"><h2>🗣️ My dialect: ${esc(S.user.dialect)}</h2>
  <p class="muted">Ask a native speaker to correct the wording or record it. Recordings are saved for this language and dialect on this device.</p>
  ${Object.entries(EDITABLE).map(([k, [name, need]]) => `<label for="ph-${k}">${name}${need.length ? ' (keep ' + need.map(x => `{${x}}`).join(' ') + ')' : ''}</label>
    <input id="ph-${k}" value="${esc(S.phrases?.[phraseKey(k)] || DIALECT_PHRASES[S.user.dialect]?.[k] || L()[k])}">
    <button data-a="savephrase" data-k="${k}">💾 Save</button><button class="alt" data-a="hearphrase" data-k="${k}">🔊 Hear</button>
    ${k === 'confirm' ? '' : `<button class="alt" data-a="record" data-k="${k === 'remind' ? 'reminder' : k}">⏺ Record</button>`}<hr>`).join('')}</div>`;

let recorder = null;
Object.assign(A, {
  hands: () => setHands(!hands),
  stop: () => { pending = null; followUntil = 0; setHands(false); stopSpeaking(); stopListen?.(); },
  savephrase: b => {
    const k = b.dataset.k, text = val('ph-' + k), missing = EDITABLE[k][1].filter(x => !text.includes(`{${x}}`));
    if (!text || missing.length) return warn('Not saved. Keep these in the sentence: ' + missing.map(x => `{${x}}`).join(' '));
    (S.phrases ||= {})[phraseKey(k)] = text; save(); warn(''); b.textContent = '✅ Saved';
  },
  hearphrase: b => { const k = b.dataset.k; speak(say(k, { m: 'Demo Tablet A', d: '1', s: L().slots[0], f: L().food.after })); },
  record: async b => {
    if (recorder) return recorder.stop();
    stopSpeaking(); setHands(false);
    const button = $(`[data-a=record][data-k="${b.dataset.k}"]`), k = b.dataset.k;
    const key = k === 'reminder' ? `rec|${S.user.lang}|${S.user.dialect}|reminder` : `rec|${phraseKey(k)}`;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop()); recorder = null; button.textContent = '⏺ Record';
        const f = new FileReader(); f.onload = async () => { await store(key, f.result); alert('Recording saved. Use Hear to check greeting and repeat recordings.'); };
        f.readAsDataURL(new Blob(chunks, { type: chunks[0]?.type }));
      };
      recorder.start(); button.textContent = '⏹ Stop recording';
      const mine = recorder; setTimeout(() => { if (recorder === mine) mine.stop(); }, 10000);
    } catch (e) { recorder = null; warn('Could not record: ' + e.message); }
  }
});
render();
