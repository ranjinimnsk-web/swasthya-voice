'use strict';
// Fuller Kongu wording, more health words, BP/sugar readings, and offline support.

// Draft Kongu Tamil. NOT verified: correct it on the Voice screen with a native speaker.
Object.assign(DIALECT_PHRASES.Kongu, {
  test:'வணக்கமுங்க. இது குரல் சோதனைங்க. உங்களுக்கு கேக்குதுங்களா?',
  today:'இன்னைக்கு நீங்க சாப்புட வேண்டிய மாத்தரைங்க.', none:'சாப்புட வேண்டிய மாத்தரை எதுவும் பாக்கி இல்லீங்க.',
  remind:'{n}, {s} மாத்தரை நேரமுங்க. {m}, {d}, {f} சாப்புடுங்க.', confirm:'{m} சாப்புட்டீங்களா? ஆமா, இல்ல, ஏதாச்சும் ஒண்ணு சொல்லுங்க.',
  which:'{m} பத்தி சொல்றீங்களா? ஆமாவா இல்லையா?', taken:'செரிங்க, சாப்புட்டதா எழுதி வெச்சுட்டனுங்க.', later:'செரிங்க, பத்து நிமிசம் கழிச்சு ஞாபகப்படுத்தறனுங்க.',
  forgot:'எழுதி வெச்சுட்டனுங்க. ரெண்டு மடங்கு மாத்தரை போட்டுக்காதீங்க. டாக்டர்கிட்ட இல்லாட்டி பாத்துக்கறவங்ககிட்ட கேளுங்க.',
  unknown:'இதப் பத்தி சரிபார்த்த தகவல் எங்கிட்ட இல்லீங்க. டாக்டர்கிட்ட கேளுங்க.', nochange:'மாத்தரை அளவ என்னால மாத்தவோ சொல்லவோ முடியாதுங்க. டாக்டர்கிட்ட கேளுங்க.',
  appt:'அடுத்து டாக்டர பாக்கோணுங்க: {x}.', noappt:'டாக்டர பாக்கற தேதி எதுவும் எழுதி வெக்கலீங்க.',
  since:'நீங்க சொன்னத எழுதிக்கிட்டனுங்க. இது எப்பத்துல இருந்து இருக்குதுங்க?', notify:'உங்கள பாத்துக்கறவங்களுக்கு சொல்லோணுங்களா? ஆமாவா இல்லையா?',
  queued:'பாத்துக்கறவங்க பக்கத்துல எழுதி வெச்சுட்டனுங்க. இன்னும் அனுப்பலீங்க. அவசரம்னா போன் பண்ணுங்க.', ok:'செரிங்க.',
  danger:'இது அவசரமா இருக்கலாமுங்க. ஒடனே 108க்கு போன் பண்ணுங்க, இல்லாட்டி பக்கத்துல இருக்கறவங்கள கூப்புடுங்க.'
});
const ACK = { 'ta-IN':'நீங்கள் சொன்னதைப் பதிவு செய்தேன். ', 'te-IN':'మీరు చెప్పింది నమోదు చేశాను. ', 'ml-IN':'നിങ്ങൾ പറഞ്ഞത് രേഖപ്പെടുത്തി. ', 'hi-IN':'आपकी बात लिख ली है। ', 'od-IN':'ଆପଣଙ୍କ କଥା ଲେଖିଲି। ' };
const VITAL = { 'ta-IN':'அளவைப் பதிவு செய்தேன்: {x}. இது சரியா தவறா என்று என்னால் சொல்ல முடியாது. மருத்துவரிடம் காட்டுங்கள்.',
  'te-IN':'రీడింగ్ నమోదు చేశాను: {x}. ఇది సరైనదో కాదో నేను చెప్పలేను. డాక్టర్‌కు చూపించండి.', 'ml-IN':'അളവ് രേഖപ്പെടുത്തി: {x}. ഇത് ശരിയാണോ എന്ന് എനിക്ക് പറയാനാവില്ല. ഡോക്ടറെ കാണിക്കൂ.',
  'hi-IN':'माप लिख लिया: {x}। यह ठीक है या नहीं, मैं नहीं बता सकती। डॉक्टर को दिखाइए।', 'od-IN':'ମାପ ଲେଖିଲି: {x}। ଏହା ଠିକ କି ନୁହେଁ ମୁଁ କହିପାରିବି ନାହିଁ। ଡାକ୍ତରଙ୍କୁ ଦେଖାନ୍ତୁ।' };
const WORDS = {
  'ta-IN': { symptom:['சளி','வயிற்று','வயித்து','பேதி','மலச்சிக்கல்','அரிப்பு','வீக்கம்','வீங்கி','எரிச்சல்','சோர்வு','அசதி','களைப்பு','பசி இல்ல','பசியே இல்ல','தூக்கம் வர','கிறுகிறு','தல சுத்து','தலை சுத்து','படபடப்பு','நடுக்கம்','குமட்டல்','உடம்பு சரியில்ல','உடம்புக்கு முடியல','முடியல','காச்சல்','நோவு','kaaichal','sali','vayiru','thala suthu','irumal','vaandhi'],
    danger:['பேச முடியல','கை கால் வரல','வலிப்பு','விஷம்','மூச்சு'], taken:['முழுங்கிட்டேன்','போட்டுக்கிட்டேன்','போட்டுட்டேன்','சாப்புட்டாச்சு','சாப்டாச்சு','சாப்பிட்டாச்சு'], med:['மாத்தர','மாத்ர'], later:['செத்த நேரம்','கொஞ்ச நேரம்'] },
  'te-IN': { symptom:['జలుబు','కడుపు','విరేచన','మలబద్ధ','దురద','వాపు','మంట','నీరసం','అలసట','ఆకలి లేదు','నిద్ర పట్ట','వికారం','ఒంట్లో బాలేదు'], danger:['మూర్ఛ','మాట రావడం లేదు'] },
  'ml-IN': { symptom:['ജലദോഷം','വയറ','മലബന്ധം','ചൊറിച്ചിൽ','നീര്','ക്ഷീണം','വിശപ്പില്ല','ഉറക്കം വരുന്നില്ല','ഓക്കാനം','സുഖമില്ല'], danger:['അപസ്മാര','സംസാരിക്കാൻ പറ്റ'] },
  'hi-IN': { symptom:['जुकाम','सर्दी','पेट','दस्त','कब्ज','खुजली','सूजन','जलन','कमज़ोरी','कमजोरी','थकान','भूख नहीं','नींद नहीं','मतली','तबीयत'], danger:['दौरा','बोल नहीं पा'] },
  'od-IN': { symptom:['ଥଣ୍ଡା','ପେଟ','ଝାଡ଼ା','କୁଣ୍ଡାଇ','ଫୁଲା','ଦୁର୍ବଳ','ଥକା','ଭୋକ ନାହିଁ','ନିଦ ହେଉନି','ଦେହ ଭଲ ନାହିଁ'], danger:['ବାତ ମାରୁ'] }
};
for (const [lang, groups] of Object.entries(WORDS)) {
  for (const [k, w] of Object.entries(groups)) LANG[lang].k[k].push(...w);
  LANG[lang].k.symptom.push('headache', 'fever', 'cough', 'stomach pain', 'vomit', 'giddiness', 'dizzy');
  LANG[lang].k.danger.push('chest pain', 'breathing');
}
for (const lang of Object.keys(LANG)) { LANG[lang].since = ACK[lang] + LANG[lang].since; LANG[lang].vital = VITAL[lang]; }

// Blood pressure and sugar readings are recorded, never interpreted.
const prevHandle = handle;
handle = async raw => {
  const t = raw.normalize('NFC').toLowerCase();
  const kind = /\bbp\b|பிபி|பிரஷர்|pressure|బీపీ|ബിപി|बीपी|ବିପି/.test(t) ? 'Blood pressure' : /sugar|சுகர்|சக்கரை|சர்க்கரை|షుగర్|ഷുഗർ|शुगर|ଶୁଗର/.test(t) ? 'Blood sugar' : '';
  const nums = t.match(/\d{2,3}/g);
  if (kind && nums && !pending && !has(t, 'danger')) {
    chat.push({ who: 'me', text: raw }); log(`${kind} reading (as spoken): ${raw}`);
    pending = yesNo(() => { alertCare(`${kind} reading: ${raw}`); return speak(say('queued')); });
    return ask(`${say('vital', { x: nums.join(' / ') })} ${say('notify')}`);
  }
  await prevHandle(raw); keepChat();
};

// Conversation survives reloads and lost connections.
if (Array.isArray(S.chat)) chat = S.chat;
function keepChat() { S.chat = chat = chat.slice(-20); save(); }

function beep() {
  try { const c = new AudioContext(), o = c.createOscillator(); o.connect(c.destination); o.frequency.value = 880; o.start(); o.stop(c.currentTime + 0.8); o.onended = () => c.close(); }
  catch { /* the on-screen message still shows */ }
}
const prevSpeak = speak;
speak = async (text, key) => {
  const result = await prevSpeak(text, key); keepChat();
  if (result === 'failed') {
    beep();
    if (!navigator.onLine) warn('Offline and no saved voice for this message. Read: ' + text);
  }
  return result;
};
const prevListen = listen;
listen = onText => {
  if (!navigator.onLine) return warn('Offline: speech recognition needs internet. Use the large buttons on Home. Your data is saved.');
  return prevListen(onText);
};

const QUICK = [['💊 Today\'s medicine', 'med'], ['📅 Appointment', 'appt'], ['✅ Yes', 'yes'], ['❌ No', 'no']];
const SYMPTOMS = [['🤕 Pain', 'symptom', 0], ['🌡️ Fever', 'symptom', 1], ['😵 Dizzy', 'symptom', 2], ['😷 Cough', 'symptom', 4], ['🚨 Chest pain', 'danger', 0]];
const prevHome = SCREENS.home;
SCREENS.home = () => prevHome() + `<div class="card"><h2>👆 Works without internet</h2>
  ${QUICK.map(([n, k]) => `<button class="alt" data-a="quick" data-k="${k}" data-i="0">${n}</button>`).join('')}
  <h2>How do you feel?</h2>${SYMPTOMS.map(([n, k, i]) => `<button class="alt" data-a="quick" data-k="${k}" data-i="${i}">${n}</button>`).join('')}</div>`;
const prevVoice = SCREENS.voice;
SCREENS.voice = () => prevVoice() + `<div class="card"><h2>📥 Offline voice</h2><p class="muted">While online, save spoken messages on this device. Needs cloud voice (API key).</p>
  <button data-a="offline">Save voice for offline</button><p id="offmsg"></p></div>`;
// The word sent for each button, taken from the selected language's own list.
Object.assign(A, {
  quick: b => { const words = L().k[b.dataset.k]; handle(words[+b.dataset.i] || words[0]); },
  offline: async () => {
    const msg = t => { const p = $('#offmsg'); if (p) p.textContent = t; };
    if (!cloud || !navigator.onLine) return msg('Key not set or offline. Only recordings and voices installed on this device will play offline.');
    const list = todaysDoses();
    const texts = ['hello','test','unclear','none','taken','later','forgot','since','notify','queued','ok','danger','unknown','nochange','noappt'].map(k => say(k));
    for (const d of list) { const v = vars(d); texts.push(say('remind', v), say('confirm', v), `${say('item', v)} ${say('which', v)}`); }
    if (list.length) texts.push([say('today'), ...list.filter(open).map(d => say('item', vars(d)))].join(' '));
    const a = nextAppt(); if (a) texts.push(say('appt', { x: apptText(a) }));
    let done = 0;
    for (const t of texts) { try { await cloudAudio(t, S.user.lang); msg(`Saved ${++done} of ${texts.length}`); } catch (e) { return msg(`Stopped after ${done}: ${e.message}`); } }
    msg(`✅ ${done} messages saved for ${L().label}, ${S.user.dialect}. Save again after changing medicines, dialect or speed.`);
  }
});
let alertsBefore = S.alerts.length;
addEventListener('offline', () => { alertsBefore = S.alerts.length; warn('You are offline. Reminders and the large buttons still work while the app is open. Data is saved on this device.'); });
addEventListener('online', () => { const n = S.alerts.length - alertsBefore; warn(n > 0 ? `Back online. ${n} caregiver alert(s) were created while offline. Open Caregiver to send them.` : ''); prefetch(); });
render();
