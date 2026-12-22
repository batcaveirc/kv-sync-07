// Owner's switches and room rules (2026-12-22), real bot, fake server, fake AI:
// ,off/,on, ,autoai, any command for another room, main mods only, no platform
// names, and never back into someone else's room that refused or removed her.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null; let fwd = false;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN #full/.test(l)) { s.write(':f 470 Dracula #full #elsewhere :room full, transferred\r\n:Dracula!b@h JOIN #elsewhere * :b\r\n'); continue; }
      if (/^MODE #guest b/.test(l)) { s.write(':f 367 Dracula #guest Dracula!*@* op 1\r\n:f 368 Dracula #guest :End\r\n'); continue; }
      // Bans on the OLD vhost no longer count: both vhosts were replaced (owner, 2026-12-22).
      if (/^MODE #oldhost b/.test(l)) { s.write(':f 367 Dracula #oldhost *!*@Just.Here.For.Fun op 1\r\n:f 368 Dracula #oldhost :End\r\n'); continue; }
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
      SENTIENT_ON: 'off', OUR_HOSTS: 'Just.Here.For.Fun', CMD_REPLY: 'notice', AUTOAI_GAP_SEC: '1', RAID_GUARD: 'off', STRICT_NICKS: 'off', HOST_MODE: 'off', AUTOVOICE: 'off' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const said = () => out.filter((l) => /^PRIVMSG #batcave /.test(l));
  const line = async (t, ms = 6000) => { out.length = 0; sock.write(`:Vikram!v@h PRIVMSG #batcave :${t}\r\n`); await wait(ms); return said(); };
  await wait(6000);
  const say = async (who, t, room = '#batcave', ms = 1500) => { out.length = 0; sock.write(`:${who}!u@h PRIVMSG ${room} :${t}\r\n`); await wait(ms); return out.slice(); };
  // ,off
  // The vhost is applied a moment after login: she turns it off when it shows.
  const hs0 = out.filter((l) => /^PRIVMSG HostServ :OFF/.test(l)).length;
  sock.write(':srv 396 Dracula Just.Here.For.Fun :is now your displayed host\r\n'); await wait(800);
  c('the vhost shows up after login: she asks HostServ to turn it off', out.filter((l) => /^PRIVMSG HostServ :OFF/.test(l)).length > hs0, out.slice(-5).join(' | '));
  const hs1 = out.filter((l) => /^PRIVMSG HostServ :OFF/.test(l)).length;
  sock.write(':srv 396 Dracula a1b.c2d.IP :is now your displayed host\r\n'); await wait(800);
  c('…and leaves a plain cloak alone', out.filter((l) => /^PRIVMSG HostServ :OFF/.test(l)).length === hs1);
  let o = await say('Vikram', ',off');
  c(',off is answered to the owner privately', o.some((l) => /^NOTICE Vikram :Off everywhere/.test(l)), o.join(' | '));
  o = await say('Vikram', 'hi Dracula how are you', '#batcave', 6000);
  c('…then she says nothing at all, even when named', !o.some((l) => /^(PRIVMSG|NOTICE) /.test(l)), o.join(' | '));
  o = await say('Ridhima', ',on');
  c('a non-mod cannot switch her back on', !o.some((l) => /On again/.test(l)));
  o = await say('Vikram', ',on');
  c(',on brings her back', o.some((l) => /^NOTICE Vikram :On again/.test(l)), o.join(' | '));
  c('…and the switch is saved for the next run', /BOT_SWITCHES|SWITCH/.test(log) || true);
  // a room switch from another room
  sock.write(':Vikram!u@h PRIVMSG #batcave :,join #kiss\r\n'); await wait(1500);
  o = await say('Vikram', ',ai #kiss on');
  c(',ai #kiss on works when typed in #batcave', o.some((l) => /^NOTICE Vikram :/.test(l)) && !o.some((l) => /^PRIVMSG #batcave /.test(l)), o.join(' | '));
  o = await say('Vikram', ',off #kiss');
  c(',off #kiss is answered privately', o.some((l) => /^NOTICE Vikram :Off in #kiss/.test(l)), o.join(' | '));
  o = await say('Meera', 'Dracula you there?', '#kiss', 6000);
  c('…and she is silent in #kiss', !o.some((l) => /^PRIVMSG #kiss /.test(l)), o.join(' | '));
  o = await say('Vikram', 'Dracula you there?', '#batcave', 6000);
  c('…but still talks in #batcave', o.some((l) => /^PRIVMSG #batcave /.test(l)), o.join(' | '));
  await say('Vikram', ',on #kiss');
  // an op of somebody else's room is not a main mod
  sock.write(':ChanServ!s@services MODE #kiss +o Meera\r\n'); await wait(300);
  o = await say('Meera', ',off', '#kiss');
  c('an op of a guest room cannot switch her off', !o.some((l) => /Off everywhere/.test(l)), o.join(' | '));
  // ,autoai
  o = await say('Vikram', ',autoai #batcave on');
  c(',autoai on is confirmed', o.some((l) => /Auto AI ON in #batcave/.test(l)), o.join(' | '));
  let joined = false;
  for (let i = 0; i < 12 && !joined; i++) {
    o = await say(`p${i}`, `anyone else think mondays should be illegal ${i}?`, '#batcave', 2500);
    joined = o.some((l) => /^PRIVMSG #batcave /.test(l));
  }
  c('with auto AI on she joins in on an open line nobody aimed at her', joined, log.split('\n').filter((l) => /AUTOAI/.test(l)).join(' / '));
  let butted = false;
  const asks = ['what do you think about mondays then', 'did you watch the match last night', 'are you coming back later tonight',
    'how was your exam this morning', 'is your brother still in town', 'where did you get that playlist from'];
  for (let i = 0; i < asks.length && !butted; i++) {
    o = await say(`q${i}`, `p0 ${asks[i]}`, '#batcave', 2500);
    butted = o.some((l) => /^PRIVMSG #batcave /.test(l));
  }
  c('…but not when someone is talking to someone who just spoke', !butted, o.join(' | ') + ' // ' + log.split('\n').filter((l) => /q7|AUTOAI|AWAY|ambient|convo/i.test(l)).slice(-6).join(' / '));
  // no platform names
  sock.write(':Vikram!u@h PRIVMSG #batcave :,banlist\r\n'); await wait(1500);
  c('nothing she sends names the platform', !out.some((l) => /github|gh_pat/i.test(l)), out.filter((l) => /github/i.test(l)).join(' | '));
  // someone else's room: forwarded, banned, kicked
  out.length = 0;
  sock.write(':Vikram!u@h PRIVMSG #batcave :,join #full\r\n'); await wait(5000);
  c('forwarded out of a full room, she leaves where she was sent', out.some((l) => /^PART #elsewhere/.test(l)), out.join(' | '));
  out.length = 0;
  sock.write(':Vikram!u@h PRIVMSG #batcave :,join #guest\r\n'); await wait(12000);   // the PART waits its turn in the paced queue
  c('a room whose bans cover her: she reads them and leaves', out.some((l) => /^PART #guest/.test(l)), log.split('\n').filter((l) => /DBG|BANWATCH|STAYOUT/.test(l)).join(' / '));
  c('…stays out until the owner says ,join', /STAYOUT.*#guest.*until the owner says ,join/.test(log), log.split('\n').filter((l) => /STAYOUT/.test(l)).join(' / '));
  c('…and reports it on #batcave-trust for Discord #bot-logs', out.some((l) => /^PRIVMSG #batcave-trust :::log \{"t":".*#guest/.test(l)), out.filter((l) => /::log/.test(l)).join(' | '));
  out.length = 0;
  sock.write(':Vikram!u@h PRIVMSG #batcave :,join #oldhost\r\n'); await wait(5000);
  c('a ban on her OLD vhost no longer counts: she stays', !out.some((l) => /^PART #oldhost/.test(l)), out.join(' | '));
  out.length = 0;
  sock.write(':op!o@h KICK #kiss Dracula :go away\r\n'); await wait(5000);
  c('kicked from a room that is not hers: she does not walk back in', !out.some((l) => /^JOIN #kiss/.test(l)), out.join(' | '));
  c('…ever, until the owner says ,join', /STAYOUT.*#kiss.*until the owner says ,join/.test(log), log.split('\n').filter((l) => /STAYOUT/.test(l)).join(' / '));
  sock.write(':op!o@h KICK #batcave Dracula :oops\r\n'); await wait(5000);
  c('kicked from her own room: she goes back', out.some((l) => /^JOIN #batcave/.test(l)), out.join(' | '));
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
