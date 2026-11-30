// The bot-kept ban list: plain masks only, matched on join, removable by
// nick or mask (,trust add), saved as a private GitHub variable.
const { BanList, githubSaver, isPlainMask, isRangeMask } = require('../banlist');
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
    c(',trust add <nick> removes the entry that matches them', gone.includes('*!*@abc.def.IP') && b.size === 2, String(gone));
    c('…and by exact mask', b.remove('troll!*@*').length === 1 && b.size === 1);
    // Owner 2026-11-30: "*.40e0.2409.IP ... hardban ip for full network of some
    // area ... dont want hardbans saved on github". Real masks from the live list.
    for (const m of ['*!*@*.40e0.2409.IP', '*!*@*jp*', '*!*84cv.40e0.2409.IP@*', '*!*@*sd8c.84cv.40e0.2409.IP*', '*!*@*linodeusercontent*'])
        c(`area-wide ${m} is a range ban`, isRangeMask(m));
    for (const m of ['*!*@hg7ih7.grbb.5pfq.40e0.2409.IP', 'troll!*@*', '*!webchat@bc7k6v.3hna.t9da.40e0.2409.IP', 'bad*!*@*'])
        c(`one person's ${m} is not`, !isRangeMask(m));
    const rs = [];
    const br = new BanList({ load: () => JSON.stringify([{ m: '*!*@*.40e0.2409.IP' }, { m: '*!*@one.40e0.2409.IP' }, { m: '*!*@*jp*' }]),
        save: async (j) => rs.push(j) });
    c('range bans are dropped at load', br.size === 1 && br.droppedRanges.length === 2, JSON.stringify(br.entries));
    c('a Jio-range arrival is no longer kicked', br.matches('someone', 'webchat@zz11.aa22.bb33.40e0.2409.IP') === null);
    c('…the single host still is', br.matches('x', 'w@one.40e0.2409.IP')?.m === '*!*@one.40e0.2409.IP');
    await br.flush();
    c('…and GitHub is rewritten without them', rs.length === 1 && !/\*\.40e0|jp/.test(rs[0]), rs[0]);
    c('a range ban cannot be added', br.add('*!*@*.4090.2409.IP') === false && br.size === 1);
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
