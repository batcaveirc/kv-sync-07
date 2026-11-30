// Fake Groq for test/roastaim.js. Obeys a "Aim it at X ONLY" note when one is
// given; without it, makes the live 2026-11-30 mistake and roasts the speaker.
const orig = global.fetch;
let n = 0;
global.fetch = async (url, opts) => {
  if (String(url).includes('api.groq.com')) {
    const body = JSON.parse(opts.body || '{}');
    const sys = (body.messages || []).filter((m) => m.role === 'system').map((m) => m.content).join(' ');
    const user = ((body.messages || []).filter((m) => m.role === 'user').pop() || {}).content || '';
    const aim = /Aim it at (\S+) ONLY/.exec(sys);
    const speaker = user.split(':')[0];
    n += 1;
    const content = /Reply with ONLY compact JSON/i.test(sys)
      ? '{"action":"none","confident":true,"quote":"","reason":"ok"}'
      : aim ? `${aim[1]}, you dress like a screensaver nobody turned off (${n})`
        : `bold of you to ask for a roast, ${speaker} (${n})`;
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content }, finish_reason: 'stop' }] }) };
  }
  return orig(url, opts);
};
