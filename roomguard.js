'use strict';
// Four gaps found in the 2026-11-30 troublemaker analysis (136 offender nicks
// from 400 run logs, plus the ban list). Pure functions, so they can be tested
// against the real corpus in BOTH directions (test/roomguard.js).
//
//   1. Datacenter / VPN addresses  -> no automatic voice (unregistered)
//   2. A nick showing an age under 18 -> no automatic voice + tell the owners
//   3. Guest####                    -> no automatic voice until a real nick
//   4. Incest / religion-baiting / solicitation wording -> nick word list
//
// None of these removes anybody. A moderator's +v overrules 1-3.

const { UNDERAGE } = require('./recruit');

// 2. 'strong': the recruiter's patterns (f16, 15yo, girl14) — no automatic
// voice, and the owners are told. 'weak': a bare name+age at the end
// ("Aastha15", "Isha12_91") — owners are told, nothing else. Measured on 399
// real invitees/regulars: the bare form also matches regulars whose nicks
// carry a rotating number (Amant14, eezzy17, Johnny17), so it must not act.
const NAME_AGE = /[a-z][_-]?1[0-7]([_-]\d{2,4})?$/i;
function under18(nick) {
    const n = String(nick || '');
    if (UNDERAGE.test(n)) return 'strong';
    if (NAME_AGE.test(n)) return 'weak';
    return '';
}
const looksUnder18 = (nick) => under18(nick) === 'strong';

// 3. "Guest", "Guest2433", "guest_53". Not "guestchat" or "Guesty".
function isGuestNick(nick) {
    return /^guest[\d_]*$/i.test(String(nick || ''));
}

// 1. Cloaked addresses keep the network at the end ("x.y.6ea0.2a02.IP" is
// 2a02:6ea0::). Named hosts keep the provider's own name. Name tokens are only
// read on NAMED hosts: a cloak hash like "a9ovh2" must not read as OVH.
const DATACENTER_IP_TAILS = [
    '6ea0.2a02.ip',     // 2a02:6ea0:: Datacamp / CDN77 (common VPN exit)
    '0ac8.2001.ip',     // 2001:ac8::  M247 (common VPN exit)
];
const DATACENTER_NAMES = ['worldstream', 'linode', 'amazonaws', 'googleusercontent', 'digitalocean',
    'vultr', 'hetzner', 'your-server.de', 'ovh', 'contabo', 'leaseweb', 'choopa', 'm247', 'datacamp',
    'colocrossing', 'oraclecloud', 'azure', 'hostinger', 'scaleway', 'kamatera'];
function onDatacenterHost(userHost, extra = []) {
    const h = String(userHost || '').split('@').pop().toLowerCase();
    if (!h) return false;
    const tails = DATACENTER_IP_TAILS.concat(extra.map((x) => String(x).toLowerCase()).filter(Boolean));
    if (tails.some((t) => h === t || h.endsWith('.' + t) || (t.endsWith('.ip') && h.endsWith(t)))) return true;
    if (h.endsWith('.ip')) return false;
    return DATACENTER_NAMES.concat(extra).some((w) => w && h.includes(String(w).toLowerCase()));
}

// 4. Matched on the nick with separators and digits folded away ("Boss_ki_MOM_ko_choda"
// -> "bosskimomkochoda"). Every entry is 6+ letters and specific enough that no
// ordinary name contains it — checked against 1,000+ real regular/invitee nicks.
const NICK_BAIT = [
    // incest / family framing
    'incest', 'kochoda', 'kochodo', 'kochodi', 'kochod', 'behenko', 'behanko', 'bhabhiko',
    'momchut', 'momsex', 'sawmom', 'momfuck', 'mdrchod', 'didichut', 'titechoot', 'chooot',
    // religion / caste baiting
    'muslimbull', 'muslimlund', 'hinduslave', 'muslimslave', 'muslimhater', 'hinduhater',
    'submissivehindu', 'mardforhindu', 'bullformom', 'brahminslave',
    // solicitation
    'callgirl', 'sexservice', 'sexchat', 'sexjob', 'femaleslave', 'fslave', 'wantfforsex', 'forsex',
    'sperminator', 'gandkadeewana',
];
function foldNick(nick) {
    return String(nick || '').toLowerCase()
        .replace(/0/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's')
        .replace(/[^a-z]/g, '');
}
function nickBait(nick) {
    const f = foldNick(nick);
    const short = 'incst';                    // too short to match anywhere: only at the end
    if (f.endsWith(short)) return short;
    return NICK_BAIT.find((w) => f.includes(w)) || null;
}

/** Why somebody gets no AUTOMATIC voice, or '' (they may still be voiced by a mod). */
function autoVoiceBlock(nick, userHost, extraHosts = []) {
    if (isGuestNick(nick)) return 'Guest nick — voice after they pick a real nick';
    if (under18(nick) === 'strong') return 'nick shows an age under 18';
    if (onDatacenterHost(userHost, extraHosts)) return 'connecting from a datacenter / VPN address';
    return '';
}

module.exports = { under18, looksUnder18, isGuestNick, onDatacenterHost, nickBait, autoVoiceBlock, NICK_BAIT };
