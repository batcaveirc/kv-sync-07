// A conversation carries on without her name in every line (owner,
// 2026-11-30: "hi umbra9" -> "how will we do that" went unanswered, and
// "all good claire24 you" got nothing). Real bot, fake server, fake AI.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN ${l.match(/^JOIN (\S+)/)[1]} * :b\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @Vikram Ridhima Umbra9\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', './convostub.js', '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', GROQ_API_KEY: 'test', GEMINI_API_KEY: '', NICK_ROTATE: 'off',
      AI_STATE_PATH: `${require('os').tmpdir()}/convo-${process.pid}.json`, TYPING_MAX_MS: '0', FLEET_NICKS: 'Umbra9',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const said = () => out.filter((l) => /^PRIVMSG #batcave /.test(l));
  const line = async (t, ms = 6000) => { out.length = 0; sock.write(`:Vikram!v@h PRIVMSG #batcave :${t}\r\n`); await wait(ms); return said(); };
  await wait(6000);
  c('"hi Dracula" is answered', (await line('hi Dracula')).length > 0);
  c('the next line, without her name, is answered too', (await line('how will we do that')).length > 0,
    log.split('\n').slice(-8).join(' / '));
  c('a line that turns to somebody else is left to them', (await line('ridhima what do you think')).length === 0);
  await line('ok Dracula back to you');
  out.length = 0;
  sock.write(':Umbra9!u@Keeping.The.Night.Company PRIVMSG #batcave :Vikram, the night is young\r\n');
  await wait(500);
  c('once the other bot answers him, the conversation is not hers to continue', (await line('haha nice')).length === 0);
  // Owner's transcript 2026-11-30: "stop talking to me now" and she carried on.
  await wait(2500);
  c('"Dracula hey" starts a fresh conversation', (await line('Dracula hey')).length > 0);
  c('a bare "im good" is not answered (people do not answer acknowledgements)', (await line('im good')).length === 0);
  c('"stop talking to me now" gets no reply', (await line('stop talking to me now')).length === 0);
  c('and she stays quiet after it', (await line('what a weirdo')).length === 0);
  c('until he calls her by name again', (await line('Dracula ok come back')).length > 0);
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
