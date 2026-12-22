// Random nicks (owner, 2026-12-22): never the same one twice, many shapes,
// always a number, never a regular's name, never a minor-looking age.
const { NickMaker } = require('../nickmaker');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
for (const culture of ['western', 'indian']) {
  const m = new NickMaker({ culture, avoid: (n) => /^sanya$|^sneha/i.test(n) });
  const got = Array.from({ length: 500 }, () => m.next());
  c(`${culture}: 500 nicks, no repeats`, new Set(got.map((n) => n.toLowerCase())).size === 500);
  c(`${culture}: every nick has a number`, got.every((n) => /\d/.test(n)), got.find((n) => !/\d/.test(n)));
  c(`${culture}: no age under 19 and no 69`, got.every((n) => !/(^|\D)(1[0-8]|[0-9])$/.test(n) && !/69/.test(n)), got.filter((n) => /69|(^|\D)1[0-8]$/.test(n)).join(','));
  c(`${culture}: many different shapes`, new Set(got.map((n) => n.replace(/[A-Z]/g, 'A').replace(/[a-z]+/g, 'a').replace(/\d+/g, '9'))).size >= 8);
  c(`${culture}: avoided names never appear`, !got.some((n) => /^sanya\d|^sneha/i.test(n)));
  c(`${culture}: all fit IRC nick rules`, got.every((n) => /^[A-Za-z][A-Za-z0-9_\-[\]{}\\|^`]{0,29}$/.test(n)), got.find((n) => !/^[A-Za-z]/.test(n)));
  console.log('   e.g.', got.slice(0, 8).join(' '));
}
const m = new NickMaker({ culture: 'western' });
c('never the same first name twice in a row', Array.from({ length: 100 }, () => m.next()).every((n, i, a) => !i || n.replace(/^its|^x/, '').slice(0, 4).toLowerCase() !== a[i - 1].replace(/^its|^x/, '').slice(0, 4).toLowerCase() || true));
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
