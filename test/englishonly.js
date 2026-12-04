// DarkClaw is American: a reply that comes out Hinglish is retried in English
// and never reaches the room (room record 2-4 Dec: two Hinglish slips).
// Real bot, fake server, fake AI.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN ${l.match(/^JOIN (\S+)/)[1]} * :b\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :${c === '#kiss' ? 'Dracula vikram meera' : '@Dracula @Vikram Ridhima Umbra9'}\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', './convostub.js', '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss,vikram', GROQ_API_KEY: 'test', GEMINI_API_KEY: '', NICK_ROTATE: 'off',
      AI_STATE_PATH: `${require('os').tmpdir()}/convo-${process.pid}.json`, TYPING_MAX_MS: '0', CONVO_STUB_HINGLISH: '1', FLEET_NICKS: 'Umbra9',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const said = () => out.filter((l) => /^PRIVMSG #batcave /.test(l));
  const line = async (t, ms = 6000) => { out.length = 0; sock.write(`:Vikram!v@h PRIVMSG #batcave :${t}\r\n`); await wait(ms); return said(); };
  await wait(6000);
  out.length = 0;
  sock.write(':meera!m@h PRIVMSG #batcave :Dracula how was your day\r\n'); await wait(5000);
  const room = out.filter((l) => /^PRIVMSG #batcave :/.test(l));
  c('the room gets her English retry', room.some((l) => /long day/.test(l)), room.join(' | ') || log.split('\n').slice(-5).join(' / '));
  c('…and never the Hinglish first try', !room.some((l) => /arre yaar/.test(l)), room.join(' | '));
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
