// What the owner tells her is remembered, linked to her functions, sealed, and
// shown by ,memory (owner, 2026-12-04).
process.env.MEMORY_KEY = 'a'.repeat(64);
const { OwnerMemory, seal, open } = require('../ownermemory');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
(async () => {
    const known = new Set(['ruchi', 'shazzu', 'xyz']);
    const saved = [];
    const m = new OwnerMemory({ isKnown: (w) => known.has(w), save: async (v) => saved.push(v), now: () => 5 });
    c('"remember ruchi likes old songs" is a note about ruchi', m.tell('remember ruchi likes old songs').entry.kind === 'person');
    const v = m.tell('from now on always voice shazzu');
    c('"from now on always voice shazzu" links to her voice function', v.entry.link === 'voice:shazzu' && m.linked('voice').has('shazzu'));
    c('"never talk to xyz" links to ignoring them', m.tell('never talk to xyz').entry.link === 'ignore:xyz');
    c('"be nice to newcomers" is a plain instruction', m.tell('be nice to newcomers').entry.kind === 'rule');
    c('ordinary chat is not an instruction', m.tell('how are you babe') === null);
    const p = m.promptLines(['ruchi']);
    c('her prompt gets every instruction and the notes on who is in the line', /be nice to newcomers/.test(p) && /old songs/.test(p));
    c('…but not notes on people who are not', !/old songs/.test(m.promptLines(['zed'])));
    c(',memory summarises it', /Memory: 3 instructions, 1 note/.test(m.summary()[0]), m.summary()[0]);
    await m.flush();
    c('it is saved SEALED, never readable in the public logs', saved.length === 1 && saved[0].startsWith('encz:') && !/ruchi/.test(saved[0]));
    // 2026-12-22: compressed before sealing — a 38.7 KB list sealed past GitHub's 48 KB
    // variable limit and was refused. An older uncompressed 'enc:' value still opens.
    { const { seal: sl, open: op } = require('../ownermemory'); const big = JSON.stringify(Array.from({ length: 400 }, (_, i) => ({ n: 'nick' + i, h: 'x.y.' + i + '.ip', by: 'Brooke98', at: 1796333072468 + i })));
      c('a large list seals well under the 48 KB limit and reads back', sl(big).length < 48000 && op(sl(big)) === big, String(sl(big).length)); }
    const back = new OwnerMemory({ load: () => saved[0], isKnown: (w) => known.has(w) });
    c('after a restart it is all still there', back.entries.length === 4 && back.linked('voice').has('shazzu'));
    c('"forget ruchi" forgets her', /forgot 1/.test(back.tell('forget ruchi').reply) && !/old songs/.test(back.promptLines(['ruchi'])));
    c('an old plain value is still read (migration)', open('[1,2]') === '[1,2]' && open(seal('hello')) === 'hello');
    delete process.env.MEMORY_KEY;
    const nokey = new OwnerMemory({ save: async () => {} });
    nokey.tell('from now on be sweet');
    c('without a key nothing is saved in plain text', (await nokey.flush()).ok === false);
    console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
})();
