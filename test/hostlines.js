// Host lines must not sound like the same bot twice (owner, 2026-11-29).
const { Lines } = require('../hostlines');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const L = new Lines();
const welcomes = Array.from({ length: 40 }, (_, i) => L.welcome(`new${i % 3}`, 'megha'));
const pairs = Array.from({ length: 40 }, () => L.pair('megha', 'pinto'));
// CHANGED ON PURPOSE 2026-12-04: welcomes are a short hello to the newcomer only
// ("welcome in, sit with X for a bit" was the commonest bot line; 1 in 10 answered).
c('no welcome repeats the one before it', welcomes.every((w, i) => i === 0 || w !== welcomes[i - 1]), welcomes.slice(0, 3).join(' | '));
c('40 openers in a row, no two identical', new Set(pairs).size === 40);
const L2 = new Lines(); const qs = Array.from({ length: 30 }, () => L2.question());
c('no question repeats within 30', new Set(qs).size === 30);
c('a welcome names the newcomer and nobody else', /new0/.test(welcomes[0]) && !/megha/.test(welcomes[0]), welcomes[0]);
c('with nobody else here it still greets them by name', /riya/.test(new Lines().welcome('riya', '')));
// CHANGED ON PURPOSE 2026-12-04: one person, one question — never two strangers paired.
c('every opener names one person, never two', pairs.every((l) => /megha/.test(l) && !/pinto/.test(l)));
console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
