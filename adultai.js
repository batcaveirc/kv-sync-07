'use strict';
// AI for rooms the owner switched to adult mode (,nsfw on).
//
// Groq and Gemini have content filters that refuse explicit chat whatever the
// prompt says. These three serve uncensored models, tried in order; each is
// skipped when its key is not set, and benched for a while when it fails, the
// same way the ordinary providers are. Everywhere else the bot keeps using the
// ordinary pool — these models are weaker at normal chat.
//
// The prompt still carries the one hard limit (no minors); every one of these
// providers forbids it in its terms too.

const PROVIDERS = [
    {
        name: 'venice',
        url: 'https://api.venice.ai/api/v1/chat/completions',
        key: () => process.env.VENICE_API_KEY,
        model: () => process.env.VENICE_MODEL || 'venice-uncensored-1-2',
        // Venice adds its own system prompt unless told not to.
        extra: { venice_parameters: { include_venice_system_prompt: false } },
    },
    {
        name: 'openrouter',
        url: 'https://openrouter.ai/api/v1/chat/completions',
        key: () => process.env.OPENROUTER_API_KEY,
        model: () => process.env.OPENROUTER_MODEL || 'cognitivecomputations/dolphin-mistral-24b-venice-edition',
        headers: { 'X-Title': 'BatCave' },
    },
    {
        name: 'pollinations-adult',
        url: 'https://gen.pollinations.ai/v1/chat/completions',
        key: () => process.env.POLLINATIONS_API_KEY,
        model: () => process.env.POLLINATIONS_ADULT_MODEL || 'community/tomdacatto/Qwen3.8-27B-Uncensored',
    },
];

// A service can answer HTTP 200 with its OWN notice as the "reply" (2026-11-30:
// Pollinations sent "This model needs a paid balance ... [Top up](https://enter.
// pollinations.ai/...)" and it was posted in #batcave). Such text is a provider
// failure, never chat. Every pattern is provider-shaped, so normal chat about
// "topping up" a phone does not match (test/providernotice.js).
const NOTICE = [
    /paid balance/i,
    /\binsufficient (balance|credits?|funds|quota)\b/i,
    /\b(this|the) model (needs|requires) (a )?(paid|credit|balance)/i,
    /if this isn.?t your \w+ account/i,
    /\b(enter|auth|api)\.pollinations\.ai\b/i,
    /openrouter\.ai\/(settings|credits)/i,
    /\b(api key|apikey) (is )?(invalid|missing|required|expired)\b/i,
    /\brate limit (exceeded|reached)\b/i,
    /\bquota (exceeded|exhausted)\b/i,
    /\bupgrade (your|to a) (plan|paid)/i,
];
function providerNotice(text) {
    const t = String(text || '');
    return NOTICE.some((r) => r.test(t));
}
/** Throw (status 402, so callers bench it) when a 200 reply is really a service notice. */
function guardNotice(name, data) {
    if (providerNotice(data?.choices?.[0]?.message?.content)) {
        const e = new Error(`${name} answered with a service notice (no credit?)`);
        e.status = 402;
        throw e;
    }
    return data;
}

const bench = new Map();                     // name -> until (ms)
function benchMs(status) {
    if (status === 401 || status === 403 || status === 402) return 6 * 3600000;   // key / credit problem
    if (status === 429) return 10 * 60000;
    return 3 * 60000;
}

/** Which adult providers have a key at all (for ,aicheck and the startup log). */
function configured() { return PROVIDERS.filter((p) => p.key()).map((p) => p.name); }

/**
 * One chat completion from the first adult provider that answers.
 * @param {{messages:object[], temperature?:number, max_tokens?:number}} body
 * @param {{fetch?:Function, log?:Function, now?:Function}} deps
 * @returns {Promise<object>} an OpenAI-shaped response
 */
async function adultChat(body, deps = {}) {
    const f = deps.fetch || fetch;
    const log = deps.log || (() => {});
    const now = deps.now ? deps.now() : Date.now();
    const tried = [];
    for (const p of PROVIDERS) {
        const key = p.key();
        if (!key || (bench.get(p.name) || 0) > now) continue;
        tried.push(p.name);
        try {
            const res = await f(p.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...(p.headers || {}) },
                body: JSON.stringify({
                    model: p.model(),
                    messages: body.messages,
                    temperature: body.temperature ?? 0.9,
                    max_tokens: Math.max(body.max_tokens || 0, 300),
                    ...(p.extra || {}),
                }),
            });
            if (!res.ok) {
                bench.set(p.name, now + benchMs(res.status));
                log('AI', `adult ${p.name} HTTP ${res.status} — benched`);
                continue;
            }
            const data = await res.json();
            const said = data?.choices?.[0]?.message?.content;
            if (said && providerNotice(said)) {
                bench.set(p.name, now + benchMs(402));
                log('AI', `adult ${p.name} answered with a service notice (no credit?) — benched, not posted`);
                continue;
            }
            if (said) { data._provider = p.name; return data; }
            log('AI', `adult ${p.name} returned nothing`);
        } catch (e) {
            bench.set(p.name, now + benchMs(0));
            log('AI', `adult ${p.name} failed: ${e.message}`);
        }
    }
    const err = new Error(tried.length ? `no adult provider answered (${tried.join(', ')})` : 'no adult provider configured');
    err.none = !tried.length;
    throw err;
}

/**
 * ,aicheck: ask EACH adult provider on its own, so a missing key, no credit
 * (402) or a dead model shows its real status instead of being hidden by the
 * next one answering. Never prints the key.
 */
async function probeEach(deps = {}) {
    const f = deps.fetch || fetch;
    const out = [];
    for (const p of PROVIDERS) {
        const key = p.key();
        if (!key) { out.push(`${p.name}(no key)`); continue; }
        const t = Date.now();
        try {
            const res = await f(p.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...(p.headers || {}) },
                body: JSON.stringify({ model: p.model(), max_tokens: 300, temperature: 0,
                    messages: [{ role: 'user', content: 'reply with one word: ok' }], ...(p.extra || {}) }),
            });
            const j = res.ok ? await res.json() : null;
            const a = (j?.choices?.[0]?.message?.content || '').trim();
            out.push(`${p.name}(${p.model()}) ${res.ok ? (a ? `OK ${Date.now() - t}ms` : 'empty') : 'HTTP ' + res.status
                + (res.status === 402 ? ' — no credit' : res.status === 401 ? ' — key rejected' : '')}`);
        } catch (e) { out.push(`${p.name} ${String(e.message || e).slice(0, 40)}`); }
    }
    return out;
}

// ── The same keys for ORDINARY chat (owner, 2026-11-29: "make sure it can be
// used even if its other things") ─────────────────────────────────────────────
// OpenRouter on its free models joins the ordinary rotation; Venice spends
// paid balance, so it is only the very last resort. Each throws an error with
// .status like the other providers, so groqChat benches them the same way.
async function _ordinary(name, model, body, f = fetch) {
    const p = PROVIDERS.find((x) => x.name === name);
    const res = await f(p.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.key()}`, ...(p.headers || {}) },
        body: JSON.stringify({ model, messages: body.messages, temperature: body.temperature ?? 0.9,
            max_tokens: Math.max(body.max_tokens || 0, 300), ...(p.extra || {}) }),
    });
    if (!res.ok) { const e = new Error(`${name} HTTP ${res.status}`); e.status = res.status; throw e; }
    return guardNotice(name, await res.json());
}
const openrouterChat = (body, f) => _ordinary('openrouter', process.env.OPENROUTER_CHAT_MODEL || 'openrouter/free', body, f);
const veniceChat = (body, f) => _ordinary('venice', process.env.VENICE_CHAT_MODEL || 'qwen-3-8-flash', body, f);

const money = (v) => `USD ${Number(v).toFixed(2)}`;

/** What each account has left, read from the services themselves. Never prints a key. */
async function limits(deps = {}) {
    const f = deps.fetch || fetch;
    const out = [];
    const get = async (url, key) => {
        const r = await f(url, { headers: { Authorization: `Bearer ${key}` } });
        return r.ok ? r.json() : { _status: r.status };
    };
    const or = process.env.OPENROUTER_API_KEY;
    if (or) {
        try {
            const j = await get('https://openrouter.ai/api/v1/key', or);
            const d = j.data || {};
            const free = d.free_model_daily_requests;
            out.push('OpenRouter: ' + (j._status ? `HTTP ${j._status}`
                : (free ? `free models ${free.remaining ?? '?'}/${free.limit ?? '?'} left today (UTC)` : 'free-model counter n/a')
                  + (d.limit_remaining != null ? `, credit left ${money(d.limit_remaining)}` : '')
                  + (d.usage != null ? `, spent ${money(d.usage)}` : '')));
        } catch (e) { out.push(`OpenRouter: ${e.message}`); }
    }
    const ve = process.env.VENICE_API_KEY;
    if (ve) {
        try {
            const j = await get('https://api.venice.ai/api/v1/api_keys/rate_limits', ve);
            const bal = j.data?.balances || {};
            out.push('Venice: ' + (j._status ? `HTTP ${j._status}`
                : Object.keys(bal).length ? Object.entries(bal).map(([k, v]) => `${k} ${Number(v).toFixed(2)}`).join(', ')
                    : 'balance not shown for this key'));
        } catch (e) { out.push(`Venice: ${e.message}`); }
    }
    const po = process.env.POLLINATIONS_API_KEY;
    if (po) {
        try {
            const j = await get('https://gen.pollinations.ai/account/balance', po);
            const v = j.balance ?? j.data?.balance ?? j.pollen;
            out.push('Pollinations: ' + (j._status ? `HTTP ${j._status}${j._status === 403 ? ' (key lacks balance permission)' : ''}`
                : v != null ? `${Number(v).toFixed(2)} pollen left` : JSON.stringify(j).slice(0, 60)));
        } catch (e) { out.push(`Pollinations: ${e.message}`); }
    }
    return out;
}

module.exports = { providerNotice, guardNotice, adultChat, configured, probeEach, limits, openrouterChat, veniceChat, PROVIDERS, _bench: bench };
