'use strict';
// Small things people say about themselves, kept so she can bring them up later
// the way a regular would (owner, 2026-12-05: "make the bots auto remember things
// that can help them communicate in better humanly way possible with people").
// Port of Andromeda's utils/autofacts.py — same patterns, validated both ways on
// real room lines there (test_autofacts.py). Only: where they are from / live,
// what they like, favourites, job or studies, name, birthday. Never age, health,
// religion, relationships, money, kinks or anything sexual; never another person.
const MAX_PER = 8;   // 2026-12-22: 6 → 8, room for what she notices herself (aimemory.js)
const MAX_PEOPLE = 400;
const SENSITIVE = /\b(sex\w*|nude|horny|boob\w*|dick|pussy|porn\w*|fuck\w*|lund|chut\w*|depress\w*|cancer|sick|ill|hospital|medicine|pregnan\w*|hindu|muslim|islam|christian|sikh|caste|religion|gay|lesbian|bisexual|trans\w*|married|divorc\w*|wife|husband|boyfriend|girlfriend|salary|money|loan|bdsm|kink\w*|fetish\w*|humiliat\w*|punish\w*|slave\w*|domina\w*|submiss\w*|spank\w*|\d{1,3}\s*(yo|yrs?|years?))\b/i;
const PATTERNS = [
    ['from', /\b(?:i'?m|i am|im)\s+from\s+([a-z][a-z .'-]{2,30})/i],
    ['from', /\bi\s+(?:live|stay)\s+in\s+([a-z][a-z .'-]{2,30})/i],
    ['from', /\b(?:main|mai)\s+([a-z][a-z.'-]{2,20})\s+(?:se|me|mein)\s+(?:hu|hoon|hun)\b/i],
    ['likes', /\bi\s+(?:really\s+)?(?:love|like|enjoy|adore)\s+([a-z][a-z0-9 .'&-]{2,40})/i],
    ['favourite', /\bmy\s+fav(?:ou?rite)?\s+([a-z]{3,15})\s+is\s+([a-z0-9][a-z0-9 .'&-]{1,40})/i],
    ['work', /\bi\s+(?:work\s+as\s+an?|work\s+at|am\s+an?|'?m\s+an?)\s+(doctor|nurse|engineer|teacher|student|developer|designer|lawyer|chef|artist|singer|dancer|driver|manager|banker|accountant|photographer|writer|pilot|programmer|coder|freelancer)\b/i],
    ['studies', /\bi\s+(?:study|am studying|'?m studying)\s+([a-z][a-z .&-]{2,30})/i],
    ['name', /\bmy\s+(?:real\s+)?name\s+is\s+([a-z][a-z]{1,15})\b/i],
    ['birthday', /\bmy\s+(?:birthday|bday)\s+is\s+(?:on\s+)?([a-z0-9][a-z0-9 ]{2,20})/i],
];
const TRAIL = /(\s*[.,!?;:]+.*$)|\s+(and|but|so|lol|haha|too|also|bro|yaar|na|hai|tho|though|btw|now|more|better|nowadays|living|settled|when|because|cuz|ka|ki|ke|ko|ne|bhi|se|toh|to|wala|wali)\b.*$/i;
const NOT_A_THING = /^(you|yours?|ur|u|how|it|that|this|when|what|him|her|them|his|it'?s|being|getting|to)\b/i;
const letters = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

function extract(text, people = []) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 300 || SENSITIVE.test(t)) return [];
    const who = people.map(letters).filter(Boolean);
    const out = [];
    for (const [kind, rx] of PATTERNS) {
        const m = rx.exec(t);
        if (!m) continue;
        if (kind === 'favourite') {
            const val = m[2].replace(TRAIL, '').replace(/^[ .,!?]+|[ .,!?]+$/g, '').split(' ').slice(0, 4).join(' ');
            if (val && !NOT_A_THING.test(val)) out.push(`favourite ${m[1].toLowerCase()} is ${val}`);
            continue;
        }
        let val = m[1].replace(TRAIL, '').replace(/^[ .,!?]+|[ .,!?]+$/g, '').toLowerCase().split(' ').slice(0, 3).join(' ');
        val = val.replace(/\s+(of|the|in|at|a|an|to|for)$/, '');
        if (!val || val.length < 3 || NOT_A_THING.test(val)) continue;
        const first = letters(val.split(' ')[0]);
        if (first && who.some((w) => w.startsWith(first))) continue;
        out.push({ from: `from ${val}`, likes: `likes ${val}`, work: `works as a ${val}`, studies: `studies ${val}`,
            name: `real name ${val[0].toUpperCase()}${val.slice(1)}`, birthday: `birthday ${val}` }[kind]);
    }
    return out;
}

class Facts {
    constructor(raw = '') {
        this.people = new Map();
        try {
            const d = raw ? JSON.parse(raw) : {};
            if (d && typeof d === 'object') for (const [k, v] of Object.entries(d)) if (Array.isArray(v)) this.people.set(k, v.map(String).slice(0, MAX_PER));
        } catch (e) { /* unreadable: start empty */ }
        this.dirty = false;
    }

    hear(nick, text, people = []) {
        const fresh = extract(text, people);
        if (!fresh.length || !nick) return [];
        const k = String(nick).toLowerCase();
        const kinds = new Set(fresh.map((f) => f.split(' ')[0]));
        let have = (this.people.get(k) || []).filter((f) => !(kinds.has(f.split(' ')[0]) && ['from', 'real', 'birthday', 'works'].includes(f.split(' ')[0])));
        const added = fresh.filter((f) => !have.includes(f));
        if (!added.length) return [];
        this.people.delete(k);
        this.people.set(k, have.concat(added).slice(-MAX_PER));
        while (this.people.size > MAX_PEOPLE) this.people.delete(this.people.keys().next().value);
        this.dirty = true;
        return added;
    }

    /** A fact she noticed herself (aimemory.js). False if already known. */
    note(nick, fact) {
        const k = String(nick || '').toLowerCase(), f = String(fact || '').trim();
        if (!k || !f) return false;
        const have = this.people.get(k) || [];
        const words = (x) => new Set(x.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
        const fw = words(f);
        if (have.some((h) => h.toLowerCase() === f.toLowerCase()
            || (fw.size && [...fw].filter((w) => words(h).has(w)).length >= Math.max(2, fw.size - 1)))) return false;
        this.people.delete(k);
        this.people.set(k, have.concat([f]).slice(-MAX_PER));
        while (this.people.size > MAX_PEOPLE) this.people.delete(this.people.keys().next().value);
        this.dirty = true;
        return true;
    }

    promptLine(nicks) {
        const lines = [...new Set(nicks.filter(Boolean))].filter((n) => this.people.has(String(n).toLowerCase()))
            .map((n) => `${n}: ${this.people.get(String(n).toLowerCase()).join(', ')}`);
        return lines.length ? 'Things these people have mentioned about themselves before (bring one up only if it fits '
            + 'naturally, like a friend who remembers; never list them):\n' + lines.join('\n') : '';
    }

    dumps() { return JSON.stringify(Object.fromEntries(this.people)); }
}

module.exports = { extract, Facts, SENSITIVE };
