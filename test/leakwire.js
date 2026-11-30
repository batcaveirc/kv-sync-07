// End to end, through the real bot: an AI service that answers with its own
// billing notice must never reach the room (live 2026-11-30, "say something
// stupid about medico Sophie71" got Pollinations' "needs a paid balance ...
// Top up" posted in #batcave). Also: no AI detail to a non-owner's ,status.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN ${l.match(/^JOIN (\S+)/)[1]} * :b\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @Vikram %Modi Sophie71\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', './noticestub.js', '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'Vikram', GROQ_API_KEY: 'test', GEMINI_API_KEY: '',
      POLLINATIONS_API_KEY: 'test', OPENROUTER_API_KEY: '', VENICE_API_KEY: '', NICK_ROTATE: 'off',
      AI_STATE_PATH: `${require('os').tmpdir()}/leakwire-${process.pid}.json`, TYPING_MAX_MS: '0',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const leaky = (l) => /balance|top.?up|pollinations|HTTP \d|service notice|no credit/i.test(l);
  await wait(6000);
  out.length = 0;
  sock.write(':Vikram!v@h PRIVMSG #batcave :Dracula say something stupid about medico Sophie71\r\n');
  sock.write(':Sophie71!s@h PRIVMSG #batcave :Dracula hi how are you\r\n');
  await wait(9000);
  const toRoom = out.filter((l) => /^(PRIVMSG|NOTICE) #/.test(l));
  c('the billing notice never reaches the room', !toRoom.some(leaky), toRoom.filter(leaky).join(' | '));
  c('the log says why there was no answer', /service notice/.test(log), log.split('\n').filter((l) => /\[AI\]/.test(l)).slice(-3).join(' / '));
  out.length = 0;
  sock.write(':Modi!m@h PRIVMSG #batcave :,status\r\n');
  await wait(3000);
  const modSaw = out.filter((l) => /^(PRIVMSG|NOTICE) Modi /.test(l)).join(' | ');
  c('a moderator\'s ,status shows no provider detail', modSaw && !leaky(modSaw), modSaw || '(no answer)');
  out.length = 0;
  sock.write(':Vikram!v@h PRIVMSG #batcave :,status\r\n');
  await wait(3000);
  const ownerSaw = out.filter((l) => /^(PRIVMSG|NOTICE) Vikram /.test(l)).join(' | ');
  c('the owner still gets the real reason privately', /notice|credit|offline|down/i.test(ownerSaw), ownerSaw || '(no answer)');
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
