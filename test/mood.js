// Her mood (owner, 2026-11-30: "keep the host mode off ... turn it on randomly
// ... become a real human like bot ... give it free will"). Driven with a fake
// clock over a simulated week of minutes.
const { Mood } = require('../mood');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const MIN = 60000;
let t = 0;
let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const m = new Mood({ now: () => t, rand });
c('hosting starts OFF', m.hosting === false);

let on = 0, spells = 0, longest = 0, cur = 0, firstOn = -1;
const levels = {};
for (let i = 0; i < 7 * 24 * 60; i++) {
    t = i * MIN;
    const flip = m.tick();
    if (flip === 'on') { spells++; cur = 0; if (firstOn < 0) firstOn = i; }
    if (m.hosting) { on++; cur++; longest = Math.max(longest, cur); }
    levels[m.level] = (levels[m.level] || 0) + 1;
}
const share = on / (7 * 24 * 60);
c(`she hosts some of the time, not most (${(share * 100).toFixed(0)}% of a week)`, share > 0.03 && share < 0.35);
c(`in separate spells (${spells} in a week)`, spells >= 5);
c(`no spell runs past an hour (longest ${longest}m)`, longest <= 61);
c('every chat mood comes up', levels.quiet > 0 && levels.normal > 0 && levels.chatty > 0, JSON.stringify(levels));

const q = new Mood({ now: () => 0, rand: () => 0.01 });
q.level = 'quiet';
c('quiet: a passing mention may go unanswered', q.letPass({}));
c('never an owner', !q.letPass({ owner: true }));
c('never a question', !q.letPass({ question: true }));
c('quiet scales unprompted lines down', q.chatScale() < 1);
q.level = 'chatty';
c('chatty never lets small talk pass', !q.letPass({}));

let tm = 0;
const h = new Mood({ now: () => tm, rand: () => 0 });   // would always want to host
h.manual(false);
tm = 60 * MIN;
c('an owner\'s ,host off holds — the mood does not switch it back on', h.tick() === '' && !h.hosting);
tm = 3 * 60 * MIN + 1;
c('after three hours the mood decides again', h.tick() === 'on');
console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
