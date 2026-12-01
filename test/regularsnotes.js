// She already knows the regulars (regulars.js): by nick and by the same name
// with other digits; nothing for strangers; broken notes never break a reply.
process.env.USER_NOTES = JSON.stringify({ maverickspirit: 'mixes English and Hinglish; very short lines', vikram: 'types in lowercase' });
const r = require('../regulars');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
c('a regular is known', /lowercase/.test(r.promptLine('Vikram')));
c('…under a changed number too (MaverickSpirit90)', /very short lines/.test(r.promptLine('MaverickSpirit90')));
c('a stranger gets nothing', r.promptLine('newguy123') === '');
c('the prompt says not to recite it', /never recite/.test(r.promptLine('vikram')));
process.env.USER_NOTES = 'not json'; r._reset();
c('broken notes never break a reply', r.promptLine('vikram') === '');
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
