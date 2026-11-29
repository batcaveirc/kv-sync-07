// A nick advertising an age under 18 is never invited — including when the age
// is glued to a name ("nitika13f", invited live on 2026-11-29).
const { Recruiter } = require('../recruit');
const r = new Recruiter({ nick: 'x', send() {}, say() {} }, { membersOf: () => [], prefixOf: () => '', homeChannel: '#h' });
let f = 0;
const c = (n, ok) => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}`); };
for (const n of ['nitika13f', 'priya16f', 'sana15yo', 'neha17m', 'f16', '16f', '_f_15'])
    c(`never invites ${n}`, r.unwelcome(n) === 'underage');
for (const n of ['Megha18f', 'sani24F', 'priya26', 'Neha_143', 'Aanchal36fTWINSdelhi', 'deepti_29f'])
    c(`still invites ${n} (adult or not an age)`, r.unwelcome(n) !== 'underage');
console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
