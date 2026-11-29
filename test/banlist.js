// The bot-kept ban list: plain masks only, matched on join, removable by
// nick or mask (!!trust add), saved as a private GitHub variable.
const { BanList, githubSaver, isPlainMask } = require('../banlist');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
(async () => {
    c('a plain nick!user@host mask is accepted', isPlainMask('*!*@abc.def.IP'));
    c('a ban-redirect stays in the channel (it routes regulars)', !isPlainMask('R:riya#🅱🅰🆃🅲🅰🆅🅴') && !isPlainMask('*!*@x#room'));
    c('an extban stays in the channel', !isPlainMask('m:*!*@x') && !isPlainMask('R:account'));
    const b = new BanList({ load: () => '[{"m":"*!*@old.host","r":"spam"}]' });
    c('the saved list is loaded at start', b.size === 1 && b.has('*!*@OLD.host'));
    b.add('*!*@abc.def.IP', 'abuse', 'Vikram'); b.add('troll!*@*', 'flood');
    c('a duplicate is not added twice', b.add('*!*@abc.def.ip') === false && b.size === 3);
    c('a matching joiner is found by host', b.matches('newnick', 'u@abc.def.IP')?.m === '*!*@abc.def.IP');
    c('…or by nick', b.matches('Troll', 'x@y')?.m === 'troll!*@*');
    c('an innocent joiner is not', b.matches('riya', 'r@clean.host') === null);
    const gone = b.remove('newnick', () => 'u@abc.def.IP');
    c('!!trust add <nick> removes the entry that matches them', gone.includes('*!*@abc.def.IP') && b.size === 2, String(gone));
    c('…and by exact mask', b.remove('troll!*@*').length === 1 && b.size === 1);
    const saved = [];
    const b2 = new BanList({ save: async (j) => saved.push(j) });
    b2.add('*!*@x.y'); const r = await b2.flush();
    c('changes are saved', r.ok && JSON.parse(saved[0])[0].m === '*!*@x.y');
    c('nothing is written when nothing changed', (await b2.flush()).skipped === true && saved.length === 1);
    const calls = [];
    const save = githubSaver({ token: 't', repo: 'o/r', fetchFn: async (u, o) => { calls.push([o.method, u]); return { ok: false, status: 403 }; } });
    try { await save('[]'); c('403 throws', false); } catch (e) { c('a token without permission is reported plainly', /lacks permission/.test(e.message)); }
    calls.length = 0;
    const save2 = githubSaver({ token: 't', repo: 'o/r', fetchFn: async (u, o) => { calls.push([o.method, u]); return o.method === 'PATCH' ? { ok: false, status: 404 } : { ok: true, status: 201 }; } });
    await save2('[]');
    c('a missing variable is created', calls[1][0] === 'POST' && /actions\/variables$/.test(calls[1][1]));
    try { await githubSaver({ token: '', repo: 'o/r' })('[]'); c('no token throws', false); } catch (e) { c('no GH_PAT is reported, not silent', /no GH_PAT/.test(e.message)); }
    console.log(f ? `\n${f} FAILED` : '\nALL PASS');
    process.exit(f ? 1 : 0);
})();
