// Owner protection (owner, 2026-11-29): whoever de-ops or bans the owner is kicked and it is undone.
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
        s.write(`:f 353 Dracula = ${c} :@Dracula @boss @lucifer riya\r\n:f 366 Dracula ${c} :End\r\n`); }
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
  sock.write(':boss!b@owner.host PRIVMSG #batcave :hi\r\n'); await wait(300);
  out.length = 0;
  sock.write(':lucifer!l@x.y MODE #batcave -o boss\r\n'); await wait(2500);
  c('a mod who de-ops the owner: ops given straight back', out.some((l) => /^MODE #batcave \+o boss$/.test(l)), out.join(' | '));
  c('…and the mod is kicked', kicked('lucifer'), out.filter((l) => /KICK/.test(l)).join(' | '));
  c('the owner is told', out.some((l) => /^NOTICE boss :.*OWNER.*took your ops/.test(l)));
  sock.write(':lucifer!l@x.y JOIN #batcave * :x\r\n'); await wait(300);
  out.length = 0;
  sock.write(':lucifer!l@x.y MODE #batcave +b *!*@owner.host\r\n'); await wait(2500);
  c('a ban covering the owner is removed', out.some((l) => /^MODE #batcave -b \*!\*@owner\.host$/.test(l)), out.join(' | '));
  c('…and whoever set it is kicked', kicked('lucifer'));
  out.length = 0;
  sock.write(':ChanServ!s@services MODE #batcave -o boss\r\n'); await wait(1500);
  c('services acting (the owner\'s own order) are left alone', !out.some((l) => /\+o boss|KICK/.test(l)), out.join(' | '));
  out.length = 0;
  sock.write(':lucifer!l@x.y MODE #batcave -o riya\r\n'); await wait(1500);
  c('de-opping somebody else is not this rule\'s business', !kicked('lucifer'));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); if (f) console.log(log.split("\n").filter(l=>!/AI layer|Nick rotation|Pollinations/.test(l)).slice(-25).join("\n")); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 60000);
