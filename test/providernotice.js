// A service's own notice must never reach the room as a reply (2026-11-30:
// Pollinations answered HTTP 200 with "This model needs a paid balance ..." and
// it was posted in #batcave). Tested both ways: real notices are caught,
// ordinary chat — including chat ABOUT topping up or balances — is not.
process.env.POLLINATIONS_API_KEY = process.env.POLLINATIONS_API_KEY || 'test';   // adultChat skips keyless providers
const ai = require('../adultai');
let f = 0;
const c = (n, ok) => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}`); };

const REAL = 'This model needs a paid balance above the 𝒆𝒔𝒕𝒊𝒎𝒂𝒕𝒆 (𝒂𝒃𝒐𝒖𝒕 $0.0003) to start. [Top up](<https://enter.pollinations.ai/top-up?ref=agent_low_balance_topup>). If this isn’t your Pollinations account, contact whoever runs the app or service you’re using.';
const MUST_CATCH = [REAL, 'Insufficient credits. Add more at https://openrouter.ai/settings/credits',
    'Rate limit exceeded, please try again later', 'Quota exceeded for this key', 'API key is invalid'];
const MUST_NOT = ['Vikram, the medico who diagnosed his own Wi-Fi with a stethoscope',
    'top up your phone and call her lol', 'my balance is zero after shopping', 'he needs a paid holiday',
    'that model on insta is fake', 'check your account settings babe', 'TheRealestTee, your rizz has a rate limit'];
for (const t of MUST_CATCH) c(`caught: ${t.slice(0, 50)}`, ai.providerNotice(t));
for (const t of MUST_NOT) c(`chat passes: ${t.slice(0, 50)}`, !ai.providerNotice(t));

const reply = (s) => ({ choices: [{ message: { content: s } }] });
let threw = null;
try { ai.guardNotice('pollinations', reply(REAL)); } catch (e) { threw = e; }
c('a notice in a 200 reply throws with status 402 (so the provider is benched)', threw && threw.status === 402);
c('a real reply passes through unchanged', ai.guardNotice('groq', reply('hi')).choices[0].message.content === 'hi');

(async () => {
    const logs = [];
    const out = await ai.adultChat({ messages: [] }, {
        fetch: async () => ({ ok: true, json: async () => reply(REAL) }), log: (...a) => logs.push(a.join(' ')),
    }).catch((e) => e);
    c('adult chat never returns the notice', out instanceof Error);
    c('and says why in the log', logs.some((l) => /service notice/.test(l)));
    console.log(f ? `\n${f} FAILED` : '\nALL PASS');
    process.exit(f ? 1 : 0);
})();
