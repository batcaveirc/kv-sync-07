// Punishment output (owner, 2026-11-28): the room sees a roast, never the reason;
// the offender gets ATTACKER_NOTICES; the mods get the reason privately.
const net=require('net'); const {spawn}=require('child_process');
let PORT = 0;   /* the OS assigns one on listen — see below */ const out=[]; let sock=null;
const srv=net.createServer((s)=>{sock=s; s.on('error',()=>{});let buf='';
 s.on('data',(d)=>{buf+=d.toString();const L=buf.split('\r\n');buf=L.pop();
  for(const l of L){if(!l.trim())continue;out.push(l);
   if(/^CAP REQ/.test(l))s.write(':f CAP * ACK :extended-join account-notify multi-prefix server-time\r\n');
   if(/^NICK/.test(l))setTimeout(()=>s.write(':f 001 Dracula :hi\r\n'),30);
   if(/^PING/.test(l))s.write('PONG :x\r\n');
   if(/^JOIN (\S+)/.test(l))setTimeout(()=>s.write(`:Dracula!b@h JOIN :${l.match(/^JOIN (\S+)/)[1]}\r\n`),20);
   if(/^NAMES (\S+)/.test(l)){const c=l.match(/^NAMES (\S+)/)[1];
     s.write(`:f 353 Dracula = ${c} :@Dracula vikram joker\r\n:f 366 Dracula ${c} :End\r\n`);}
   if(/^WHO (\S+)/.test(l))s.write(`:f 315 Dracula ${l.match(/^WHO (\S+)/)[1]} :End\r\n`);
   if(/^PRIVMSG ChanServ :INFO (\S+)/.test(l)){const c=l.match(/INFO (\S+)/)[1];
     s.write(`:ChanServ!s@services NOTICE Dracula :Information on ${c}: Founder Vlkram\r\n`);}
  }});
});
srv.listen(0,'127.0.0.1', async() => {
  PORT = srv.address().port;

 const bot=spawn('node',['-r',`${__dirname}/groqstub.js`,'../action-bot.js'],{
   env:{...process.env,IRC_SERVER:'127.0.0.1',IRC_PORT:String(PORT),IRC_TLS:'off',
     IRC_NICK:'Dracula',IRC_CHANNEL:'#batcave',OWNERS:'boss',WHITELIST:'vikram',
     MODERATED_ROOMS:'#batcave',DEVOICE_MINUTES:'1',WARN_LIMIT:'3',
     WARN_LIMIT_REGISTERED:'2',KICK_UNREGISTERED:'off',
     ATTACKER_NOTICES:'{nick} first message {outcome}, {nick} second message {outcome}, {nick} third message {outcome}',
     GROQ_API_KEY:'k',SENTIENT_ON:'off',RAID_GUARD:'off',STRICT_NICKS:'off',AUTO_VOICE:'on'},
   stdio:['ignore','pipe','pipe']});
 let log='';bot.stdout.on('data',d=>{log+=d});bot.stderr.on('data',d=>{log+=d});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const R=[];const check=(n,ok,d='')=>R.push([n,ok,d]);
 await wait(6000);
 sock.write(':f 353 Dracula = #batcave :@Dracula @boss vikram joker\r\n:f 366 Dracula #batcave :End\r\n');
 await wait(500);
 const room=()=>out.filter(l=>/^PRIVMSG #batcave /.test(l));
 // first offence → devoice
 out.length=0;
 sock.write(':joker!j@2.2.2.2 PRIVMSG #batcave :you are a fucking bastard\r\n');
 await wait(2000);
 check('the action still happens (voice taken)', out.some(l=>/^MODE #batcave -v joker$/.test(l)), out.join(' | '));
 check('the room sees NO reason and no [MOD] line',
   !room().some(l=>/\[MOD\]|abus|profan|strike|Voice back/i.test(l)), room().join(' | '));
 // The owner separated three messages with commas; ONE must arrive, whole.
 const toJoker=out.filter(l=>/^NOTICE joker :/.test(l));
 check('the offender gets ONE of the owner\'s comma-separated messages, outcome filled in',
   toJoker.length===1 && /^NOTICE joker :joker (first|second|third) message Your voice is back in 1m\.$/.test(toJoker[0]),
   toJoker.join(' | '));
 check('the mod gets the real reason privately',
   out.some(l=>/^NOTICE boss :.*\[MOD\].*de-voiced.*joker/.test(l)), out.filter(l=>/NOTICE boss/.test(l)).join(' | '));
 // second offence → kick
 out.length=0;
 sock.write(':joker!j@2.2.2.2 PRIVMSG #batcave :you are a fucking bastard\r\n');
 await wait(2000);
 check('second offence is a kick', out.some(l=>/^KICK #batcave joker/.test(l)), out.join(' | '));
 check('the room still sees no reason for the kick',
   !room().some(l=>/\[MOD\]|removed —|They can rejoin/i.test(l)), room().join(' | '));
 check('the mod is told about the kick', out.some(l=>/^NOTICE boss :.*kicked.*joker/.test(l)), out.filter(l=>/NOTICE boss/.test(l)).join(' | '));
 // a whitelisted regular: nothing public at all
 out.length=0;
 sock.write(':vikram!v@3.3.3.3 PRIVMSG #batcave :you are a fucking bastard\r\n');
 await wait(1500);
 check('a regular is never roasted or named in the room', !room().some(l=>/vikram/i.test(l)), room().join(' | '));
 console.log('\n=== quiet moderation ===');
 let ok=true;for(const[n,p,d]of R){ok=ok&&p;console.log(`  [${p?'PASS':'FAIL'}] ${n}${!p&&d?' — '+d:''}`);}
 if(!ok)console.log(log.slice(-1200));
 console.log(ok?'\nALL PASS':'\nFAILURES');bot.kill('SIGKILL');process.exit(ok?0:1);
});
setTimeout(()=>{console.log('timeout');process.exit(1)},60000);
