// Hosting invites (owner, 2026-12-04): "invite every 5 second till the room is
// talking then only talk or else continue inviting".
const { Host } = require('../host');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
let t = 1_800_000_000_000; const lines = []; const invited = [];
const h = new Host({
    now: () => t, say: () => {}, lines: () => lines, isOurs: (n) => n === 'Emma23', humansIn: () => 3, present: () => [],
    canInvite: () => true, invite: (n, ch) => { invited.push(ch); return [{ target: `p${invited.length}`, chan: ch }]; },
    log: () => {}, ai: null, aiOk: () => false, isMinor: () => false, isMe: (n) => n === 'Emma23',
});
h.on('#batcave');
for (let i = 0; i < 30; i++) { t += 1000; h.inviteStep(); }
c('a quiet room gets one invite every 5 seconds', invited.length >= 5 && invited.length <= 7, String(invited.length));
for (let i = 0; i < 6; i++) lines.push({ at: t, nick: ['meera', 'ruchi'][i % 2], msg: 'hey' });
const n0 = invited.length;
for (let i = 0; i < 30; i++) { t += 1000; h.inviteStep(); }
c('while the room is talking, no invites', invited.length === n0, String(invited.length - n0));
t += 10 * 60000;
for (let i = 0; i < 10; i++) { t += 1000; h.inviteStep(); }
c('when it goes quiet again, inviting resumes', invited.length > n0);
h.pauseInvites(600000, 'test'); const n1 = invited.length;
for (let i = 0; i < 20; i++) { t += 1000; h.inviteStep(); }
c('the server saying slow down pauses invites', invited.length === n1);
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
