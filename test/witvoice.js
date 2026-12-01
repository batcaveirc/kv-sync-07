// Wit.ai and Groq are picked at random; either one covers the other's failure
// (owner, 2026-12-01). Fake fetch, no network, no real token.
process.env.WIT_TOKEN = 'test-token'; process.env.GROQ_API_KEY = 'g';
const media = require('../media');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const audio = Buffer.alloc(500, 1);
const fake = (witStatus, calls) => async (url, opts = {}) => {
  calls.push(String(url));
  if (url.includes('api.wit.ai')) return { ok: witStatus === 200, status: witStatus, text: async () => 'nope', arrayBuffer: async () => audio };
  if (url.includes('audio/speech')) return { ok: false, status: 400, text: async () => 'terms' };
  // upload hosts: kiwi refuses, litterbox answers
  if (url.includes('litterbox')) return { ok: true, status: 200, text: async () => 'https://litter.example/x.mp3' };
  return { ok: false, status: 500, text: async () => '', headers: { get: () => null } };
};
(async () => {
  const a = []; const got = await media.voiceClip('hello there', fake(200, a), () => 0);
  c('Wit answers: an mp3 is posted', got.type === 'audio/mpeg' && /^https:/.test(got.url), JSON.stringify(got));
  c('…and Groq is never asked', !a.some((u) => u.includes('audio/speech')));
  const b = []; let err = '';
  try { await media.voiceClip('hello there', fake(401, b), () => 0); } catch (e) { err = e.message; }
  c('Wit refuses: Groq is tried next', b.some((u) => u.includes('audio/speech')), b.join(' '));
  c('…and the request sent the token only to Wit', b.filter((u) => u.includes('wit.ai')).length === 1);
  const d = []; const g = await media.voiceClip('hello there', fake(200, d), () => 0.9);
  c('Groq picked first and refusing: Wit covers it', g.type === 'audio/mpeg' && d.findIndex((u) => u.includes('audio/speech')) < d.findIndex((u) => u.includes('wit.ai')), d.join(' '));
  let picks = 0; for (let i = 0; i < 200; i++) { const e = []; await media.voiceClip('x y', fake(200, e)).catch(() => {}); if (e[0].includes('wit.ai')) picks++; }
  c('left to chance, both get picked (roughly half each)', picks > 60 && picks < 140, String(picks));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
})();
