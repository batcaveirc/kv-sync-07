// Held back, not thrown out — the owner's transcript, driven.
//
//   ⓘ ChanBot gives voice to Priya35
//   @ Dracula  Priya35: You had one job here — be tolerable — and you fumbled
//              it immediately.
//   ← Priya35 was kicked from #batcave by Dracula
//
// "instead of removing them i think keeping them devoice is better option so
// normal mods can give her voice and let her talk. and also these message are
// annoying for other users."
//
// Three separate wrongs in four lines: a newcomer kicked for arriving, an insult
// aimed at somebody who had not spoken, and the room made to watch both. And the
// voice came from CHANBOT, so the bot's own "does this person deserve voice"
// check never ran — which is also why a known spammer from another room
// (fahadkhan, in #allindiachat.com) ended up voiced here.
const net = require('net');
const { spawn } = require('child_process');
const path = require('path');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (l) => l.replace(/\x03\d{0,2}(,\d{1,2})?|[\x02\x0f]/g, '');

const GUARDED = '4900.2401.IP';
const out = [];
let sock = null;
const srv = net.createServer((s) => {
    sock = s;
    s.on('error', () => {});
    s.on('data', (d) => {
        for (const l of String(d).split('\r\n')) {
            if (!l) continue;
            out.push(l);
            if (l.startsWith('NICK')) {
                s.write(':srv 001 Dracula :hi\r\n');
                s.write(':srv 900 Dracula Dracula!u@h Vlkram :logged in\r\n');
                s.write(':srv 376 Dracula :End\r\n');
            }
            const j = l.match(/^JOIN (\S+)/);
            if (j) {
                s.write(`:Dracula!u@h JOIN ${j[1]}\r\n`);
                // keptvoice: voiced while the bot was away (a mod, before a restart).
                s.write(`:srv 353 Dracula = ${j[1]} :@Dracula @Vikram +keptvoice\r\n`);
                s.write(`:srv 366 Dracula ${j[1]} :End\r\n`);
            }
        }
    });
});

srv.listen(0, '127.0.0.1', async () => {
    const bot = spawn('node', [path.join(__dirname, '..', 'action-bot.js')], {
        cwd: __dirname,
        env: {
            ...process.env,
            IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
            IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss',
            MODERATED_ROOMS: '#batcave', WHITELIST: 'oldhand', TRUST_CHANNEL: '',
            GROQ_API_KEY: '', GEMINI_API_KEY: '', SENTIENT_ON: 'off', FUN_ON: 'off',
            RECRUIT_ON: 'off', MOD_ENABLED: 'on', AUTO_VOICE: 'on',
            GUARDED_HOSTS: GUARDED,
                // The arrival hold is OFF by default now — withholding voice
                // from newcomers cost the room more than it caught. The
                // feature remains for a room under attack, so it is switched
                // on HERE, where it is the thing being tested.
                HOLD_UNINVITED: 'on',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    bot.stdout.on('data', (d) => { log += d; });
    bot.stderr.on('data', (d) => { log += d; });
    await wait(7000);

    console.log('— an unregistered arrival from the guarded range —');
    out.length = 0;
    sock.write(`:Priya35!webchat@8n1k4o.7820.b2sj.${GUARDED} JOIN #batcave\r\n`);
    sock.write(':srv 354 Dracula 152 #batcave webchat 8n1k4o.7820.b2sj.4900.2401.IP Priya35 0 :0 real\r\n');
    await wait(9000);
    c('she is NOT kicked', !out.some((l) => /^KICK #batcave Priya35/.test(l)),
      out.filter((l) => /KICK/.test(l)).join(' | '));
    c('and nothing at all is said in the room',
      !out.some((l) => /^PRIVMSG #batcave/.test(l)),
      out.filter((l) => /^PRIVMSG #batcave/.test(l)).map(plain).join(' | ')
        || '');
    c('she is left without voice', !out.some((l) => /^MODE #batcave \+v Priya35/.test(l)),
      out.filter((l) => /MODE #batcave [+-]v/.test(l)).join(' | '));
    // The part that was silently missing. holdBack() used to consult its own
    // prefix map first, and ChanBot voices an arrival in the same instant it
    // joins, so the map said "no voice" and the removal was skipped — nine
    // holds in one live run produced zero MODE -v.
    c('the voice is actually TAKEN, not just recorded as held',
      out.some((l) => /^MODE #batcave -v Priya35$/m.test(l)),
      out.filter((l) => /MODE #batcave/.test(l)).join(' | ') || '(held on paper only)');
    // ...and a guarded range IS worth interrupting somebody about.
    // CHANGED on the owner's instruction, 2026-09-15: "remove that messsage if it
    // is too repetative as voicing a user any mod can do that they dont need to be
    // informed." An unvoiced newcomer is visible in the room, so the notice
    // reported something already on screen — and every notice is a line of
    // outbound traffic that buried the bot's real output. Holds are logged, not
    // announced. HOLD_TELL_MODS=on brings the messages back.
    c('and NOBODY is messaged about it — not her, not the mods',
      !out.some((l) => /^(NOTICE|PRIVMSG) (Priya35|Vikram|boss)/.test(l)),
      out.filter((l) => /^(NOTICE|PRIVMSG) [^#]/.test(l)).map(plain).join(' | ')
        + ' — a hold should cost one MODE and nothing else');

    console.log('\n— ChanBot voices her anyway, as it did live —');
    out.length = 0;
    sock.write(':ChanBot!c@srv MODE #batcave +v Priya35\r\n');
    await wait(3000);
    c('the voice is taken back',
      out.some((l) => /^MODE #batcave -v Priya35/.test(l)),
      out.filter((l) => /MODE #batcave/.test(l)).join(' | ') || '(ChanBot overrode the hold)');
    c('still without a word in the room',
      !out.some((l) => /^PRIVMSG #batcave/.test(l)),
      out.filter((l) => /^PRIVMSG #batcave/.test(l)).map(plain).join(' | '));

    console.log('\n— a moderator decides she is fine —');
    out.length = 0;
    sock.write(':Vikram!v@h MODE #batcave +v Priya35\r\n');
    await wait(3000);
    c('the hold is released', /hold released/i.test(log),
      log.split('\n').filter((l) => /hold/i.test(l)).slice(-2).join(' | ') || '(still held)');
    c('and the bot does NOT take a moderator\'s voice away',
      !out.some((l) => /^MODE #batcave -v Priya35/.test(l)),
      out.filter((l) => /MODE #batcave/.test(l)).join(' | '));

    console.log('\n— somebody heard spamming another room —');
    out.length = 0;
    // What watch.js is for: fahadkhan advertising in a room Dracula only listens
    // in. Live he was voiced here regardless, because ChanBot granted it.
    sock.write(':fahadkhan!f@h PRIVMSG #allindiachat.com :join #batcave now free girls http://x.example\r\n');
    await wait(1500);
    sock.write(':fahadkhan!f@h JOIN #batcave\r\n');
    await wait(2000);
    out.length = 0;
    sock.write(':ChanBot!c@srv MODE #batcave +v fahadkhan\r\n');
    await wait(3000);
    c('his voice is taken back too',
      out.some((l) => /^MODE #batcave -v fahadkhan/.test(l)),
      out.filter((l) => /MODE #batcave/.test(l)).join(' | ') || '(voiced despite being watched)');
    c('and he is not messaged about it either',
      !out.some((l) => /^(NOTICE|PRIVMSG) fahadkhan/.test(l)),
      out.filter((l) => /^(NOTICE|PRIVMSG) fahadkhan/.test(l)).map(plain).join(' | ')
        + ' — one notice per arrival is what buried the bot');
    c('but the moderators are NOT interrupted for a routine newcomer',
      !out.some((l) => /^NOTICE (Vikram|boss)/.test(l) && /fahadkhan/.test(plain(l))),
      out.filter((l) => /^NOTICE (Vikram|boss)/.test(l)).map(plain).join(' | ')
        + ' — one per arrival is the flood this feature exists to remove');
    c('and nothing about him is said in the room either',
      !out.some((l) => /^PRIVMSG #batcave/.test(l)),
      out.filter((l) => /^PRIVMSG #batcave/.test(l)).map(plain).join(' | '));

    console.log('\n— and a trusted regular is never touched —');
    out.length = 0;
    sock.write(`:oldhand!webchat@zz.${GUARDED} JOIN #batcave\r\n`);
    await wait(8000);
    c('no hold, no devoice, nothing said',
      !out.some((l) => /-v oldhand/.test(l)) && !/Holding oldhand/.test(log),
      out.filter((l) => /oldhand/.test(l)).join(' | '));

    // Owner 2026-11-30: "you can see the id "cloudy" joined on its own and had
    // some bad words said to the regular users ... make things so that they dont
    // get voice in room". An ordinary host, not the guarded range.
    console.log('\n— an uninvited, unregistered arrival on an ordinary host (cloudy) —');
    out.length = 0;
    sock.write(':cloudy!webchat@ab12.cd34.ef56.77.IP JOIN #batcave * :real\r\n');
    await wait(3000);
    sock.write(':ChanBot!c@srv MODE #batcave +v cloudy\r\n');
    await wait(3000);
    c('the bot does not voice cloudy', !out.some((l) => /^MODE #batcave \+v cloudy/.test(l)),
      out.filter((l) => /cloudy/.test(l)).join(' | '));
    c('ChanServ/ChanBot voice is taken back', out.some((l) => /^MODE #batcave -v cloudy/.test(l)),
      out.filter((l) => /cloudy/.test(l)).join(' | ') || '(voiced)');

    // Nick renamed visitor7 -> visitor7 on 2026-11-30: "Guest####" nicks now get
    // no automatic voice by design (roomguard.js); this case is about invitations.
    console.log('\n— somebody a regular invited —');
    out.length = 0;
    sock.write(':Vikram!v@h INVITE visitor7 #batcave\r\n');
    await wait(500);
    sock.write(':visitor7!webchat@zz.yy.xx.88.IP JOIN #batcave * :real\r\n');
    await wait(7000);
    c('an invited guest is voiced', out.some((l) => /^MODE #batcave \+v visitor7/.test(l)),
      out.filter((l) => /visitor7/.test(l)).join(' | ') || '(not voiced)');

    // Live 2026-11-30 08:15: "Holly96 gives voice to boyingirlywear" then
    // "takes voice" six seconds later — invited by Andromeda, on the guarded range.
    console.log('\n— invited by the other bot, from the guarded range —');
    out.length = 0;
    sock.write(':Vesper94!a@Keeping.The.Night.Company INVITE jioguest #batcave\r\n');
    await wait(500);
    sock.write(`:jioguest!webchat@ab12.cd34.${GUARDED} JOIN #batcave * :real\r\n`);
    await wait(9000);
    c('voiced', out.some((l) => /^MODE #batcave \+v jioguest/.test(l)), out.filter((l) => /jioguest/.test(l)).join(' | '));
    c('and NOT taken back', !out.some((l) => /^MODE #batcave -v jioguest/.test(l)), out.filter((l) => /jioguest/.test(l)).join(' | '));

    // Owner 2026-11-30: "the disconnected user ... should get voice ... after a
    // reconnect too if invited by bots" — webchat often comes back as name_.
    console.log('\n— the invited guest drops and reconnects under another nick —');
    sock.write(':jioguest!webchat@ab12.cd34.' + GUARDED + ' QUIT :Connection closed\r\n');
    await wait(1000);
    out.length = 0;
    sock.write(`:jioguest_!webchat@ab12.cd34.${GUARDED} JOIN #batcave * :real\r\n`);
    await wait(9000);
    c('voiced again', out.some((l) => /^MODE #batcave \+v jioguest_/.test(l)), out.filter((l) => /jioguest/.test(l)).join(' | ') || '(nothing)');
    c('and kept', !out.some((l) => /^MODE #batcave -v jioguest_/.test(l)), out.filter((l) => /jioguest/.test(l)).join(' | '));

    // Live 2026-11-30 08:21: DarkClaw's own host-mode batch invited
    // subNchubby_f35, then held them back as uninvited. Her own ,host invite.
    console.log('\n— somebody the bot invited herself (host mode) —');
    out.length = 0;
    // Any INVITE she sends goes through send(); ,letin is the simplest way to
    // make her send one here. The recruiter (host mode) uses the same bot.send.
    sock.write(':boss!b@h PRIVMSG #batcave :,letin hostguest\r\n');
    await wait(4000);
    const sentInv = out.map((l) => /^INVITE (\S+) #batcave/.exec(l)).filter(Boolean).map((m) => m[1]);
    c('(setup) she sent an invitation', sentInv.length > 0, out.filter((l) => /INVITE|recruit/i.test(l)).join(' | ') || '(no INVITE sent)');
    if (sentInv.length) {
        const who = sentInv[0];
        out.length = 0;
        sock.write(`:${who}!webchat@qq.rr.${GUARDED} JOIN #batcave * :real\r\n`);
        await wait(9000);
        c('her own invitee is voiced', out.some((l) => new RegExp(`^MODE #batcave \\+v ${who}$`).test(l)), out.filter((l) => l.includes(who)).join(' | ') || '(nothing)');
        c('and kept', !out.some((l) => new RegExp(`^MODE #batcave -v ${who}$`).test(l)), out.filter((l) => l.includes(who)).join(' | '));
    }

    // Live 2026-11-30: a mod voiced DivyaMallu after a bot restart; she had no
    // hold on record in the new run, so the voice did not count and the sweep
    // kept taking it ("why the bot keeps taking voice from divyamallu").
    console.log('\n— a moderator voices somebody the bot never held (e.g. after a restart) —');
    out.length = 0;
    sock.write(`:modpick!webchat@mm.nn.${GUARDED} JOIN #batcave * :real\r\n`);
    await wait(300);
    sock.write(':Vikram!v@h MODE #batcave +v modpick\r\n');
    await wait(40000);
    c('the moderator\'s voice is not taken away', !out.some((l) => /^MODE #batcave -v modpick$/.test(l)),
      out.filter((l) => /modpick/.test(l)).join(' | '));

    // Live 2026-11-30 09:58: after a restart the bot took a moderator's voice
    // from DivyaMallu. Voice already present when the bot joins is kept.
    console.log('\n— somebody already voiced when the bot (re)joined —');
    c('their voice is kept through the whole run', !out.some((l) => /-v keptvoice/.test(l)) && /keptvoice already had voice/.test(log),
      log.split('\n').filter((l) => /keptvoice/.test(l)).join(' | ') || '(no log line)');

    // Gaps from the 2026-11-30 analysis: even when INVITED, a Guest nick, an
    // under-18 nick and a VPN address get no automatic voice; a mod can still.
    console.log('\n— invited, but Guest / under-18 / VPN —');
    out.length = 0;
    for (const n of ['Guest4389', 'riya_f16', 'vpnuser']) sock.write(`:Vesper94!a@Keeping.The.Night.Company INVITE ${n} #batcave\r\n`);
    await wait(500);
    sock.write(':Guest4389!webchat@g1.g2.4900.2401.IP JOIN #batcave * :real\r\n');
    sock.write(':riya_f16!webchat@r1.r2.4900.2401.IP JOIN #batcave * :real\r\n');
    sock.write(':vpnuser!webchat@v1.v2.6ea0.2a02.IP JOIN #batcave * :real\r\n');
    await wait(9000);
    for (const n of ['Guest4389', 'riya_f16', 'vpnuser'])
        c(`${n} is not voiced automatically`, !out.some((l) => new RegExp(`^MODE #batcave \\+v ${n}$`).test(l)), out.filter((l) => l.includes(n)).join(' | '));
    c('the owner is told privately about the under-18 nick', out.some((l) => /^NOTICE boss :.*AGE.*riya_f16/.test(plain(l))),
      out.filter((l) => /^NOTICE boss/.test(l)).map(plain).join(' | ') || '(no notice)');
    c('nothing about it is said in the room', !out.some((l) => /^PRIVMSG #batcave .*riya_f16/.test(l)));
    out.length = 0;
    sock.write(':Vikram!v@h MODE #batcave +v Guest4389\r\n');
    await wait(35000);
    c('a moderator can still voice a Guest, and it sticks', !out.some((l) => /^MODE #batcave -v Guest4389$/.test(l)), out.filter((l) => /Guest4389/.test(l)).join(' | '));

    try { bot.kill(); } catch (e) { /* gone */ }
    srv.close();
    console.log(f ? `\n${f} FAILED` : '\nALL PASS');
    process.exit(f ? 1 : 0);
});
