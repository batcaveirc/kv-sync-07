// ,img / ,speak through the real bot: the room gets the link; refusals are private.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null; let capReq = '';
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^CAP REQ/.test(l)) capReq = l;
      if (/^CAP REQ/.test(l)) s.write(':f CAP * ACK :extended-join account-notify multi-prefix server-time message-tags\r\n');
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN :${l.match(/^JOIN (\S+)/)[1]}\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @boss @lucifer megha\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', `${__dirname}/mediastub.js`, '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', GROQ_API_KEY: 'k', CLOUDFLARE_API_TOKEN: 'cf', CLOUDFLARE_ACCOUNT_ID: 'acct', GEMINI_API_KEY: '',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const cmd = async (who, t) => { out.length = 0; sock.write(`:${who}!u@h PRIVMSG #batcave :${t}\r\n`); await wait(1200);
    return out.filter((l) => l.startsWith(`NOTICE ${who}`)).join(' | '); };
  await wait(6000);
  const room = () => out.filter((l) => l.startsWith('PRIVMSG #batcave '));
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #batcave :,img a bat over Mumbai at night\r\n'); await wait(2500);
  // CHANGED ON PURPOSE 2026-12-01: pictures go to the room's file service
  // first (shown in place in the web chat), like Andromeda's .img.
  const pic = /https:\/\/kiwiirc\.hybridirc\.com\/files\/\S+\/img\.jpg|https:\/\/litter\.catbox\.moe\/zz9\.jpg/;
  c('a picture is posted in the room as a link, naming who asked', room().some((l) => /megha.*🎨/.test(l) && pic.test(l)), room().join(' | '));
  c('the link itself is not restyled (still clickable)', room().some((l) => pic.test(l) && !/\x03/.test(l)));
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #batcave :,speak hello everyone\r\n'); await wait(2500);
  // 2026-11-30: voice goes to the room's own file service and carries the web
  // chat's audio tag, so it shows as a player (a bare link only offered a
  // download). The tag rides in front of PRIVMSG, so look for it on any line.
  const vl = out.filter((l) => /PRIVMSG #batcave :.*🔊/.test(l));
  c('a voice clip is posted as a room-file link', vl.some((l) => /🔊.*https:\/\/kiwiirc\.hybridirc\.com\/files\/abc123\/voice\.(mp3|wav)/.test(l)), out.join(' | ').slice(-400));
  c('it carries the audio tag the web chat plays', vl.some((l) => /^@\+kiwiirc\.com\/fileuploader=\{"size":\d+,"type":"audio\/(mpeg|wav)"\} PRIVMSG #batcave /.test(l)), vl.join(' | '));
  c('message-tags is requested', /message-tags/.test(capReq), capReq);
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #batcave :,img nude woman\r\n'); await wait(1500);
  c('an explicit picture outside an adult room is refused privately', !room().length && out.some((l) => /^NOTICE megha :.*adult room/.test(l)), out.join(' | '));
  out.length = 0;
  sock.write(':megha!m@h PRIVMSG #batcave :,img a cat\r\n'); await wait(600);
  sock.write(':megha!m@h PRIVMSG #batcave :,img a dog\r\n'); await wait(600);
  // A refused request does not count, so this is her fourth real picture.
  sock.write(':megha!m@h PRIVMSG #batcave :,img a fox\r\n'); await wait(2500);
  c('the hourly limit answers privately when used up', out.some((l) => /^NOTICE megha :.*your 3 for this hour/.test(l)), out.filter((l)=>/NOTICE megha/.test(l)).join(' | '));
  const h = await cmd('megha', ',help');
  c(',help tells normal users about ,img and ,speak', /,img/.test(h) && /,speak/.test(h), h);
  if (f) console.log(log.slice(-800));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 40000);
