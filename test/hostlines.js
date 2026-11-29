// Host lines must not sound like the same bot twice (owner, 2026-11-29).
const { Lines } = require('../hostlines');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const L = new Lines();
const welcomes = Array.from({ length: 40 }, (_, i) => L.welcome(`new${i % 3}`, 'megha'));
const pairs = Array.from({ length: 40 }, () => L.pair('megha', 'pinto'));
c('40 welcomes in a row, no two identical', new Set(welcomes).size === 40, welcomes.slice(0, 3).join(' | '));
c('40 openers in a row, no two identical', new Set(pairs).size === 40);
const L2 = new Lines(); const qs = Array.from({ length: 30 }, () => L2.question());
c('no question repeats within 30', new Set(qs).size === 30);
c('a welcome names the newcomer AND hands them to someone', /new0/.test(welcomes[0]) && /megha/.test(welcomes[0]), welcomes[0]);
c('with nobody else here it still greets them by name', /riya/.test(new Lines().welcome('riya', '')));
c('every opener names both people', pairs.every((l) => /megha/.test(l) && /pinto/.test(l)));
console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
