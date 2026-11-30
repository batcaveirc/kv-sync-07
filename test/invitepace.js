// Host mode / ,recruit invite ONE AT A TIME (owner, 2026-11-30: fifteen
// "Emily91 invited …" lines landed in five seconds mid-conversation). A
// person's own ,letin stays instant.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const SRC = ['priya22', 'neha_f30', 'ananya_x', 'kavya', 'riddhi'];
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push([Date.now(), l]);
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n:f 376 Dracula :End\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      const j = /^JOIN (\S+)/.exec(l);
      if (j) for (const c of j[1].split(',')) setTimeout(() => {
        s.write(`:Dracula!b@h JOIN ${c} * :b\r\n`);
        s.write(`:f 353 Dracula = ${c} :@Dracula ${c === '#src' ? SRC.join(' ') : '@Vikram'}\r\n:f 366 Dracula ${c} :End\r\n`);
      }, 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula ${c === '#src' ? SRC.join(' ') : '@Vikram'}\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', './groqstub.js', '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'Vikram', GROQ_API_KEY: '', NICK_ROTATE: 'off',
      RECRUIT_CHANNELS: '#src', RECRUIT_ON: 'on', RECRUIT_FIRST_MIN: '600', INVITE_GAP_SEC: '3', GH_PAT: '',
      AI_STATE_PATH: `${require('os').tmpdir()}/invitepace-${process.pid}.json`,
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  await wait(7000);
  out.length = 0;
  sock.write(':Vikram!v@h PRIVMSG #batcave :,recruit now 3\r\n');
  await wait(9500);
  const inv = out.filter(([, l]) => /^INVITE \S+ #batcave/.test(l));
  const gaps = inv.slice(1).map(([t], i) => t - inv[i][0]);
  c('several invitations were sent', inv.length >= 2, out.map(([, l]) => l).filter((l) => /INVITE|NOTICE Vikram/.test(l)).join(' | ') || log.split('\n').slice(-6).join(' / '));
  c('one at a time, ~3s apart (INVITE_GAP_SEC=3; the send pacer adds jitter)', gaps.length && gaps.every((g) => g >= 2000), `gaps ms: ${gaps.join(', ')}`);
  out.length = 0;
  sock.write(':Vikram!v@h PRIVMSG #batcave :,letin friend1\r\n');
  await wait(1500);
  c(',letin from a person is still instant', out.some(([, l]) => /^INVITE friend1 #batcave/.test(l)));
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
