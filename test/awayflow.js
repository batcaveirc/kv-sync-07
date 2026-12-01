// Owner away (owner, 2026-11-29): with Vikram/Vampire absent the bot answers mentions
// of him and joins in unprompted; with him present it stays quiet unless addressed.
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
        s.write(`:f 353 Dracula = ${c} :@Dracula @Vikram @lucifer megha pinto\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  // AWAY_OURS_QUIET_MS: since 725f55f her own lines are in the room record, so the
  // 45s "don't speak twice in a row" guard now (rightly) sees her answer to megha
  // 3s before the free-join case. The test shortens the guard instead of waiting.
  const bot = spawn('node', ['-r', `${__dirname}/chatstub.js`, '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'vikram,vampire', AWAY_FREE_CHANCE: '1', AWAY_FREE_GAP_MS: '60000', AWAY_OURS_QUIET_MS: '1000', TYPING_MAX_MS: '0', GROQ_API_KEY: 'k', GEMINI_API_KEY: '',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const cmd = async (who, t) => { out.length = 0; sock.write(`:${who}!u@h PRIVMSG #batcave :${t}\r\n`); await wait(1200);
    return out.filter((l) => l.startsWith(`NOTICE ${who}`)).join(' | '); };
  await wait(6000);
  const room = () => out.filter((l) => l.startsWith('PRIVMSG #batcave '));
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #batcave :where is vikram today\r\n'); await wait(3000);
  sock.write(':pinto!p@h PRIVMSG #batcave :anyone watched the match\r\n'); await wait(3000);
  c('with the owner in the room, mentions and chatter get no unprompted reply', room().length === 0, room().join(' | '));
  sock.write(':Vikram!v@h PART #batcave :bye\r\n'); await wait(800);
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #batcave :where is vikram today\r\n'); await wait(3500);
  c('owner gone: a mention of him is answered, to the person', room().some((l) => /:\S*megha/.test(l) || /megha/.test(l)), room().join(' | ') || log.split('\n').filter((l)=>/AWAY|AI/.test(l)).slice(-4).join(' | '));
  out.length = 0;
  sock.write(':pinto!p@h PRIVMSG #batcave :anyone watched the match\r\n'); await wait(3500);
  c('owner gone: it joins a conversation on its own', room().length >= 1, room().join(' | ') || log.split('\n').filter((l)=>/AWAY/.test(l)).slice(-3).join(' | '));
  out.length = 0;
  sock.write(':pinto!p@h PRIVMSG #batcave :megha: you watched it?\r\n'); await wait(3000);
  c('…but never butts into a line aimed at someone else', room().length === 0, room().join(' | '));
  sock.write(':Vikram!v@h JOIN #batcave * :x\r\n'); await wait(800);
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #batcave :vikram is back!\r\n'); await wait(3000);
  c('owner back: it goes quiet again', room().length === 0, room().join(' | '));
  if (f) console.log(log.split("\n").filter((l)=>/AWAY|HOST|AI\]|CMD/.test(l)).slice(-15).join("\n"));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 40000);
