// ,img / ,speak (owner, 2026-11-29): Cloudflare picture or Groq voice,
// uploaded to Litterbox and posted as a link; minors never; limits hold.
const M = require('../media');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
(async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = 'acct'; process.env.CLOUDFLARE_API_TOKEN = 'cf'; process.env.GROQ_API_KEY = 'gq';
    const calls = [];
    const fake = async (url, o = {}) => {
        calls.push({ url, o });
        if (url.includes('cloudflare.com')) return { ok: true, status: 200, json: async () => ({ result: { image: Buffer.from('JPEGDATA').toString('base64') }, success: true }) };
        if (url.includes('groq.com')) return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array(500).buffer };
        if (url.includes('litterbox')) return { ok: true, status: 200, text: async () => 'https://litter.catbox.moe/abc123.jpg\n' };
        return { ok: false, status: 404 };
    };
    const url = await M.image('a bat flying over Mumbai at night', fake);
    c('a picture comes back as a link', url === 'https://litter.catbox.moe/abc123.jpg', url);
    c('…from Cloudflare FLUX on the owner\'s account', /accounts\/acct\/ai\/run\/@cf\/black-forest-labs\/flux-1-schnell/.test(calls[0].url) && calls[0].o.headers.Authorization === 'Bearer cf');
    // CHANGED ON PURPOSE 2026-12-01: the room's own file service is tried first
    // (the web chat shows the picture in place); here it refuses, so the public
    // host takes it.
    c('…the room\'s file service is tried first', calls[1].url.includes('kiwiirc'));
    const lb = calls.find((x) => x.url.includes('litterbox'));
    c('…and when it refuses, uploaded for 72 hours', lb && lb.o.body.get('time') === '72h');
    calls.length = 0;
    await M.voice('hello room', fake);
    const vb = JSON.parse(calls[0].o.body);
    c('a voice clip uses Groq\'s Orpheus voice', /audio\/speech/.test(calls[0].url) && vb.model === 'canopylabs/orpheus-v1-english' && vb.input === 'hello room');
    delete process.env.CLOUDFLARE_API_TOKEN;
    try { await M.image('x', fake); c('no key throws', false); } catch (e) { c('without the Cloudflare key it says so plainly', e.setup === true); }
    process.env.CLOUDFLARE_API_TOKEN = 'cf';
    try { await M.image('x', async () => ({ ok: false, status: 429 })); c('429 throws', false); } catch (e) { c('a Cloudflare refusal is reported, not posted', e.status === 429); }
    c('never anything sexual with a minor — in any room', M.refuse('nude teen girl', true) !== '' && M.refuse('sexy schoolgirl', true) !== '');
    c('explicit pictures only in an adult room', M.refuse('nude woman on a beach', false) !== '' && M.refuse('nude woman on a beach', true) === '');
    c('an ordinary picture is fine anywhere', M.refuse('a cat wearing sunglasses', false) === '');
    c('a kid in an ordinary picture is fine', M.refuse('a kid flying a kite', false) === '');
    let t = 0; const L = new M.Limiter(() => t);
    const r = [1, 2, 3, 4].map(() => L.ok('img', 'riya', 3, 40));
    c('3 pictures an hour per person, then a polite no', r.slice(0, 3).every((x) => x === '') && /your 3/.test(r[3]), JSON.stringify(r));
    t += 3700000;
    c('…and again after the hour', L.ok('img', 'riya', 3, 40) === '');
    const L2 = new M.Limiter(() => 0);
    for (let i = 0; i < 40; i++) L2.ok('img', `p${i}`, 3, 40);
    c('the room stops at 40 pictures a day', /today's free pictures/.test(L2.ok('img', 'late', 3, 40)));
    console.log(f ? `\n${f} FAILED` : '\nALL PASS');
    process.exit(f ? 1 : 0);
})();
