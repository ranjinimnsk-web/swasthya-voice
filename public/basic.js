'use strict';
// Last fallback: the built-in server voice, used when the device has no suitable voice.
const prevDevice = deviceSpeak;
deviceSpeak = async (text, lang, id) => {
  try { return await prevDevice(text, lang, id); }
  catch (deviceError) {
    if (id !== speakId) return;
    const key = `basic|${lang}|${S.voice.rate}|${text}`;
    let url = await store(key);
    if (!url) {
      const r = await fetch('/api/basic-tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang, pace: S.voice.rate }) }).catch(() => null);
      const j = r && await r.json().catch(() => null);
      if (!r?.ok || !j?.audio) throw new Error(`${deviceError.message}; built-in voice unavailable`);
      url = 'data:audio/wav;base64,' + j.audio; await store(key, url);
    }
    if (id === speakId) await playUrl(url);
  }
};
