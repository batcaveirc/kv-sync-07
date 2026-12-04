// While she is still writing an answer, more lines from the same person do not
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
      AI_STATE_PATH: `${require('os').tmpdir()}/latest-${process.pid}.json`, TYPING_MAX_MS: '0', CONVO_STUB_DELAY_MS: '2500', YOUTUBE_API_KEY: 'yt', ACTION_CHANCE: '1', CONVO_STUB_ACTION: '1', CONVO_STUB_ACTION_TEXT: 'roya koji /me throws a pillow at vikram', MEMORY_KEY: 'b'.repeat(64),
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const room = () => out.filter((l) => /^PRIVMSG #batcave /.test(l));
  const say = (t) => sock.write(`:Vikram!v@h PRIVMSG #batcave :${t}\r\n`);
  await wait(6000);
  out.length = 0;
  say('hi Dracula'); await wait(400); say('Dracula you there'); await wait(400); say('Dracula restart ho gyi kya');
  await wait(9000);
  c('three quick lines while she is writing get ONE reply, not three', room().length === 1, room().join(' | '));
  // Owner 2026-12-01: "/me" like real chatters. With ACTION_CHANCE=1 the first
  // reply may be an action: it must go out as a real IRC ACTION, no "nick:".
  // The owner's exact shape (2026-12-01): a name BEFORE /me. Still a real action,
  // and nothing of the name or "/me" reaches the room as text.
  c('an action goes out as a real /me (CTCP ACTION), even with a name before it',
    room().some((l) => /:\x01ACTION throws a pillow at vikram\x01$/.test(l)) && !room().some((l) => /\/me|roya koji/.test(l)), JSON.stringify(room()));
  c('…and she says why in the log', /answering their latest line instead/.test(log));
  // Owner 2026-12-01: "Never use fancy Unicode fonts or mIRC color codes."
  c('her chat is plain text: no colour codes, no fancy letters', room().length > 0
    && room().every((l) => !/[\x02\x03\x1d\x1f]/.test(l) && !/[\u{1D400}-\u{1D7FF}]/u.test(l)), room().join(' | '));
  out.length = 0;
  say('.speak mere se baat karo na'); await wait(5000);
  c('a command for another bot is not answered as chat', room().length === 0, room().join(' | '));
  // Owner's chat 2026-12-01: "drop that arjijt new song" got a made-up
  // "placeholder" link. A song request gets a real one from YouTube.
  out.length = 0;
  say('Dracula drop that arjijt new song'); await wait(4000);
  c('a song request posts a real YouTube link', room().some((l) => /youtu\.be\/REAL123/.test(l)), room().join(' | '));
  // …and a line that answers somebody ELSE who just turned to him is not hers.
  await wait(1000);
  say('Dracula hey'); await wait(4000);
  sock.write(':MaverickSpirit90!m@h PRIVMSG #batcave :Vikram why bored\r\n'); await wait(500);
  out.length = 0;
  say('konsi baat'); await wait(5000);
  c('"konsi baat" after MaverickSpirit turned to him is left to them', room().length === 0, room().join(' | '));
  // Owner 2026-12-04: tell her by name and she remembers; ,memory shows it.
  out.length = 0;
  say('Dracula from now on be extra sweet to newcomers'); await wait(1500);
  c('the owner telling her something by name is acknowledged privately, not answered as chat',
    out.some((l) => /^NOTICE vikram :got it/i.test(l)) && !out.some((l) => /^PRIVMSG #batcave /.test(l)), out.join(' | '));
  out.length = 0;
  say(',memory'); await wait(1500);
  c(',memory shows what she was told', out.some((l) => /Memory: 1 instruction/.test(l)), out.join(' | '));
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
