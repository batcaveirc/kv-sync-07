// MODE lines with ONE target arrive with the target as the trailing param:
//   :Vikram!v@h MODE #batcave +v :Ishu23fx
// The bot kept the colon, so (live 2026-11-30 21:03) the owner's voice for
// Ishu23fx and priyarkl was saved as ":ishu23fx" / ":priyarkl" — a vouch that
// can never match — and everything else keyed on the mode target (who holds
// voice, the bot's OWN ops) was filed under the wrong name. Every line here
// uses the colon form the real server sends.
const net = require('net');
const { spawn } = require('child_process');
const path = require('path');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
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
                s.write(':srv 001 Dracula :hi\r\n:srv 900 Dracula Dracula!u@h Vlkram :logged in\r\n:srv 376 Dracula :End\r\n');
            }
            const j = l.match(/^JOIN (\S+)/);
            if (j) {
                s.write(`:Dracula!u@h JOIN ${j[1]}\r\n`);
                // NOT opped in NAMES: ops arrive afterwards, the way ChanServ gives them.
                s.write(`:srv 353 Dracula = ${j[1]} :Dracula @Vikram\r\n:srv 366 Dracula ${j[1]} :End\r\n`);
                setTimeout(() => s.write(`:ChanServ!s@services MODE ${j[1]} +o :Dracula\r\n`), 300);
            }
        }
    });
});
srv.listen(0, '127.0.0.1', async () => {
    const bot = spawn('node', [path.join(__dirname, '..', 'action-bot.js')], {
        cwd: __dirname,
        env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
            IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'Vikram', MODERATED_ROOMS: '#batcave',
            TRUST_CHANNEL: '', GROQ_API_KEY: '', GEMINI_API_KEY: '', SENTIENT_ON: 'off', FUN_ON: 'off',
            RECRUIT_ON: 'off', MOD_ENABLED: 'on', AUTO_VOICE: 'on', HOLD_UNINVITED: 'on', NICK_ROTATE: 'off',
            AI_STATE_PATH: `${require('os').tmpdir()}/modecolon-${process.pid}.json` },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    bot.stdout.on('data', (d) => { log += d; });
    bot.stderr.on('data', (d) => { log += d; });
    await wait(7000);
    const modes = () => out.filter((l) => /^MODE #batcave/.test(l)).join(' | ') || '(none)';

    console.log('— an invited arrival, with ops given as "+o :Dracula" —');
    out.length = 0;
    sock.write(':Vikram!v@h INVITE priyarkl #batcave\r\n');
    await wait(300);
    sock.write(':priyarkl!webchat@iue7rm.fkj5.uauo.4900.2401.IP JOIN #batcave * :real\r\n');
    await wait(8000);
    c('priyarkl is voiced', out.some((l) => /^MODE #batcave \+v+ (\S+ )*priyarkl(\s|$)/.test(l)), modes());

    console.log('— a moderator voices somebody the bot held —');
    out.length = 0;
    sock.write(':stranger9!webchat@aa.bb.cc.77.IP JOIN #batcave * :real\r\n');
    await wait(8000);
    c('stranger9 is held (not invited)', !out.some((l) => /^MODE #batcave \+v+ (\S+ )*stranger9/.test(l)), modes());
    sock.write(':Vikram!v@h MODE #batcave +v :stranger9\r\n');
    await wait(1000);
    c('the vouch is filed under the real nick', /Vikram voiced stranger9 in/.test(log),
        log.split('\n').filter((l) => /voiced .?stranger9/.test(l)).join(' / '));
    out.length = 0;
    await wait(32000);   // one voice sweep
    c('the sweep leaves the moderator\'s voice alone', !out.some((l) => /^MODE #batcave -v+ (\S+ )*stranger9/.test(l)), modes());
    sock.write(':stranger9!webchat@aa.bb.cc.77.IP QUIT :Ping timeout\r\n');
    await wait(300);
    out.length = 0;
    sock.write(':stranger9!webchat@aa.bb.cc.77.IP JOIN #batcave * :real\r\n');
    await wait(+(process.env.REJOIN_WAIT || 8000));
    c('after a reconnect the bot voices them again', out.some((l) => /^MODE #batcave \+v+ (\S+ )*stranger9(\s|$)/.test(l)), modes());

    if (process.env.DEBUG) console.log(log.split('\n').filter((l) => /stranger9|VOICE|sweep/i.test(l)).join('\n'));
    bot.kill(); srv.close();
    console.log(f ? `\n${f} FAILED` : '\nALL PASS');
    process.exit(f ? 1 : 0);
});
