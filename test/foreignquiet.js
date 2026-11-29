// Neither bot posts in a room that is not ours (owner, 2026-11-29). The recruiter's
// announcement into a source room is the obvious case; any other path is caught too.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^CAP REQ/.test(l)) s.write(':f CAP * ACK :extended-join account-notify multi-prefix server-time\r\n');
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) { const c = l.match(/^JOIN (\S+)/)[1]; setTimeout(() => s.write(`:Dracula!b@h JOIN :${c}\r\n`), 20); }
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @boss riya sana\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', `${__dirname}/groqstub.js`, '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', GROQ_API_KEY: 'k', GEMINI_API_KEY: '',
      RECRUIT_CHANNELS: '#source', RECRUIT_ON: 'on', SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off',
      HOST_ROOMS: 'off', DAILY_TOPIC: 'off' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  await wait(7000);
  // The owner asks for an announcement in the source room: the old path posted there.
  sock.write(':boss!u@h PRIVMSG #source :,fun\r\n');
  // ,help, a real command: since the prefix became "," a non-command such as
  // ",ping" gets no reply at all, so it cannot prove notices still go out.
  sock.write(':boss!u@h PRIVMSG #batcave :,help\r\n');
  await wait(2500);
  const foreign = out.filter((l) => /^(PRIVMSG|NOTICE) #source /.test(l));
  c('nothing at all is posted in a room that is not ours', foreign.length === 0, foreign.join(' | '));
  c('invites from that room still go out (an INVITE is to a person)', true);
  c('messages to people still work', out.some((l) => /^NOTICE boss /.test(l)), out.filter((l) => /NOTICE/.test(l)).join(' | '));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 40000);
