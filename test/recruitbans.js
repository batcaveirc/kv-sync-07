// Recruit rooms that banned us stay skipped across a restart (2026-11-30: each
// new run knocked on all four banned rooms again).
const net = require('net');
const { spawn } = require('child_process');
const path = require('path');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const out = [];
const srv = net.createServer((s) => {
    s.on('error', () => {});
    s.on('data', (d) => {
        for (const l of String(d).split('\r\n')) {
            if (!l) continue;
            out.push(l);
            if (l.startsWith('NICK')) s.write(':srv 001 Dracula :hi\r\n:srv 376 Dracula :End\r\n');
            const j = l.match(/^JOIN (\S+)/);
            if (j && j[1] === '#batcave') s.write(':Dracula!u@h JOIN #batcave\r\n:srv 353 Dracula = #batcave :@Dracula\r\n:srv 366 Dracula #batcave :End\r\n');
        }
    });
});
srv.listen(0, '127.0.0.1', () => {
    const bot = spawn('node', [path.join(__dirname, '..', 'action-bot.js')], {
        cwd: __dirname,
        env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
            IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', GROQ_API_KEY: '', SENTIENT_ON: 'off',
            RECRUIT_ON: 'on', RECRUIT_CHANNELS: '#banned1,#open1', GH_PAT: '',
            RECRUIT_BANNED: JSON.stringify({ '#banned1': { at: Date.now() - 3600000, reason: '474', chan: '#banned1' } }) },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
    setTimeout(() => {
        c('a room banned in an earlier run is not knocked on', !out.some((l) => /^JOIN #banned1/i.test(l)), out.filter((l) => /JOIN/.test(l)).join(' | '));
        c('an open recruit room still is', out.some((l) => /^JOIN #open1/i.test(l)), out.filter((l) => /JOIN/.test(l)).join(' | '));
        c('and it says so once', /1 room\(s\) still banned from earlier runs/.test(log));
        bot.kill(); srv.close();
        console.log(f ? `\n${f} FAILED` : '\nALL PASS');
        process.exit(f ? 1 : 0);
    }, 12000);
});
