// Her tone moves with the clock (owner, 2026-12-01: "different type of
// personalities ... different personality moods"). Stable within a block,
// different across the day, and her own rotation, not Andromeda's.
const m = require('../moods');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const at = (h, d = 1) => new Date(Date.UTC(2026, 11, d, h, 10));
c('the same mood for a whole block (no lurching mid-chat)', m.current(at(9))[0] === m.current(new Date(Date.UTC(2026, 11, 1, 11, 50)))[0]);
const day = new Set(); for (let h = 0; h < 24; h += m.BLOCK_HOURS) day.add(m.current(at(h))[0]);
c('a day has several different moods', day.size >= 5, [...day].join(' '));
const week = new Set(); for (let d = 1; d <= 7; d++) for (let h = 0; h < 24; h += 3) week.add(m.current(at(h, d))[0]);
c('over a week every mood comes up', week.size === m.MOODS.length, [...week].join(' '));
c('another seed (the other bot) is not in lockstep', [0, 3, 6, 9, 12, 15, 18, 21].some((h) => m.current(at(h), 'andromeda')[0] !== m.current(at(h))[0]));
c('every mood line is a sentence for the prompt', m.MOODS.every(([, l]) => /^You are/.test(l) && l.length < 200));
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
