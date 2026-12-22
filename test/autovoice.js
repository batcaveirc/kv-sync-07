// Auto voice: a witty clip to someone talking — rare, never at owners/bots/
// minors/absentees, never on top of our own bots (owner, 2026-11-29).
const { AutoVoice } = require('../autovoice');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
let t = 1_800_000_000_000;
const mk = () => new AutoVoice({ now: () => t, rnd: () => 0 });
const skip = (n) => /^(vikram|darkclaw|female14)$/i.test(n);

let a = mk(); a.note('megha', 'hi'); t += 1000;
c('one person talking is not enough', a.pick(skip) === null);
a.note('pinto', 'yo megha'); t += 70000;
const p = a.pick(skip);
c('two people talking: someone gets one', p && ['megha', 'pinto'].includes(p.nick), JSON.stringify(p));
c('…with what they said, for the joke', p && p.said.length > 0);
a.sentTo(p.nick); t += 10 * 60000; a.note('megha', 'x'); a.note('pinto', 'y');
c('not again within the gap', a.pick(skip) === null);
// 2026-12-05: the gap went from 75 to 120 minutes.
t += 120 * 60000; a.note('megha', 'x'); a.note('pinto', 'y'); t += 61000;
const q = a.pick(skip);
// 2026-12-22: one unasked clip a day, not four — an unasked clip mid-chat was the
// tell people pointed at. A second one the same day is refused...
c('one unasked clip a day: no second one after the gap', q === null, JSON.stringify(q));
// ...and with the daily cap raised, the old rule still holds.
process.env.AUTOVOICE_PER_DAY = '2';
let a2 = mk(); a2.note('megha', 'hi'); a2.note('pinto', 'yo megha'); t += 70000;
const p2 = a2.pick(skip); a2.sentTo(p2.nick);
t += 121 * 60000; a2.note('megha', 'x'); a2.note('pinto', 'y'); t += 61000;
const q2 = a2.pick(skip);
c('after the gap, and never the same person twice running', q2 && q2.nick !== p2.nick, JSON.stringify(q2));
delete process.env.AUTOVOICE_PER_DAY;

a = mk(); a.note('Vikram', 'hi'); a.note('female14', 'hey'); a.note('megha', 'sup'); t += 61000;
c('never the owner or a minor-looking nick', (a.pick(skip) || {}).nick === 'megha');
a = mk(); a.note('megha', 'a'); a.note('pinto', 'b'); a.note('DarkClaw', 'hello all', true);
c('not right after one of our bots spoke', a.pick(skip) === null);
a = mk(); a.note('megha', 'a'); a.note('Nyx64', '🔊 megha https://x', true); t += 5 * 60000; a.note('pinto', 'b');
c("not while the other bot's clip is fresh", a.pick(skip) === null);
process.env.AUTOVOICE = 'off';
a = mk(); a.note('megha', 'a'); a.note('pinto', 'b'); t += 61000;
c('AUTOVOICE=off turns it off', a.pick(skip) === null);
delete process.env.AUTOVOICE;
c('the canned line names them', /megha/.test(mk().canned('megha')));
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
