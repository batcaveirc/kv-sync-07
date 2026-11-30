// The four gaps from the 2026-11-30 troublemaker analysis, tested in BOTH
// directions on real nicks: offenders from 400 run logs must be caught, the
// room's own regulars and invitees must not be.
const g = require('../roomguard');
let f = 0;
const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };

// Real offender nicks (logs, 19 Oct – 30 Nov 2026).
const MUST_CATCH_BAIT = ['anamika-incst', 'bimalehinduslave', 'Boss_ki_MOM_ko_choda', 'DidisTiteCh00t',
    'GIRL-SEX-SERVICE-JOB-OPEN', 'Het18mGUJsexCHAT', 'i-need-call-girl-job', 'i-want-f-for-sex',
    'i_want_female_slave', 'ladki-ki-gand-ka-deewana', 'looking_for_f_slave', 'MdrchodLadka23',
    'Meri_19yrs_ki_Behen_ko_Pelo', 'mom_chut', 'mus_mard_for_hindu_f', 'muslim_hatergirl_shivani',
    'muslimbullformoms', 'muslimlundRP19', 'saw_mom_sex', 'sperminator', 'submissivehindugirl'];
// Real regulars and people the bots invited (logs and the INVITED list).
const MUST_NOT = ['Aishwarya', 'Amant14', 'anamika', 'Anitadelhi', 'anjali7', 'Ankita43', 'Anushka', 'archana28',
    'ArpitaGujju', 'belladama', 'bhavika', 'blr_39f', 'DivyaMallu', 'divya-23', 'eezzy17', 'hazel', 'Johnny17',
    'KaranS', 'marathi-f50', 'Nessie12', 'Nida', 'PaaGaL', 'ShaZzu14', 'Shabana', 'Shweta', 'subNchubby_f35',
    'Usha-37', '_Anjali', 'Ishita', 'Muskan', 'Hindustani', 'Musafir', 'Callie', 'Chodavarapu', 'Momina'];

for (const n of MUST_CATCH_BAIT) c(`word list catches ${n}`, !!g.nickBait(n));
for (const n of MUST_NOT) c(`word list leaves ${n} alone`, !g.nickBait(n), g.nickBait(n));

console.log('\n— age —');
for (const n of ['riya_f16', 'f15', '15yo_girl', 'girl14', 'nitika13f']) c(`${n}: strong (no auto voice)`, g.under18(n) === 'strong');
for (const n of ['Aastha15', 'Isha12_91', 'gandi_nisha17']) c(`${n}: weak (owner told only)`, g.under18(n) === 'weak');
for (const n of ['Amant14', 'eezzy17', 'Johnny17', 'ShaZzu14', 'Nessie12']) c(`regular ${n} is never held for age`, g.under18(n) !== 'strong');
for (const n of ['blr_39f', 'Ankita43', 'marathi-f50', 'subNchubby_f35', 'Neha32F', 'f18', 'Rajni44f']) c(`${n}: adult, nothing`, g.under18(n) === '');

console.log('\n— Guest —');
for (const n of ['Guest', 'Guest2433', 'guest_53', 'GUEST9984']) c(`${n} is a Guest nick`, g.isGuestNick(n));
for (const n of ['guestchat', 'Guesty', 'myGuest12', 'Gustav']) c(`${n} is not`, !g.isGuestNick(n));

console.log('\n— datacenter / VPN —');
for (const h of ['x@ab.cd.6ea0.2a02.IP', 'x@q1.w2.0ac8.2001.IP', 'x@hosted-by-worldstream.net', 'x@li123-45.members.linode.com', 'x@ec2-1-2-3-4.compute.amazonaws.com'])
    c(`${h.split('@')[1]} is a datacenter`, g.onDatacenterHost(h));
for (const h of ['x@ab12.cd34.4900.2401.IP', 'x@zz.yy.40e0.2409.IP', 'x@a9ovh2.k6n.181.223.IP', 'x@sjcbai.nj.comcast.net', 'x@Just.Here.For.Fun'])
    c(`${h.split('@')[1]} is not`, !g.onDatacenterHost(h));
c('an extra tail from DATACENTER_HOSTS counts', g.onDatacenterHost('x@a.b.59ca.2605.IP', ['59ca.2605.ip']));

console.log('\n— combined —');
c('Guest blocks automatic voice', /Guest/.test(g.autoVoiceBlock('Guest2433', 'x@a.b.4900.2401.IP')));
c('VPN blocks automatic voice', /datacenter/.test(g.autoVoiceBlock('Priya22', 'x@a.b.6ea0.2a02.IP')));
c('an ordinary arrival is not blocked', g.autoVoiceBlock('Priya22', 'x@a.b.4900.2401.IP') === '');
console.log(f ? `\n${f} FAILED` : '\nALL PASS');
process.exit(f ? 1 : 0);
