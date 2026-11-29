// Adult rooms use the uncensored providers in order; missing keys are skipped,
// failures benched, and with none configured the caller falls back.
const A = require('../adultai');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const reply = (t) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: t }, finish_reason: 'stop' }] }) });
const fail = (s) => ({ ok: false, status: s, json: async () => ({}) });

(async () => {
    const env = (v, o, p) => { process.env.VENICE_API_KEY = v; process.env.OPENROUTER_API_KEY = o; process.env.POLLINATIONS_API_KEY = p; A._bench.clear(); };
    const calls = [];
    const fetcher = (plan) => async (url, opt) => { calls.push({ url, body: JSON.parse(opt.body), auth: opt.headers.Authorization }); return plan(url); };

    env('', '', '');
    try { await A.adultChat({ messages: [] }, { fetch: fetcher(() => reply('x')) }); c('no keys → refuses', false); }
    catch (e) { c('with no keys configured it says so (caller falls back)', e.none === true); }

    env('v', 'o', 'p'); calls.length = 0;
    let r = await A.adultChat({ messages: [{ role: 'user', content: 'hi' }] }, { fetch: fetcher(() => reply('hey')) });
    c('Venice is tried first', calls[0].url.includes('venice.ai') && r._provider === 'venice');
    c('with the uncensored model and its own system prompt switched off',
      calls[0].body.model === 'venice-uncensored-1-2' && calls[0].body.venice_parameters.include_venice_system_prompt === false);
    c('the key goes in the Authorization header', calls[0].auth === 'Bearer v');

    env('v', 'o', 'p'); calls.length = 0;
    r = await A.adultChat({ messages: [] }, { fetch: fetcher((u) => (u.includes('venice') ? fail(402) : reply('ok'))) });
    c('Venice out of credit (402) → OpenRouter answers', r._provider === 'openrouter', JSON.stringify(calls.map((x) => x.url)));
    calls.length = 0;
    r = await A.adultChat({ messages: [] }, { fetch: fetcher(() => reply('ok')) });
    c('and Venice stays benched instead of being asked every time', !calls.some((x) => x.url.includes('venice')));

    env('', '', 'p'); calls.length = 0;
    r = await A.adultChat({ messages: [] }, { fetch: fetcher(() => reply('ok')) });
    c('only a Pollinations key → its uncensored model', r._provider === 'pollinations-adult'
      && calls[0].body.model === 'community/tomdacatto/Qwen3.8-27B-Uncensored');

    env('v', 'o', ''); 
    try { await A.adultChat({ messages: [] }, { fetch: fetcher(() => fail(500)) }); c('all fail → throws', false); }
    catch (e) { c('all failing → an error the caller turns into the ordinary pool', !e.none && /no adult provider answered/.test(e.message)); }

    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'action-bot.js'), 'utf8');
    c('only adult rooms are routed there', /if \(nsfwRooms\.has\(chanKey\(chan \|\| ''\)\)\) \{\s*try \{ return await adultAi\.adultChat/.test(src));
    console.log(f ? `\n${f} FAILED` : '\nALL PASS');
    process.exit(f ? 1 : 0);
})();
