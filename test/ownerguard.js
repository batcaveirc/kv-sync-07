// The owner is defended against hostile remarks with no insult word (owner,
// 2026-12-04: "protect owner vikram and vampire from everything ... reply to
// attackers who attack or comment on vikram or vampire").
const { OwnerGuard } = require('../ownerguard');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
(async () => {
    let t = 1_800_000_000_000; let asked = 0;
    const g = new OwnerGuard({ names: ['vikram', 'vampire'], now: () => t,
        ask: async (p) => { asked++; return /boring|nobody likes/.test(p)
            ? '{"hostile":true,"reply":"meera, he is my guy - get your own personality first"}' : '{"hostile":false,"reply":""}'; } });
    c('a line naming him is noticed', g.mentions('vikram is so boring'));
    c('"vikramaditya" is not him', !g.mentions('vikramaditya was a king'));
    c('a hostile remark gets a defending reply', /my guy/.test(await g.answer('meera', 'vikram is so boring, nobody likes him')));
    t += 5 * 60000;
    c('friendly talk about him gets nothing', (await g.answer('ruchi', 'where is vikram today')) === '');
    const before = asked;
    c('one check per speaker per 2 minutes', (await g.answer('ruchi', 'vikram is so boring')) === '' && asked === before);
    c('a line not about him costs nothing', (await g.answer('zed', 'hello everyone')) === '' && asked === before);
    const capped = new OwnerGuard({ names: ['vikram'], now: () => t, opts: { perHour: 2 }, ask: async () => '{"hostile":false}' });
    for (let i = 0; i < 5; i++) await capped.answer(`p${i}`, 'vikram lol');
    c('at most perHour checks an hour', capped.calls.length === 2, String(capped.calls.length));
    const broken = new OwnerGuard({ names: ['vikram'], now: () => t, ask: async () => 'not json' });
    c('a broken AI answer never throws or posts', (await broken.answer('x', 'vikram sucks')) === '');
    console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
})();
