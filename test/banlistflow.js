// The ban list kept on GitHub (owner, 2026-11-29): import the channel's bans, save,
// THEN clear them; kick matching joiners; ,trust add lifts an entry.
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
        s.write(`:f 353 Dracula = ${c} :@Dracula @boss @lucifer riya pinto\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
      if (/^MODE #batcave \+b$/.test(l)) {
        for (const m of ['*!*@bad.one', 'spammer!*@*', 'R:riya#emoji', 'm:*!*@muted.host'])
          s.write(`:f 367 Dracula #batcave ${m} lucifer 1700000000\r\n`);
        s.write(':f 368 Dracula #batcave :End of channel ban list\r\n');
      }
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', `${__dirname}/ghstub.js`, '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', WHITELIST: 'riya', GH_PAT: 'tok', GITHUB_REPOSITORY: 'o/r', BANLIST: '[{"m":"*!*@old.saved.host","r":"x"}]', GROQ_API_KEY: 'k',
      GEMINI_API_KEY: '', OUR_HOSTS: 'Sat.Chit.Ananda', TRUST_CHANNEL: '#batcave-trust', TRUST_BUS_CHANNEL: '',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_ROOMS: 'off', DAILY_TOPIC: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const kicked = (n) => out.some((l) => new RegExp(`^KICK #batcave ${n} `).test(l));
  await wait(7000);
  c('the saved list is loaded at start', /\[BANLIST\] 1 entry loaded/.test(log), log.slice(0, 400));
  out.length = 0;
  sock.write(':boss!b@h PRIVMSG #batcave :,banlist import\r\n'); await wait(4000);
  const writes = log.split('\n').filter((l) => /\[GHSTUB\] PATCH/.test(l));
  c('the plain bans are saved to GitHub', writes.length >= 1 && /bad\.one/.test(writes[0]) && /spammer/.test(writes[0]), writes.join(' | '));
  c('redirects and extbans are NOT moved', !/R:riya|muted\.host/.test(writes.join(' ')));
  const cleared = out.filter((l) => /^MODE #batcave -b+ /.test(l)).join(' ');
  c('only after saving, the plain bans are cleared from the channel', /\*!\*@bad\.one/.test(cleared) && /spammer!\*@\*/.test(cleared), cleared);
  c('redirects and extbans stay in the channel', !/R:riya|muted/.test(cleared));
  // 2026-11-29: the import's own -b lines were read as a moderator lifting each
  // ban and 197 AKICK entries were deleted. Never again.
  await wait(3000);
  c('clearing them never deletes anything from ChanServ AKICK', !out.some((l) => /AKICK #batcave DEL/i.test(l)),
    out.filter((l) => /AKICK/.test(l)).join(' | '));
  c('the owner gets a summary', out.some((l) => /^NOTICE boss :.*Ban list: 4 found.*2 new saved.*2 left in the channel/.test(l)), out.filter((l)=>/NOTICE boss/.test(l)).join(' | '));
  out.length = 0;
  sock.write(':troll!t@bad.one JOIN #batcave * :x\r\n'); await wait(2500);
  c('someone matching the list is kicked on arrival', kicked('troll'), out.filter((l) => /KICK/.test(l)).join(' | '));
  sock.write(':riya!r@bad.one JOIN #batcave * :x\r\n'); await wait(2500);
  c('a trusted regular is never kicked by it', !kicked('riya'));
  out.length = 0;
  sock.write(':boss!b@h PRIVMSG #batcave :,trust add *!*@bad.one\r\n'); await wait(2500);
  c(',trust add <mask> lifts it from the list', out.some((l) => /Lifted from the ban list: \*!\*@bad\.one/.test(l)), out.filter((l)=>/NOTICE boss/.test(l)).join(' | '));
  out.length = 0;
  sock.write(':troll!t@bad.one JOIN #batcave * :x\r\n'); await wait(2500);
  c('…and they can come back in', !kicked('troll'));
  c('a normal user cannot see or use it', /Access denied/.test(await (async () => { out.length = 0; sock.write(':pinto!p@h PRIVMSG #batcave :,banlist\r\n'); await wait(1200); return out.join(' '); })()));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); if (f) console.log(log.split("\n").filter(l=>!/AI layer|Nick rotation|Pollinations/.test(l)).slice(-25).join("\n")); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 60000);
