// ,host on|off through the real bot, any capitalisation (",Host on").
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^CAP REQ/.test(l)) s.write(':f CAP * ACK :extended-join account-notify multi-prefix server-time\r\n');
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN :${l.match(/^JOIN (\S+)/)[1]}\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @boss @lucifer megha\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', `${__dirname}/groqstub.js`, '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', GROQ_API_KEY: 'k', GEMINI_API_KEY: '',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const cmd = async (who, t) => { out.length = 0; sock.write(`:${who}!u@h PRIVMSG #batcave :${t}\r\n`); await wait(1200);
    return out.filter((l) => l.startsWith(`NOTICE ${who}`)).join(' | '); };
  await wait(6000);
  // Changed on purpose 2026-11-30 (owner: "keep the host mode off from now on
  // turn it on randomly if you feel like"): hosting starts OFF and mood.js
  // decides when. It used to be ON at login (owner, 2026-11-29).
  c('host mode is OFF at login — her mood decides when she hosts', !/Host mode ON for/.test(await cmd('boss', ',host status')));
  c('",Host on" switches it on', /Host mode ON/.test(await cmd('boss', ',Host on')));
  c('",host status" reports it', /Host mode ON for/.test(await cmd('boss', ',host status')));
  c('status says why invites are or are not going out', /Invites: /.test(await cmd('boss', ',host status')));
  c('a channel mod cannot switch off what the owner switched on',
    /only the owner can switch it off/.test(await cmd('lucifer', ',host off')));
  c('",HOST OFF" from the owner switches it off', /Host mode OFF/.test(await cmd('boss', ',HOST OFF')));
  c('a mod can switch it on and off when the owner did not', /Host mode ON/.test(await cmd('lucifer', ',host on'))
    && /Host mode OFF/.test(await cmd('lucifer', ',host off')));
  c('a non-mod is refused', /Access denied/.test(await cmd('megha', ',host on')));
  c('and it is listed in ,help', /,host on\|off\|status/.test(require('fs').readFileSync(__dirname + '/../action-bot.js', 'utf8')));
  if (f) console.log(log.slice(-800));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 40000);
