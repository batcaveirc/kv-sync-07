// The daily topic: set once a day in the main room, never over a person's
// topic, never twice after a restart, gives up if ChanServ reverts it.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null; let topic = 'Invite-only. Say !!help for what you can use here';
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^CAP REQ/.test(l)) s.write(':f CAP * ACK :extended-join account-notify multi-prefix server-time\r\n');
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) { const c = l.match(/^JOIN (\S+)/)[1];
        setTimeout(() => { s.write(`:Dracula!b@h JOIN :${c}\r\n:f 332 Dracula ${c} :${topic}\r\n`); }, 20); }
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @boss megha\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
      const t = l.match(/^TOPIC (\S+) :(.*)$/);
      if (t) { topic = t[2]; s.write(`:Dracula!b@h TOPIC ${t[1]} :${t[2]}\r\n`); }
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', `${__dirname}/groqstub.js`, '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', GROQ_API_KEY: 'k', GEMINI_API_KEY: '',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', DAILY_TOPIC_HOUR: '0', HOST_ROOMS: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const sets = () => out.filter((l) => /^TOPIC #batcave :/.test(l));
  await wait(95000);
  c('today\'s topic is set in the main room after login', sets().length === 1 && /✦ \d+ \w+ ✦/.test(sets()[0]), sets().join(' | '));
  c('it fits the byte limit', sets().length && Buffer.byteLength(sets()[0]) <= 310, String(sets()[0] && Buffer.byteLength(sets()[0])));
  c('it ends with !!help, which stays a plain command', /!!help$/.test(sets()[0] || ''));
  // A person changes it: the bot must leave it alone.
  sock.write(':boss!u@h TOPIC #batcave :movie night at 10, be there\r\n');
  await wait(800);
  c('a person\'s topic is noted and left until tomorrow', /set the topic in #batcave — leaving it until tomorrow/.test(log));
  out.length = 0;
  sock.write(':boss!u@h PRIVMSG #batcave :!!topic\r\n'); await wait(1200);
  c('!!topic still sets today\'s topic on demand', sets().length === 1 && /✦/.test(sets()[0]), sets().join(' | '));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 130000);
