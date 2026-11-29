// Owner 2026-11-29: mods attacked → tighter; trusted attacked → attacker
// de-voiced 30m and the regular opped (timed); anyone else → the normal ladder.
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
     IRC_NICK:'Dracula',IRC_CHANNEL:'#batcave',OWNERS:'boss',WHITELIST:'riya',
     MODERATED_ROOMS:'#batcave',DEVOICE_MINUTES:'1',KICK_UNREGISTERED:'off',
     GROQ_API_KEY:'k',SENTIENT_ON:'off',RAID_GUARD:'off',STRICT_NICKS:'off',AUTO_VOICE:'on'},
   stdio:['ignore','pipe','pipe']});
 let log='';bot.stdout.on('data',d=>{log+=d});bot.stderr.on('data',d=>{log+=d});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const R=[];const check=(n,ok,d='')=>R.push([n,ok,d]);
 await wait(6000);
 sock.write(':f 353 Dracula = #batcave :@Dracula @boss @lucifer +riya +joker +troll +troll2 +pinto\r\n:f 366 Dracula #batcave :End\r\n');
 await wait(600);
 const has=(re)=>out.some(l=>re.test(l));
 out.length=0;
 sock.write(':troll!t@9.9.9.1 PRIVMSG #batcave :riya you are such a bitch\r\n');
 // The +o sits behind the de-voice and two notices in the paced queue; under a
 // parallel test run 2s was occasionally not enough.
 await wait(4000);
 check('trusted regular attacked: attacker de-voiced', has(/^MODE #batcave -v troll$/), out.join(' | '));
 check('for 30 minutes (told privately)', has(/^NOTICE troll :.*voice is back in 30m/i) || has(/^NOTICE troll :.*30m/), out.filter(l=>/NOTICE troll/.test(l)).join(' | '));
 check('and the regular gets ops', has(/^MODE #batcave \+o riya$/), out.filter(l=>/MODE/.test(l)).join(' | '));
 check('told privately, not announced', has(/^NOTICE riya :.*ops/) && !has(/^PRIVMSG #batcave :.*\[GUARD\]/), out.filter(l=>/riya/.test(l)).join(' | '));
 check('not kicked', !has(/^KICK #batcave troll/));
 check('and not punished a second time by the word filter (which would cut 30m to 1m)',
   !/de-voiced 1m \(1\/1\) troll /.test(log), log.split('\n').filter(l=>/troll /.test(l)).join(' | '));
 out.length=0;
 sock.write(':troll2!t@9.9.9.2 PRIVMSG #batcave :lucifer you are such a bitch\r\n');
 await wait(2000);
 check('a MOD attacked: tighter — the attacker is kicked', has(/^KICK #batcave troll2/), out.filter(l=>/KICK|MODE/.test(l)).join(' | '));
 check('and nobody is handed ops', !has(/^MODE #batcave \+o /), out.filter(l=>/MODE/.test(l)).join(' | '));
 out.length=0;
 sock.write(':joker!j@9.9.9.3 PRIVMSG #batcave :pinto you are such a bitch\r\n');
 await wait(2000);
 check('an ordinary user attacked: no ops for anybody', !has(/^MODE #batcave \+o /), out.filter(l=>/MODE/.test(l)).join(' | '));
 check('and no 30-minute special treatment', !has(/^NOTICE joker :.*30m/), out.filter(l=>/NOTICE joker/.test(l)).join(' | '));
 console.log('\n=== attacks by who was attacked ===');
 let ok=true;for(const[n,p,d]of R){ok=ok&&p;console.log(`  [${p?'PASS':'FAIL'}] ${n}${!p&&d?' — '+d:''}`);}
 if(!ok)console.log(log.slice(-1500));
 console.log(ok?'\nALL PASS':'\nFAILURES');bot.kill('SIGKILL');process.exit(ok?0:1);
});
setTimeout(()=>{console.log('timeout');process.exit(1)},60000);
