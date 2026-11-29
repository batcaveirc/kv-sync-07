// Help by role (owner, 2026-11-29): normal users see only their commands and are
// never told the mod/owner lists exist; !!info about others is for mods.
const net = require('net'); const { spawn } = require('child_process');
const out = []; let sock = null;
const srv = net.createServer((s) => { sock = s; s.on('error', () => {}); let buf = '';
  s.on('data', (d) => { buf += d.toString(); const L = buf.split('\r\n'); buf = L.pop();
    for (const l of L) { if (!l.trim()) continue; out.push(l);
      if (/^CAP REQ/.test(l)) s.write(':f CAP * ACK :extended-join account-notify multi-prefix server-time\r\n');
      if (/^NICK/.test(l)) setTimeout(() => s.write(':f 001 Dracula :hi\r\n'), 30);
      if (/^PING/.test(l)) s.write('PONG :x\r\n');
      if (/^JOIN (\S+)/.test(l)) setTimeout(() => s.write(`:Dracula!b@h JOIN :${l.match(/^JOIN (\S+)/)[1]}\r\n`), 20);
      if (/^NAMES (\S+)/.test(l)) { const c = l.match(/^NAMES (\S+)/)[1];
        s.write(`:f 353 Dracula = ${c} :@Dracula @boss @lucifer megha\r\n:f 366 Dracula ${c} :End\r\n`); }
      if (/^WHO (\S+)/.test(l)) s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
    } });
});
srv.listen(0, '127.0.0.1', async () => {
  const bot = spawn('node', ['-r', `${__dirname}/groqstub.js`, '../action-bot.js'], { cwd: __dirname,
    env: { ...process.env, IRC_SERVER: '127.0.0.1', IRC_PORT: String(srv.address().port), IRC_TLS: 'off',
      IRC_NICK: 'Dracula', IRC_CHANNEL: '#batcave', OWNERS: 'boss', GROQ_API_KEY: 'k', GEMINI_API_KEY: '',
      SENTIENT_ON: 'off', RAID_GUARD: 'off', STRICT_NICKS: 'off' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bot.stdout.on('data', (d) => { log += d; }); bot.stderr.on('data', (d) => { log += d; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
  const cmd = async (who, t) => { out.length = 0; sock.write(`:${who}!u@h PRIVMSG #batcave :${t}\r\n`); await wait(1200);
    return out.filter((l) => l.startsWith(`NOTICE ${who}`)).join(' | '); };
  await wait(6000);
  const user = await cmd('megha', '!!help');
  c('a normal user sees their commands', /!!seen/.test(user) && /!!help fun/.test(user), user);
  c('…and nothing about mod or owner lists', !/help mods|help owner|banlist|!!ai |nsfw|aicheck/.test(user), user);
  const userMods = await cmd('megha', '!!help mods');
  c('asking for !!help mods as a normal user reveals nothing', !/kick|ban|Room|Bot/.test(userMods) && /!!help fun/.test(userMods), userMods);
  const userOwner = await cmd('megha', '!!help owner');
  c('nor does !!help owner', !/ai on|banlist|nsfw/.test(userOwner), userOwner);
  const mod = await cmd('lucifer', '!!help mods');
  c('a mod sees the mod commands', /Ban list/.test(mod) && /!!mod on\|off/.test(mod), mod.slice(0, 300));
  c('…but not the owner-only ones', !/!!ai on #room|!!nsfw on|!!aicheck|banlist import/.test(mod), mod);
  c('a mod is pointed at !!help mods, not !!help owner', /help mods/.test(await cmd('lucifer', '!!help')) && !/help owner/.test(await cmd('lucifer', '!!help')));
  const own = await cmd('boss', '!!help owner');
  c('the owner sees where the bot speaks and the owner switches', /only #batcave/.test(own) && /!!ai on #room/.test(own) && /banlist import/.test(own) && /aicheck/.test(own), own);
  c('a normal user cannot look up someone else with !!info', /for the operators/.test(await cmd('megha', '!!info lucifer')));
  c('…but can look themselves up', /megha/i.test(await cmd('megha', '!!info')));
  c('a mod can look anyone up', /lucifer|megha/i.test(await cmd('lucifer', '!!info megha')) && !/for the operators/.test(await cmd('lucifer', '!!info megha')));
  if (f) console.log(log.slice(-800));
  console.log(f ? `\n${f} FAILED` : '\nALL PASS'); bot.kill('SIGKILL'); process.exit(f ? 1 : 0);
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 40000);
