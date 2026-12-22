// From the #batcave Discord record, 5–20 Dec (2026-12-22 pass).
const { talkBlock, ASKS_BOT } = require('../leakguard');
let fails = 0;
const c = (name, ok, d = '') => { if (!ok) fails++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}${ok || !d ? '' : ' — ' + d}`); };
// Asked straight out, she may own it; unprompted, never.
c('a real bot question is recognised', ['Chloe26: are you bot?', 'Sophie85 is bot?', 'Natalie69 is a bot ?', 'kya tum bot ho', 'bot hai kya natalie'].every((t) => ASKS_BOT.test(t)));
c('talk ABOUT bots is not a question to her', !['Vikram your bot is annoying', 'i keep the bot as my jaan', 'holly81 holly mollie, I am not keen to talk to a bot'].some((t) => ASKS_BOT.test(t)));
c('owning it right after being asked goes through', talkBlock("yeah, i'm vikram's room bot 😌", { askedBot: true }) === '');
c('…but never unprompted', talkBlock("just a bot trying to play matchmaker lol") === 'calls herself a bot');
// Quiet mood no longer swallows small talk aimed at her outside a quiet spell.
const { Mood } = require('../mood');
const m = new Mood({ rand: () => 0.05 }); m.level = 'normal';
c('normal mood never lets a mention pass', m.letPass({}) === false);
const q = new Mood({ rand: () => 0.2 }); q.level = 'quiet';
c('a quiet spell lets at most 1 in 10 pass', q.letPass({}) === false);
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
