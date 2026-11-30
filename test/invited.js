// Invitations survive a restart and a reconnect under another nick (owner,
// 2026-11-30: an invited subNchubby_f35 was not voiced; "the disconnected user
// ... should get voice ... after a reconnect too if invited by bots").
const { InvitedList, MAX_AGE_MS } = require('../invited');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
(async () => {
    let t = 1_000_000;
    const saved = [];
    const a = new InvitedList({ now: () => t, save: async (j) => saved.push(j) });
    a.note('subNchubby_f35', 'Vesper94');
    c('an invitation counts by nick', a.has('SubNChubby_F35'));
    a.arrived('subNchubby_f35', 'webchat@ab12.cd34.4900.2401.IP');
    c('a reconnect under a changed nick matches by host', a.has('subNchubby_f35_', 'webchat@ab12.cd34.4900.2401.IP'));
    c('a stranger on another host does not', !a.has('cloudy', 'webchat@zz.yy.77.IP'));
    await a.flush();
    c('it is saved', saved.length === 1);

    // The bot restarts: a new list loads what was saved.
    const b = new InvitedList({ now: () => t, load: () => saved[0] });
    c('after a restart the invitation is still there', b.has('subNchubby_f35') && b.has('Guest42', 'x@ab12.cd34.4900.2401.IP'));

    t += MAX_AGE_MS + 1;
    const old = new InvitedList({ now: () => t, load: () => saved[0] });
    c('invitations expire after 30 days', !old.has('subNchubby_f35') && old.size === 0);

    const v = new InvitedList({ now: () => 5 });
    v.note('plain', 'Natalie86');
    v.note('modpick', 'Vikram', true);
    c('an invitation is not a moderator vouch', !v.vouched('plain') && v.has('plain'));
    c('a moderator vouch is', v.vouched('modpick'));
    v.note('modpick', 'Vesper94');
    c('a later plain invite does not erase the vouch', v.vouched('modpick'));
    const bad = new InvitedList({ load: () => 'not json', log: () => {} });
    c('a corrupt saved value does not crash the bot', bad.size === 0);
    c('nothing is written when nothing changed', (await b.flush()).skipped === true);
    console.log(f ? `\n${f} FAILED` : '\nALL PASS');
    process.exit(f ? 1 : 0);
})();
