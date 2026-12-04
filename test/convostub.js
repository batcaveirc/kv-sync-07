// Fake AI for test/convo.js: a different, ordinary line every call (the bot
// refuses to repeat itself, so a fixed reply would read as "no answer").
const orig = global.fetch;
const LINES = ['we wing it, obviously', 'step one: snacks. step two: chaos', 'trust me, it will work out',
  'honestly no idea, but I am in', 'ask me again after chai', 'my day was long, coffee carried me',
  'wait which game was that', 'germans do love a long word', 'pizza later maybe', 'that sounds like a mess tbh',
  'cant believe it is december already', 'my phone is on two percent', 'tell me the full story then'];
let n = 0;
global.fetch = async (url, opts) => {
  if (String(url).includes('api.groq.com')) {
    const sys = (JSON.parse(opts.body || '{}').messages || []).filter((m) => m.role === 'system').map((m) => m.content).join(' ');
    const content = /Reply with ONLY compact JSON/i.test(sys) ? '{"action":"none","confident":true,"quote":"","reason":"ok"}'
      : process.env.CONVO_STUB_HINGLISH ? (/ENGLISH only/.test(sys) ? 'ugh same, long day honestly' : 'arre yaar kya hua aaj')
      : (process.env.CONVO_STUB_ACTION && /you MAY .*\/me/i.test(sys)) ? (process.env.CONVO_STUB_ACTION_TEXT || '/me throws a pillow at vikram') : LINES[n++ % LINES.length];
    // CONVO_STUB_DELAY_MS: a slow AI, so lines can arrive while a reply is being written.
    const ms = Number(process.env.CONVO_STUB_DELAY_MS || 0);
    if (ms && !/Reply with ONLY compact JSON/i.test(sys)) await new Promise((r) => setTimeout(r, ms));
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content }, finish_reason: 'stop' }] }) };
  }
  if (String(url).includes('googleapis.com/youtube')) {
    return { ok: true, status: 200, json: async () => ({ items: [{ id: { videoId: 'REAL123' }, snippet: { title: 'Arijit Singh - New Song' } }] }) };
  }
  return orig(url, opts);
};
