// Real ban lists, 2026-12-22: does a ban mean us? Must-catch and must-not-catch.
const { bannedUs, banHits } = require('../banwatch');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
const me = { nick: 'Willow_Z98', ident: 'webchat', host: 'abc.def.20.40.IP', realname: 'Kiwi IRC User',
  oldHosts: ['Sat.Chit.Ananda', 'Keeping.The.Night.Company', 'Got.My.Eyes.OnU', 'Just.Here.For.Fun'],
  accounts: ['DarkClaw'], channels: ['#batcave', '#allindiachat.com', '#chatindian'] };
for (const m of ['*!*@Just.Here.For.Fun', 'Emma28!*@Just.Here.For.Fun', 'j:#allindiachat.com', 'j:#chatindian', '~a:DarkClaw', 'a:darkclaw', '*!*@abc.def.20.40.IP', 'Willow_Z98!*@*', '~c:#batcave'])
  c(`means us: ${m}`, !!banHits(m, me));
for (const m of ['*!*I*@some_vhost', '*!*@Some.Other.Vhost', '*!*@aaa1bb.ccc2.dddd.11e1.0000.IP', 'G:IN', 'm:U:G:IN', 'm:U:r:*someword*', 'j:#india', 'Rude_Nick_99!*@*', 'm:*!*@qtk.dnr.70.146.IP', '*!webchat@4nq06k.2v45.53g5.4900.2401.IP', '~a:Vampire'])
  c(`not us: ${m}`, !banHits(m, me), banHits(m, me));
const hit = bannedUs(['*!*I*@some_vhost', '*!*@Sundari', '*!*@Just.Here.For.Fun'], me);
c('the #friendschatroom.net list finds our old vhost', hit && hit.mask === '*!*@Just.Here.For.Fun', JSON.stringify(hit));
c('#england\'s list finds the room ban', !!bannedUs(['*!*@x1y.z2w.q33abc.IP', 'G:IN', 'j:#allindiachat.com'], me));
c('#lobby\'s list is clear', !bannedUs(['m:U:G:IN'], me));
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
