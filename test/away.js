// Owner-away mode: only when no owner nick is in the room; answers mentions of
// the owner; joins in on its own by chance and with a gap; never on a line aimed
// at someone else or right after one of our bots spoke.
const { Away } = require('../away');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const owners = ['vikram', 'vampire'];
c('the owner is "here" under either nick', Away.ownerHere(['riya', 'Vampire'], owners) && Away.ownerHere(['VIKRAM'], owners));
c('…and away when neither is in the room', !Away.ownerHere(['riya', 'pinto'], owners));
c('a mention of the owner is noticed', Away.mentionsOwner('where is vikram?', owners) && Away.mentionsOwner('Vampire kaha hai', owners));
c('…but not a word that merely contains it', !Away.mentionsOwner('vikramaditya movie was good', owners));
c('a line aimed at someone else is theirs', Away.aimedElsewhere('pinto: hi', ['pinto', 'riya'], 'DarkClaw'));
c('…a line aimed at us is not "elsewhere"', !Away.aimedElsewhere('DarkClaw: hi', ['DarkClaw'], 'DarkClaw'));
let t = 1e9; const a = new Away({ now: () => t, rnd: () => 0 });
const base = { ownerHere: false, mentionsOwner: false, aimedElsewhere: false, oursSpokeAgoMs: 1e9 };
c('owner present → never', a.decide({ ...base, ownerHere: true, mentionsOwner: true }) === null);
c('owner away + mention → answers', a.decide({ ...base, mentionsOwner: true }) === 'mention');
t += 30000;
c('…but not every mention (2-minute gap)', a.decide({ ...base, mentionsOwner: true }) === null);
c('owner away → joins in on its own', a.decide(base) === 'free');
t += 60000;
c('…not again a minute later', a.decide(base) === null);
t += 4 * 60000;
c('never on a line aimed at someone else', a.decide({ ...base, aimedElsewhere: true }) === null);
c('never right after one of our bots spoke', a.decide({ ...base, oursSpokeAgoMs: 10000 }) === null);
const shy = new Away({ now: () => 1e9, rnd: () => 0.9 });
c('free will is by chance, not every time the gap allows', shy.decide(base) === null);
console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
