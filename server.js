// Swasthya Voice server. No npm packages needed (Node 18+). The API key stays here.
const http = require('http'), fs = require('fs'), path = require('path');
const { execFile } = require('child_process');
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* .env is optional */ }

// The placeholder from .env.example counts as no key.
const KEY = /^your_/.test(process.env.SARVAM_API_KEY || '') ? '' : process.env.SARVAM_API_KEY || '';
const SPEAKER = process.env.SARVAM_SPEAKER || 'priya';
const PUB = path.join(__dirname, 'public');
const LANGS = ['ta-IN', 'te-IN', 'ml-IN', 'hi-IN', 'od-IN'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webm': 'audio/webm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };

// Robotic offline voice (eSpeak NG). Needs no API key.
const VOICES = { 'ta-IN': 'ta', 'te-IN': 'te', 'ml-IN': 'ml', 'hi-IN': 'hi', 'od-IN': 'or' };
const basicVoice = (text, voice, pace) => new Promise((ok, no) => {
  const speed = String(Math.round(140 * Math.min(1.5, Math.max(0.5, Number(pace) || 1))));
  const child = execFile('espeak-ng', ['-v', voice, '-s', speed, '--stdin', '--stdout'],
    { encoding: 'buffer', timeout: 15000, maxBuffer: 2e7 }, (e, out) => e || !out.length ? no(new Error('Built-in voice is not available')) : ok(out));
  child.stdin.on('error', () => {});
  child.stdin.end(text);
});

const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const read = (req, max) => new Promise((ok, no) => {
  const parts = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > max) { no(new Error('Request too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts)));
  req.on('error', no);
});

async function sarvam(url, options) {
  const r = await fetch('https://api.sarvam.ai' + url, {
    ...options, headers: { 'api-subscription-key': KEY, ...options.headers }, signal: AbortSignal.timeout(20000)
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Sarvam ${r.status}: ${body.error?.message || r.statusText}`);
  return body;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/status') return send(res, 200, { cloud: !!KEY });
    if (url.pathname.startsWith('/api/')) {
      if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
      // Block other websites from spending your API credits through this server.
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'Cross-site request blocked' });
      if (url.pathname === '/api/basic-tts') {
        const { text, lang, pace } = JSON.parse(await read(req, 20000));
        if (!text || text.length > 2500 || !VOICES[lang]) return send(res, 400, { error: 'Bad text or language' });
        return send(res, 200, { audio: (await basicVoice(text, VOICES[lang], pace)).toString('base64') });
      }
      if (!KEY) return send(res, 503, { error: 'SARVAM_API_KEY is not set' });
    }
    if (url.pathname === '/api/tts') {
      const { text, lang, pace } = JSON.parse(await read(req, 20000));
      if (!text || text.length > 2500 || !LANGS.includes(lang)) return send(res, 400, { error: 'Bad text or language' });
      const out = await sarvam('/text-to-speech', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language_code: lang, model: 'bulbul:v3', speaker: SPEAKER,
          pace: Math.min(2, Math.max(0.5, Number(pace) || 1)), output_audio_codec: 'wav' })
      });
      if (!out.audios?.[0]) throw new Error('No audio returned');
      return send(res, 200, { audio: out.audios[0] });
    }
    if (url.pathname === '/api/stt') {
      const lang = url.searchParams.get('lang');
      if (!LANGS.includes(lang)) return send(res, 400, { error: 'Bad language' });
      const type = (req.headers['content-type'] || 'audio/webm').split(';')[0];
      const audio = await read(req, 5e6);
      const form = new FormData();
      form.append('file', new Blob([audio], { type }), 'speech.' + (type.split('/')[1] || 'webm'));
      form.append('model', 'saaras:v3');
      form.append('mode', 'codemix');
      form.append('language_code', lang);
      const out = await sarvam('/speech-to-text', { method: 'POST', body: form });
      return send(res, 200, { text: out.transcript || '' });
    }
    const file = path.join(PUB, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
    if (!file.startsWith(PUB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'Content-Type': (TYPES[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) send(res, 502, { error: e.message });
  }
// Local only by default: this demo has no real authentication.
}).listen(process.env.PORT || 3000, process.env.HOST || '127.0.0.1', () =>
  console.log(`Swasthya Voice: http://localhost:${process.env.PORT || 3000}  (cloud voice ${KEY ? 'ON' : 'OFF'})`));
