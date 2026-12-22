// She remembers what she judges worth remembering (owner, 2026-12-22).
const { Noticer, parse } = require('../aimemory');
const { Facts } = require('../autofacts');
let fails = 0;
const c = (n, ok, d = '') => { if (!ok) fails++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${ok || !d ? '' : ' — ' + d}`); };
const spoke = new Set(['wolfman', 'Ruchi', 'LiBu']);
const got = parse([
    'wolfman | says his roommate is the funniest person he knows',
    'Ruchi | has been in the room longer than most',
    'Ruchi | hated bitter gourd as a kid, loves it now',
    'Hazel | is moving to pune',                       // did not speak in these lines
    'LiBu | 29, female, from delhi',                   // age: never kept
    'LiBu | her insta is libu_99',                     // socials: never kept
    'random text without a bar',
].join('\n'), spoke);
c('facts about people who spoke are kept', got.some(([n, f]) => n === 'wolfman' && /roommate/.test(f)) && got.filter(([n]) => n === 'ruchi').length === 2, JSON.stringify(got));
c('nothing pinned on someone who did not speak', !got.some(([n]) => n === 'hazel'));
c('age and socials are never kept', !got.some(([n]) => n === 'libu'), JSON.stringify(got));
c('NONE keeps nothing', parse('NONE', spoke).length === 0);
const f = new Facts('');
c('a new note is stored', f.note('ruchi', 'loves bitter gourd now') === true);
c('the same thing again is not', f.note('ruchi', 'loves bitter gourd now') === false && f.note('ruchi', 'she loves bitter gourd now') === false);
c('…and it reaches the reply prompt', /ruchi: loves bitter gourd now/i.test(f.promptLine(['Ruchi'])));
(async () => {
    let t = 1e9, calls = 0;
    const n = new Noticer({ now: () => t, every: 15 * 60000, minLines: 3,
        ask: async (sys, lines) => { calls++; return /wolfman/.test(lines) ? 'wolfman | has an exam on friday' : 'NONE'; } });
    n.hear('wolfman', 'exam on friday ugh'); n.hear('Ruchi', 'good luck');
    c('not before enough lines', !n.due());
    n.hear('wolfman', 'thanks');
    const kept = await n.pass(f);
    c('one pass keeps what the AI noticed', kept.length === 1 && /exam on friday/.test(f.promptLine(['wolfman'])), JSON.stringify(kept));
    for (const x of ['a', 'b', 'c']) n.hear('LiBu', x);
    c('and waits before the next pass', !n.due() && calls === 1);
    t += 16 * 60000;
    c('then goes again', n.due());
    console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
