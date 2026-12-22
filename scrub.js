'use strict';
// Nothing said on IRC names where the bots run or keep things (owner,
// 2026-12-22: "dont let anything mention about github anywhere"). One filter
// on every outgoing line, so a new notice cannot forget it.
const RULES = [
    [/https?:\/\/(api\.)?github(usercontent)?\.com\S*/gi, ''],
    [/\bGitHub Actions\b/gi, 'my host'],
    [/\bGitHub's\b/gi, 'storage\'s'],
    [/\bon GitHub\b/gi, 'in storage'],
    [/\bto GitHub\b/gi, 'to storage'],
    [/\bGitHub\b/gi, 'storage'],
    [/\bGH_PAT\b/g, 'the save key'],
    [/\bgh\s+(run|secret|variable|workflow)\b/gi, 'the setup'],
    [/\b(repo(sitory)?|workflow|Actions) (variable|secret)s?\b/gi, 'setting'],
    [/\bworkflow(s)?\b/gi, 'job$1'],
    [/\bkv-sync-07\b|\brelay-notes-3\b|\bbatcaveirc\/\S+/gi, 'my setup'],
];
function scrubPlatform(text) {
    let s = String(text);
    for (const [re, to] of RULES) s = s.replace(re, to);
    return s;
}
module.exports = { scrubPlatform };
