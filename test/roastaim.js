// "Emily91 roast TheRealestTee" roasted the owner who asked, then denied it
// (live 2026-11-30 10:26). A request about somebody else must hit them.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN ${l.match(/^JOIN (\S+)/)[1]} * :b\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @Vikram TheRealestTee\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', './roaststub.js', '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'Vikram', GROQ_API_KEY: 'test', GEMINI_API_KEY: '', NICK_ROTATE: 'off',
      AI_STATE_PATH: `${require('os').tmpdir()}/roastaim-${process.pid}.json`, TYPING_MAX_MS: '0',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  await wait(6000);
  out.length = 0;
  sock.write(':Vikram!v@h PRIVMSG #batcave :Dracula roast TheRealestTee\r\n');
  await wait(8000);
  const strip = (l) => l.replace(/\x03\d{0,2}(,\d{1,2})?|[\x02\x0f\x1d\x1f]/g, '');
  const said = out.filter((l) => /^PRIVMSG #batcave /.test(l)).map(strip).join(' | ');
  c('the roast is aimed at TheRealestTee', /PRIVMSG #batcave :TheRealestTee, /.test(said), said || log.split('\n').filter((l) => /AI/.test(l)).slice(-4).join(' / '));
  c('and not addressed to / aimed at Vikram', said && !/Vikram/.test(said), said);
  out.length = 0;
  sock.write(':Vikram!v@h PRIVMSG #batcave :Dracula what time is it there\r\n');
  await wait(8000);
  const plain = out.filter((l) => /^PRIVMSG #batcave /.test(l)).join(' | ');
  c('an ordinary question still answers the speaker', /Vikram/.test(plain), plain);
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
