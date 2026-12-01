// "/hugs" and friends are actions, not text (owner, 2026-12-01).
// (Setup shared with latestwins.js.) While she is still writing an answer, more lines from the same person do not
// each get their own late reply (owner's chat 2026-12-01: five lines, five
// replies, each ~45s late). She answers their LATEST line once. And a command
// for another bot (".speak …") is not a line to her.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN ${l.match(/^JOIN (\S+)/)[1]} * :b\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @Vikram Ridhima MaverickSpirit90\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', './convostub.js', '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'vikram', GROQ_API_KEY: 'test', GEMINI_API_KEY: '', NICK_ROTATE: 'off',
      AI_STATE_PATH: `${require('os').tmpdir()}/latest-${process.pid}.json`, TYPING_MAX_MS: '0', CONVO_STUB_DELAY_MS: '2500', YOUTUBE_API_KEY: 'yt', ACTION_CHANCE: '1', CONVO_STUB_ACTION: '1', CONVO_STUB_ACTION_TEXT: '/hugs you tightly babe',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const room = () => out.filter((l) => /^PRIVMSG #batcave /.test(l));
  const say = (t) => sock.write(`:Vikram!v@h PRIVMSG #batcave :${t}\r\n`);
  await wait(6000);
  out.length = 0;
  say('hi Dracula'); await wait(9000);
  // Owner's chat 2026-12-01: "/hugs you tightly babe" reached the room as text.
  c('"/hugs you tightly babe" goes out as a real action', room().some((l) => /:\x01ACTION hugs you tightly babe\x01$/.test(l)), JSON.stringify(room()));
  c('…and no "/hugs" text reaches the room', !room().some((l) => /:\/hugs/.test(l)), JSON.stringify(room()));
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
