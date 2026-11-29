// Shadow-room flags (owner, 2026-11-29): Andromeda flags a disrupter, DarkClaw
// kicks them on arrival — by nick or by host — and ignores flags from strangers.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^CAP REQ/.test(l)) s.write(':f CAP * ACK :extended-join account-notify multi-prefix server-time\r\n');
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) { const c = l.match(/^JOIN (\S+)/)[1]; setTimeout(() => s.write(`:Dracula!b@Sat.Chit.Ananda JOIN :${c}\r\n`), 20); }
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @boss Luna1 riya\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', `${__dirname}/groqstub.js`, '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', WHITELIST: 'riya', GROQ_API_KEY: 'k',
      GEMINI_API_KEY: '', OUR_HOSTS: 'Sat.Chit.Ananda', TRUST_CHANNEL: '#batcave-trust', TRUST_BUS_CHANNEL: '',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_ROOMS: 'off', DAILY_TOPIC: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const kicked = (n) => out.some((l) => new RegExp(`^KICK #batcave ${n} `).test(l));
  await wait(7000);
  // A stranger tries to get someone kicked.
  sock.write(':mallory!m@1.2.3.4 PRIVMSG #batcave-trust :::flag {"n":"innocent","h":"9.9.9.9","r":"#x","w":"threat"}\r\n');
  // Andromeda, on our host, flags a real disrupter.
  sock.write(':Luna1!l@Sat.Chit.Ananda PRIVMSG #batcave-trust :::flag {"n":"troll","h":"abc.def.ip","r":"#desilivechat.com","w":"threat"}\r\n');
  sock.write(':Luna1!l@Sat.Chit.Ananda PRIVMSG #batcave-trust :::flag {"n":"riya","h":"tr.us.ted","r":"#desilivechat.com","w":"slur"}\r\n');
  await wait(1200);
  c('a flag from a stranger is ignored', /ignored ::flag from mallory/.test(log));
  c('a flag from our own bot is recorded', /Flagged troll \(abc\.def\.ip\)/.test(log));
  c('the owner is told privately', out.some((l) => /^NOTICE boss :.*SHADOW.*troll/.test(l)));
  out.length = 0;
  sock.write(':troll!t@abc.def.ip JOIN #batcave * :x\r\n'); await wait(2500);
  c('the flagged person is kicked on arrival', kicked('troll'), out.filter((l) => /KICK/.test(l)).join(' | '));
  sock.write(':troll_new!t@abc.def.ip JOIN #batcave * :x\r\n'); await wait(2500);
  c('…and under a NEW nick from the same host', kicked('troll_new'));
  sock.write(':innocent!i@9.9.9.9 JOIN #batcave * :x\r\n'); await wait(2500);
  c('the stranger\'s target is not kicked', !kicked('innocent'));
  sock.write(':riya!r@tr.us.ted JOIN #batcave * :x\r\n'); await wait(2500);
  c('a trusted regular is never kicked by a flag', !kicked('riya'));
  sock.write(':troll!t@abc.def.ip JOIN #batcave-games * :x\r\n'); await wait(2000);
  c('nothing happens in rooms that are not home rooms', !out.some((l) => /^KICK #batcave-games/.test(l)));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); if (f) console.log(log.split("\n").filter(l=>!/AI layer|Nick rotation|Pollinations/.test(l)).slice(-25).join("\n")); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 60000);
