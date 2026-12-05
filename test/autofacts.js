// Small things people say about themselves (owner, 2026-12-05). Real room lines,
// both directions — the same set as Andromeda's test_autofacts.py.
const { extract, Facts } = require('../autofacts');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const P = ['Lauren33', 'Johnny', 'Vikram', 'emma34'];
for (const [l, w] of Object.entries({ 'Chicha main Pakistan se hu': 'from pakistan', 'im from pune lol': 'from pune',
    'i love biryani and chai': 'likes biryani', 'i am a nurse': 'works as a nurse', 'my favourite song is tum hi ho': 'favourite song is tum hi ho' })) {
    c(`kept: ${l}`, extract(l, P).includes(w), JSON.stringify(extract(l, P)));
}
for (const l of ['I like Lauren better', 'i love you emma34', 'Vikram ne I love Johnny ka tatto bhi banwa diya hai',
    'as i am from IT background ,, may be', 'I love bdsm', 'i like how you add dots', 'i am 25 and from delhi', 'i love sex']) {
    c(`never: ${l}`, extract(l, P).length === 0, JSON.stringify(extract(l, P)));
}
const x = new Facts(); x.hear('ruchi', 'im from pune'); x.hear('ruchi', 'i live in mumbai');
c('a newer home replaces the old one', JSON.stringify(x.people.get('ruchi')) === '["from mumbai"]');
c('it survives a restart', new Facts(x.dumps()).people.get('ruchi')[0] === 'from mumbai');
c('her prompt hears it only for the people in the line', /mumbai/.test(x.promptLine(['Ruchi'])) && x.promptLine(['zed']) === '');
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
