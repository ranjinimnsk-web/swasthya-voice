'use strict';
// Recordings shipped in public/audio play for everyone who runs the app.
const prevStore = store;
store = async (key, val) => {
  const local = await prevStore(key, val);
  if (val !== undefined || local || !key.startsWith('rec|')) return local;
  const name = 'audio/' + key.split('|').slice(1).join('_').replaceAll(' ', '-');
  for (const ext of ['webm', 'mp3', 'm4a']) {
    try { if ((await fetch(`${name}.${ext}`)).ok) return `${name}.${ext}`; } catch { /* offline and not cached */ }
  }
};
// Fixed replies that a recording can replace completely.
const FIXED = { taken: 'Recorded as taken', later: 'Remind later', forgot: 'Forgot dose', none: 'No medicine pending', since: 'Since when?',
  notify: 'Tell caregiver?', queued: 'Message saved', ok: 'Okay', danger: 'Emergency', unknown: 'I do not know', nochange: 'Cannot change dose' };
const prevSay = speak;
speak = async (text, key) => {
  const k = Object.keys(FIXED).find(x => say(x) === text);
  const rec = k && await store(`rec|${phraseKey(k)}`);
  if (rec) {
    stopSpeaking(); stopWake(); lastSpoken = text; chat.push({ who: 'bot', text }); drawChat(); talking++;
    const id = speakId;
    try { await playUrl(rec); return id === speakId ? 'recording' : 'stopped'; }
    catch (e) { chat.pop(); warn('Recording failed: ' + e.message); }
    finally { talking--; if (hands) followUntil = Date.now() + 8000; }
  }
  return prevSay(text, key);
};
const recKey = k => `rec|${S.user.lang}|${S.user.dialect}|${k}`;
const prevVoiceScreen = SCREENS.voice;
SCREENS.voice = () => prevVoiceScreen() + `<div class="card"><h2>🎙️ Recordings: ${esc(S.user.dialect)}</h2>
  <p class="muted">Record, then Download. Upload the downloaded files to <b>public/audio</b> on GitHub so judges hear them.</p>
  ${Object.entries(FIXED).map(([k, n]) => `<p><b>${n}</b><br>${esc(say(k))}<br><button class="alt" data-a="record" data-k="${k}">⏺ Record</button>
    <button class="alt" data-a="download" data-k="${k}">⬇ Download</button></p>`).join('')}
  <h2>Greeting, repeat and reminder</h2>${[['hello', 'Greeting'], ['unclear', 'Please repeat'], ['reminder', 'Reminder intro']].map(([k, n]) => `<button class="alt" data-a="download" data-k="${k}">⬇ ${n}</button>`).join('')}</div>`;
A.download = async b => {
  const key = recKey(b.dataset.k), data = await prevStore(key);
  if (!data) return warn('Record this line first.');
  const ext = /^data:audio\/mpeg/.test(data) ? 'mp3' : /^data:(audio|video)\/(mp4|x-m4a|m4a)/.test(data) ? 'm4a' : 'webm';
  const a = document.createElement('a'); a.href = data; a.download = `${key.split('|').slice(1).join('_').replaceAll(' ', '-')}.${ext}`; a.click(); warn('');
};
render();
