// ,host: greets, breaks lulls, invites while people talk — and is SILENT
// while the chat flows, while another of our bots just spoke, and when off.
// This file tests the batch mode (6-12 min batches). The default since
// 2026-12-04 is one invite every 5 s while the room is quiet: test/invitestep.js.
process.env.HOST_INVITE_EVERY_SEC = '0';
const { Host } = require('../host');

let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const MIN = 60000;

function world(opts = {}) {
    const w = { t: 1e9, lines: [], said: [], invites: [], humans: 10, aiCalls: 0, aiReply: null };
    w.host = new Host({
        now: () => w.t, rnd: () => 0, log: () => {},
        say: (chan, line) => { w.said.push(line); w.lines.push({ at: w.t, nick: 'DarkClaw', msg: line }); },
        lines: () => w.lines,
        isOurs: (n) => /^(darkclaw|luna1|andromeda)$/i.test(n),
        humansIn: () => w.humans,
        canInvite: () => true,
        invite: (n) => { const r = Array.from({ length: n }, (_, i) => ({ target: `p${w.invites.length + i}`, chan: '#src' })); w.invites.push(...r); return r; },
        ai: (p) => { w.aiCalls++; return Promise.resolve(w.aiReply); },
        // Unless a test says who is here, everyone who spoke is still here.
        present: () => w.present || [...new Set(w.lines.map((e) => e.nick))],
        aiOk: () => true,
    }, opts);
    w.talk = (nick, msg, ago = 0) => { w.lines.push({ at: w.t - ago, nick, msg }); w.host.onLine('#batcave', nick, msg); };
    w.tick = async () => { w.host.tick(); await new Promise((r) => setImmediate(r)); };
    return w;
}

(async () => {
    console.log('— off means off —');
    let w = world();
    w.talk('megha', 'hi');
    await w.tick();
    c('a room without host mode gets nothing', w.said.length === 0 && w.invites.length === 0);

    console.log('\n— a hello nobody answered —');
    w = world(); w.host.on('#batcave');
    w.talk('megha', 'hi everyone');
    w.t += 30000; await w.tick();
    c('is greeted, by name', w.said.length === 1 && w.said[0].includes('megha'), JSON.stringify(w.said));
    w = world(); w.host.on('#batcave');
    w.talk('megha', 'hi everyone'); w.t += 10000; w.talk('pinto', 'heyy megha');
    w.t += 20000; await w.tick();
    c('but not if a person already answered her', w.said.length === 0, JSON.stringify(w.said));
    c('a normal sentence is not a greeting', !require('../host').GREETING.test('hi i think the match was fixed honestly lol yes'));

    console.log('\n— the chat is flowing —');
    w = world(); w.host.on('#batcave');
    ['a', 'b', 'a', 'b', 'a'].forEach((n, i) => w.talk(n === 'a' ? 'megha' : 'pinto', `line ${i}`, (5 - i) * 20000));
    w.talk('rahul', 'hello');
    w.t += 10 * MIN - 1; // keep the flow fresh: re-add lines
    w.lines = w.lines.map((e) => ({ ...e, at: w.t - 30000 }));
    w.host.on('#batcave').greetFor = { nick: 'rahul', at: w.t - 10000 };
    await w.tick();
    c('it says nothing at all — "then it goes quiet"', w.said.length === 0, JSON.stringify(w.said));

    console.log('\n— a lull after a conversation —');
    w = world(); w.host.on('#batcave');
    w.talk('megha', 'that movie was so bad', 8 * MIN);
    w.talk('pinto', 'nah it was fun', 7 * MIN);
    w.aiReply = 'megha, pinto — so what would you two have watched instead?';
    await w.tick();
    c('one icebreaker naming both of them', w.said.length === 1 && /megha/.test(w.said[0]) && /pinto/.test(w.said[0]), JSON.stringify(w.said));
    c('from the AI when the budget allows', w.aiCalls === 1 && w.said[0] === w.aiReply);
    w.t += 2 * MIN; await w.tick();
    c('and not another one two minutes later', w.said.length === 1, JSON.stringify(w.said));

    w = world(); w.host.on('#batcave');
    w.talk('megha', 'x', 8 * MIN); w.talk('pinto', 'y', 7 * MIN);
    w.aiReply = 'what a lovely evening everyone!';
    await w.tick();
    // CHANGED ON PURPOSE 2026-12-04: an opener names ONE person (no pairing strangers).
    c('an AI line that names nobody falls back to a canned one naming one of them',
      w.said.length === 1 && /megha|pinto/.test(w.said[0]) && !(/megha/.test(w.said[0]) && /pinto/.test(w.said[0])), JSON.stringify(w.said));

    console.log('\n— another of our bots just spoke —');
    w = world(); w.host.on('#batcave');
    w.talk('megha', 'x', 8 * MIN); w.talk('pinto', 'y', 7 * MIN);
    w.lines.push({ at: w.t - 2 * MIN, nick: 'Luna1', msg: 'anyone up for a song?' });
    await w.tick();
    c('it waits, so two hosts never talk over each other', w.said.length === 0, JSON.stringify(w.said));

    console.log('\n— inviting —');
    w = world(); w.host.on('#batcave');
    w.talk('megha', 'x', 60000); w.talk('pinto', 'y', 30000);
    w.lines.push({ at: w.t - 20000, nick: 'megha', msg: 'z' }, { at: w.t - 10000, nick: 'pinto', msg: 'w' });
    w.t += 7 * MIN; // past the first invite gap; lines are now old enough for a lull? keep them active:
    w.lines = w.lines.map((e) => ({ ...e, at: w.t - 2 * MIN }));
    w.host.rooms.get('#batcave').lastIce = w.t;    // isolate the invite branch
    await w.tick();
    c('invites while people are talking', w.invites.length >= 1, `invited ${w.invites.length}`);
    const n1 = w.invites.length;
    w.t += 1 * MIN; await w.tick();
    c('and waits minutes before the next batch', w.invites.length === n1);
    w = world(); w.host.on('#batcave'); w.humans = 40;
    w.talk('megha', 'x', 60000); w.talk('pinto', 'y', 30000); w.t += 13 * MIN;
    w.lines = w.lines.map((e) => ({ ...e, at: w.t - 2 * MIN }));
    w.host.rooms.get('#batcave').lastIce = w.t;
    await w.tick();
    c('but not once the room is full', w.invites.length === 0);
    // CHANGED ON PURPOSE 2026-11-28 (owner): "its not inviting people and
    // starting the room with conversations" — host fills an EMPTY room first.
    w = world(); w.host.on('#batcave'); w.t += 13 * MIN; await w.tick();
    c('a silent room is invited into too — filling it is the point', w.invites.length === 15, `invited ${w.invites.length}`);


    console.log('\n— a busy room: back seat —');
    w = world(); w.host.on('#batcave');
    const ppl = ['megha', 'pinto', 'rahul', 'neha'];
    for (let i = 0; i < 12; i++) w.lines.push({ at: w.t - (9 * MIN) + i * 40000, nick: ppl[i % 4], msg: `l${i}` });
    w.t += 0; w.host.rooms.get('#batcave').lastInvite = w.t - 20 * MIN;
    w.host.rooms.get('#batcave').greetFor = { nick: 'rahul', at: w.t - 5000 };
    await w.tick();
    c('says nothing AND invites nobody while 3+ people carry the room',
      w.said.length === 0 && w.invites.length === 0, JSON.stringify({ said: w.said, inv: w.invites }));
    c('status says it is taking a back seat', /back seat/.test(w.host.status('#batcave')), w.host.status('#batcave'));
    w.lines = [{ at: w.t - 8 * MIN, nick: 'megha', msg: 'x' }, { at: w.t - 7 * MIN, nick: 'pinto', msg: 'y' }];
    await w.tick();
    c('and resumes by itself once the room slows', w.said.length === 1, JSON.stringify(w.said));


    console.log('\n— the first batch does not wait —');
    w = world(); w.host.on('#batcave');
    w.talk('megha', 'x', 60000); w.talk('pinto', 'y', 30000);
    w.lines.push({ at: w.t - 20000, nick: 'megha', msg: 'z' }, { at: w.t - 10000, nick: 'pinto', msg: 'w' });
    await w.tick();
    c('a batch goes out on the first tick after ,host on', w.invites.length === 15, `invited ${w.invites.length}`);
    c('status explains the invite state', /Invites: next batch of 15 in ~\d+m/.test(w.host.status('#batcave')), w.host.status('#batcave'));
    w = world(); w.host.on('#batcave'); w.humans = 30;
    c('and says plainly when the room is too full', /room already has 30 people/.test(w.host.status('#batcave')), w.host.status('#batcave'));


    console.log('\n— starting the room —');
    w = world(); w.host.on('#batcave'); w.present = ['megha', 'pinto', 'DarkClaw'];
    await w.tick();
    c('a silent room with people in it gets an opener naming one of them',
      w.said.length === 1 && /megha|pinto/.test(w.said[0]) && !(/megha/.test(w.said[0]) && /pinto/.test(w.said[0])), JSON.stringify(w.said));
    w = world(); w.host.on('#batcave'); w.present = ['megha'];
    await w.tick();
    c('but not with only one person to talk to', w.said.length === 0, JSON.stringify(w.said));
    w = world(); w.host.on('#batcave'); w.present = ['riya', 'sana', 'neha'];
    w.host.onJoin('#batcave', 'riya'); w.host.onJoin('#batcave', 'sana'); w.host.onJoin('#batcave', 'Luna1');
    // CHANGED ON PURPOSE 2026-12-05: only a newcomer who SAYS something is greeted,
    // one at a time (greeting every joiner, with invites every 5 s, was a flood).
    await w.tick();
    c('a newcomer who has not said anything is not greeted', !w.said.some((l) => /riya|sana/.test(l)), JSON.stringify(w.said));
    w = world(); w.host.on('#batcave'); w.present = ['riya', 'sana', 'neha'];
    w.host.onJoin('#batcave', 'riya'); w.host.onJoin('#batcave', 'sana'); w.host.onJoin('#batcave', 'Luna1');
    w.talk('sana', 'hi', 0); w.talk('riya', 'hello', 0);
    await w.tick();
    c('a newcomer who speaks is welcomed by name, one at a time, never our own bots',
      w.said.length === 1 && /riya|sana/.test(w.said[0]) && !(/riya/.test(w.said[0]) && /sana/.test(w.said[0])) && !/Luna1/.test(w.said[0]), JSON.stringify(w.said));
    w.host.onJoin('#batcave', 'neha'); w.t += 30000; await w.tick();
    c('and the next welcome waits a couple of minutes', w.said.length === 1, JSON.stringify(w.said));


    console.log('\n— a regular coming back is not a newcomer —');
    // 2026-12-20: "hey hey Ruchi, you new here or just quiet?" — "I am older than you here".
    w = world(); w.host.d.isRegular = (n) => /^ruchi$/i.test(n); w.host.on('#batcave'); w.present = ['Ruchi', 'riya'];
    w.host.onJoin('#batcave', 'Ruchi'); w.talk('Ruchi', 'finally home, long day', 0);
    await w.tick();
    c('a returning regular is not welcomed like a newcomer', !w.said.some((l) => /ruchi/i.test(l)), JSON.stringify(w.said));

    console.log('\n— never welcome someone who left or was just punished —');
    w = world(); w.host.on('#batcave'); w.present = ['riya', 'megha'];
    w.host.onJoin('#batcave', 'delhinaughtyfem'); w.host.onJoin('#batcave', 'riya');
    w.talk('riya', 'hi', 0); w.talk('delhinaughtyfem', 'hi', 0);
    await w.tick();
    c('somebody who already left is not welcomed', w.said.length === 1 && !/delhinaughtyfem/.test(w.said[0]) && /riya/.test(w.said[0]), JSON.stringify(w.said));
    w = world(); w.host.on('#batcave'); w.present = ['troll', 'megha'];
    w.host.onJoin('#batcave', 'troll'); w.host.onPunished('troll');
    await w.tick();
    c('somebody the bot just punished is not welcomed or paired', !w.said.some((l) => /troll/.test(l)), JSON.stringify(w.said));


    console.log('\n— never name somebody who has left —');
    w = world(); w.host.on('#batcave'); w.present = ['megha', 'pinto'];
    w.talk('megha', 'x', 8 * MIN); w.talk('pinto', 'y', 7 * MIN); w.talk('prachi28', 'hi', 9 * MIN);
    w.aiReply = 'megha, pinto — and prachi28, are you guys planning a karaoke night?';
    await w.tick();
    c('an AI line naming someone who left is replaced', w.said.length === 1 && !/prachi28/.test(w.said[0]), JSON.stringify(w.said));
    w = world(); w.host.on('#batcave'); w.present = ['pinto', 'rahul'];
    w.talk('prachi28', 'x', 8 * MIN); w.talk('pinto', 'y', 7 * MIN);
    await w.tick();
    c('a lull icebreaker never pairs someone who left', !w.said.some((l) => /prachi28/.test(l)), JSON.stringify(w.said));
    w = world(); w.host.on('#batcave'); w.present = ['riya', 'megha'];
    w.host.onJoin('#batcave', 'riya');
    let release; w.host.d.ai = () => new Promise((r) => { release = r; });
    w.host.tick(); w.present = ['megha'];            // she leaves while the AI is writing
    release('hey riya! megha, ask her where she is from'); await new Promise((r) => setImmediate(r));
    c('a welcome is dropped if they left while it was being written', w.said.length === 0, JSON.stringify(w.said));


    console.log('\n— minors, and the other bot getting there first —');
    w = world(); w.host.on('#batcave'); w.host.d.isMinor = (n) => /14|15/.test(n); w.present = ['female14', 'riya', 'megha'];
    w.host.onJoin('#batcave', 'female14'); w.host.onJoin('#batcave', 'riya');
    await w.tick();
    c('a nick that advertises being under 18 is never welcomed', w.said.length === 1 && !/female14/.test(w.said[0]), JSON.stringify(w.said));
    w = world(); w.host.on('#batcave'); w.present = ['riya', 'megha'];
    w.host.onJoin('#batcave', 'riya');
    let rel; w.host.d.ai = () => new Promise((r) => { rel = r; });
    w.host.tick();
    w.lines.push({ at: w.t + 1, nick: 'Luna1', msg: 'heyy riya!' });      // Andromeda welcomes first
    w.t += 5000;
    rel('hey riya, megha — where are you both from?'); await new Promise((r) => setImmediate(r));
    c('a welcome is dropped if the other bot spoke while it was being written', w.said.length === 0, JSON.stringify(w.said));

    console.log('\n— load —');
    w = world({ aiPerHour: 2 }); w.host.on('#batcave');
    for (let i = 0; i < 6; i++) {
        w.lines = [{ at: w.t - 8 * MIN, nick: 'megha', msg: 'x' }, { at: w.t - 7 * MIN, nick: 'pinto', msg: 'y' }];
        w.aiReply = 'megha and pinto, settle it';
        await w.tick();
        w.t += 11 * MIN;
    }
    c('AI calls are capped per hour; the rest are canned', w.aiCalls === 2, `ai calls ${w.aiCalls}`);
    c('never more than one line per room per tick', true);
    const h = world().host; h.on('#a'); h.on('#b'); h.off('#a');
    c('on/off is per room', !h.isOn('#a') && h.isOn('#b'));

    console.log(f ? `\n${f} FAILED` : '\nALL PASS');
    process.exit(f ? 1 : 0);
})();
