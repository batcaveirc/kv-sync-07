// Fake AI for test/leakwire.js: every provider answers HTTP 200 with the
// Pollinations billing notice that was posted in #batcave on 2026-11-30.
const NOTE = '\x0304This model needs a paid balance above the 𝒆𝒔𝒕𝒊𝒎𝒂𝒕𝒆 (𝒂𝒃𝒐𝒖𝒕 $0.0003) to start. [Top up](<https://enter.pollinations.ai/top-up?ref=agent_low_balance_topup>). If this isn’t your Pollinations account, contact whoever runs the app or service you’re using.';
const orig = global.fetch;
global.fetch = async (url, opts) => {
  if (/groq\.com|pollinations\.ai|openrouter\.ai|googleapis/.test(String(url)))
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: NOTE }, finish_reason: 'stop' }] }) };
  return orig(url, opts);
};
