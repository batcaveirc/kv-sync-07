// Fake Groq for chat tests: a DIFFERENT short reply every call (the bot drops
// a reply identical to its last one), and "none" for moderation verdicts.
const orig = global.fetch;
let n = 0;
const lines = ['haha same here, kal ka match was crazy', 'he stepped out for a bit, stick around na',
  'wait what happened in the last over?', 'arre that ending though', 'tell me more, I missed it'];
global.fetch = async (url, opts) => {
  if (String(url).includes('api.groq.com')) {
    const body = JSON.parse(opts.body || '{}');
    const sys = (body.messages || []).map((m) => m.content).join(' ');
    const content = /Reply with ONLY compact JSON/i.test(sys)
      ? '{"action":"none","confident":true,"quote":"","reason":"ok"}'
      : lines[n++ % lines.length];
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content }, finish_reason: 'stop' }] }) };
  }
  return orig(url, opts);
};
