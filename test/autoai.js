// ,autoai join-in rules (2026-12-22), on real room lines.
const { AutoAi } = require('../autoai');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
let t = 120 * 60000; const a = new AutoAi({ now: () => t, rnd: () => 0 });
const base = { lastOursAt: 0, humanLinesSinceOurs: 5, aimedElsewhere: false };
for (const m of ['i was playing a game with someone but he cant speak english', 'anyone up for a chat?', 'koi hai jo baat kare', 'so bored at work today'])
  c(`joins in: ${m}`, !!a.decide('#b', { ...base, msg: m }));
for (const [m, extra] of [['ok', {}], ['lol', {}], ['hahaha', {}], [',seen vikram', {}], ['.img a cat', {}], ['hi', {}], ['im good', {}],
  ['ridhima what do you think', { aimedElsewhere: true }], ['anyone up for a chat?', { lastOursAt: t - 30000 }],
  ['anyone up for a chat?', { lastOursAt: t - 600000, humanLinesSinceOurs: 1 }]])
  c(`stays out: ${m} ${JSON.stringify(extra)}`, !a.decide('#b', { ...base, msg: m, ...extra }));
const b = new AutoAi({ now: () => t, rnd: () => 0 });
for (let i = 0; i < 20; i++) if (b.decide('#b', { ...base, msg: 'anyone up for a chat?' })) b.joined('#b');
c('never more than 12 an hour in one room', b.rooms.get('#b').joins.length === 12, b.rooms.get('#b').joins.length);
c('a quiet room with people gets an opener', a.wantsOpener('#b', { lastLineAt: t - 9 * 60000, lastWasOurs: false, humans: 4 }));
c('…not if our line was the last one', !a.wantsOpener('#b', { lastLineAt: t - 9 * 60000, lastWasOurs: true, humans: 4 }));
c('…not with only two people', !a.wantsOpener('#b', { lastLineAt: t - 9 * 60000, lastWasOurs: false, humans: 2 }));
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
