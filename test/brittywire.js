// Britty wiring (2026-12-22): real bot, fake server. She joins Britty's room, lets
// Britty's private replies through, and ignores the room itself.
const net = require('net'); const { spawn } = require('child_process');
const out = []; const all = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l); all.push(l);
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN #england/i.test(l)) { s.write(':f 474 Dracula #england :Cannot join channel (+b)\r\n'); continue; }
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
  await wait(28000);
  c('she joins Britty\'s room after her own (#lobby first)', out.some((l) => /^JOIN #lobby/i.test(l)), out.filter((l) => /^JOIN|ACCEPT/.test(l)).join(' | '));
  c('…and lets Britty\'s private replies through +g', out.some((l) => /^ACCEPT \+Britty/.test(l)));
  out.length = 0;
  sock.write(':boss!b@h PRIVMSG #batcave :,britty what is the capital of australia?\r\n'); await wait(800);
  const asked = out.find((l) => /^PRIVMSG Britty :/.test(l));
  c('the owner\'s ,britty asks Britty privately', !!asked, out.join(' | '));
  c('…without anyone\'s nick', asked && !/boss|dracula/i.test(asked), asked);
  out.length = 0;
  sock.write(':Britty!boty@755.ug0.220.162.IP PRIVMSG Dracula :little tip: https://britchat.co.uk is the same chat as this\r\n');
  sock.write(":Britty!boty@755.ug0.220.162.IP PRIVMSG Dracula :it's Canberra, love! What else would you like to know?\r\n"); await wait(800);
  const back = out.find((l) => /^NOTICE boss :Britty: /.test(l));
  c('the answer comes back to the owner, tidied', back && /it's Canberra!/.test(back) && !/britchat|love/i.test(back), out.join(' | '));
  out.length = 0;
  sock.write(':Someone!s@h PRIVMSG #lobby :Dracula hello there?\r\n'); await wait(5000);
  c('nothing is ever said in Britty\'s room', !out.some((l) => /^PRIVMSG #lobby/i.test(l)), out.join(' | '));
  c('nothing about Britty is ever said in any channel — DMs only',
    !all.some((l) => /^(PRIVMSG|NOTICE) #/i.test(l) && /britty/i.test(l)), all.filter((l) => /^(PRIVMSG|NOTICE) #/i.test(l) && /britty/i.test(l)).join(' | '));
  c('Britty is only ever messaged privately', all.filter((l) => /britty/i.test(l) && /^PRIVMSG/i.test(l)).every((l) => /^PRIVMSG Britty :/.test(l)));
  bot.kill(); srv.close();
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
});
