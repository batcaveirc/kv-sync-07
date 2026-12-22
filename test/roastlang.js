// Clapbacks roast the attacker in their own language and tone, never cast the
// person defended as a victim (owner, 2026-12-22).
const { Clapback } = require('../clapback');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
let clock = 0; const mk = () => new Clapback({ random: Math.random, now: () => (clock += 1e7) });
const isProtected = (n) => n === 'vikram';
const victim = /punching|leave .* alone|back off|not your|how dare|one of mine|has friends/i;
for (let i = 0; i < 40; i++) {
  const en = mk().check('vikram is a stupid clown', 'rohit', { nsfw: true, isProtected });
  const hi = mk().check('vikram chutiya hai bhai sach mein', 'rohit', { nsfw: true, isProtected });
  if (!en || !hi) { c('a hit', false, JSON.stringify({ en, hi })); break; }
  if (victim.test(en.line) || victim.test(hi.line)) { c('never victim framing', false, en.line + ' | ' + hi.line); break; }
  if (require('../lang').isHindi(en.line)) { c('English attack, English roast', false, en.line); break; }
  if (!require('../lang').isHindi(hi.line)) { c('Hinglish attack, Hinglish roast', false, hi.line); break; }
  if (!/\brohit\b/i.test(en.line) || !/\brohit\b/i.test(hi.line)) { c('aimed at the attacker by name', false, en.line + ' | ' + hi.line); break; }
}
c('40 rounds: English roast for English, Hinglish for Hinglish, attacker named, no victim framing', f === 0);
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
