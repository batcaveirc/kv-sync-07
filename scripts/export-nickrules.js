// Writes recruit.js's nick rules as JSON for Andromeda: node scripts/export-nickrules.js <out.json>
// Re-run (and commit the JSON in luna-live) whenever recruit.js's lists change.
const fs = require('fs');
const { NICK_RULES, Recruiter } = require('../recruit');
const out = process.argv[2] || 'nickrules.json';
// A probe set with the answers recruit.js gives, so the Python port is checked against them.
const r = new Recruiter({ nick: 'x', send() {}, say() {} }, { membersOf: () => [], prefixOf: () => '', homeChannel: '#h' });
const probes = [...NICK_RULES.hints.slice(0, 400), ...NICK_RULES.hints.slice(0, 60).map((h) => h + 'mishra'),
    'Nishant', 'Krishan', 'Rishabh', 'Aakash', 'Aditya', 'RajCanada', 'wolf25', 'Rolf30', 'f16', '16f', '17yo',
    'Aanchal36fTWINSdelhi', 'f25delhi', '_f_23', '_______F_Delhi', 'Riya|F|22', '(f)', 'IndiangirlUSA',
    '_F_Groped', 'jeerrk_on_wife_pic', 'Muslimbull', 'BongHw', 'Priya_Chat_Fun', 'Shower_Thoughts',
    'Daddy_Will_Use_U_Deep_Secretly', 'Varun-Singh-love-teen-girl', 'ghost', 'freedom', 'Camila', 'Sharp',
    'aditimishra', 'akanshas', 'nisha', 'm4rk', 'Esha18', '_Shruti_', 'bulletin', 'sexyriya', 'Neha_m17',
    'housewife48', 'female24', 'priya25f', 'Rahul', 'Vikram', 'ChanServ', 'Luna1'];
const answers = Object.fromEntries(probes.map((n) => [n, { fem: r.looksFeminine(n), bad: Boolean(r.unwelcome(n)) }]));
fs.writeFileSync(out, JSON.stringify({ ...NICK_RULES, probes: answers }, null, 1));
console.log(`wrote ${out}: ${NICK_RULES.hints.length} hints, ${probes.length} probes`);
