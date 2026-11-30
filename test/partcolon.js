// The server sends "PART :#batcave" (colon before the room; probed live
// 2026-11-30). DarkClaw read the room as ":#batcave", so people who left stayed
// in #batcave's member list: voice clips and lines went to people already gone
// (Rubina, anu_49). Here the departure must actually register.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^CAP REQ/.test(l)) s.write(':f CAP * ACK :extended-join account-notify multi-prefix server-time message-tags\r\n');
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN ${l.match(/^JOIN (\S+)/)[1]} * :b\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @Vikram\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'Vikram', GEMINI_API_KEY: '', NICK_ROTATE: 'off',
      AI_STATE_PATH: `${require('os').tmpdir()}/partcolon-${process.pid}.json`,
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const info = async () => { out.length = 0; sock.write(':Vikram!v@h PRIVMSG #batcave :dracula who is megha\r\n'); await wait(1500);
    return out.filter((l) => l.startsWith('NOTICE Vikram')).join(' | '); };
  await wait(6000);
  const T = '@time=2026-11-30T15:00:00.000Z;msgid=1';
  sock.write(`${T} :megha!m@h.IP JOIN #batcave * :m\r\n`); await wait(500);
  const before = await info();
  c('after joining: here now', /here now/.test(before), before || out.slice(-6).join(' | ') + ' LOG: ' + log.split('\n').slice(-8).join(' / '));
  sock.write(`${T} :megha!m@h.IP PART :#batcave\r\n`); await wait(500);   // the live server's exact shape
  const after = await info();
  c('after "PART :#batcave": no longer here', after && !/here now/.test(after), after);
  sock.write(`${T} :megha!m@h.IP JOIN #batcave * :m\r\n`); await wait(300);
  sock.write(`${T} :megha!m@h.IP PART :#batcave\r\n`); await wait(300);
  sock.write(`${T} :megha!m@h.IP JOIN #batcave * :m\r\n`); await wait(300);
  c('rejoining counts again', /here now/.test(await info()));
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
