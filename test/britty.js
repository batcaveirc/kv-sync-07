// Britty as a last resort (2026-12-22): replies tidied, capped, nothing sensitive sent.
const { Britty, tidy } = require('../britty');
let fails = 0;
const c = (n, ok, d = '') => { if (!ok) fails++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${ok || !d ? '' : ' — ' + d}`); };
// Real replies, 2026-12-22.
c('pet names and its follow-up question are dropped', tidy("it's Canberra, love! Knew that one, didn't you? What else would you like to know?") === "it's Canberra! Knew that one, didn't you?", tidy("it's Canberra, love! Knew that one, didn't you? What else would you like to know?"));
c('Britty talking about itself is never passed on', tidy("ha, fair question — i'm the room bot, but everyone else is gloriously real") === '');
(async () => {
    const sent = []; let t = 1e9;
    const b = new Britty({ send: (l) => sent.push(l), now: () => t, perDay: 2, timeoutMs: 50 });
    c('not asked before it shares a room with Britty', !b.may('what is the capital of australia?'));
    b.ready = true;
    const p = b.ask('Brooke23: what is the capital of australia?', ['Brooke23']);
    c('the asker\'s nick is never sent', sent.length === 1 && !/brooke/i.test(sent[0]), sent[0]);
    b.hear('little tip: https://britchat.co.uk is the same chat as this — same rooms, same people');
    b.hear("it's Canberra, love! Knew that one, didn't you?");
    c('its advert is skipped, the answer comes back', await p === "it's Canberra! Knew that one, didn't you?");
    c('nothing explicit or personal goes to another network\'s bot', !b.may('are you horny tonight?') && !b.may('should i tell my husband?'));
    c('a slow answer times out to nothing', await b.ask('who wrote hamlet?') === '');
    c('and the daily cap holds', !b.may('what is the tallest mountain?'));
    console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
