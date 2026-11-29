// #batcave only (owner, 2026-11-29): silent elsewhere until the owner's !!ai on;
// !!ai and !!mod take a #room from anywhere.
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
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave,#emoji', OWNERS: 'boss', FINDIT_ROOM: '#games', HOST_ROOMS: 'off', DAILY_TOPIC: 'off', GROQ_API_KEY: 'k', GEMINI_API_KEY: '',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const cmd = async (who, t) => { out.length = 0; sock.write(`:${who}!u@h PRIVMSG #batcave :${t}\r\n`); await wait(1200);
    return out.filter((l) => l.startsWith(`NOTICE ${who}`)).join(' | '); };
  await wait(7000);
  const posted = (room) => out.filter((l) => l.startsWith(`PRIVMSG ${room} `));
  // Something that would post in the emoji room: an AI reply addressed to us.
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #emoji :Dracula hello there\r\n'); await wait(6000);
  c('the emoji room (a home room) gets nothing by default', posted('#emoji').length === 0, posted('#emoji').join(' | '));
  c('a mod cannot switch a room on', /Owner only/.test(await cmd('lucifer', '!!ai on #emoji')));
  c('the owner can, from #batcave: !!ai on #emoji', /AI in #emoji: ON/.test(await cmd('boss', '!!ai on #emoji')));
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #emoji :Dracula hello again\r\n'); await wait(6000);
  c('…and now it may speak there', posted('#emoji').length >= 1, out.filter((l) => /#emoji/.test(l)).join(' | '));
  c('!!ai off #emoji silences it again', /AI in #emoji: OFF/.test(await cmd('boss', '!!ai off #emoji')));
  c('!!mod off #emoji switches moderation off for that room only', /Moderation in #emoji: OFF/.test(await cmd('boss', '!!mod off #emoji')));
  c('!!mod on #elsewhere on a room I am not in says how', /!!join #elsewhere first/.test(await cmd('boss', '!!mod on #elsewhere')));
  if (f) console.log(log.slice(-800));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 40000);
