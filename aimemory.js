'use strict';
// She decides for herself what is worth remembering about people (owner,
// 2026-12-22: "let them have auto ,memory for things that it thinks are
// important on its own ... they know everyone").
//
// Every so often the room's recent lines go to the AI with one question: what
// would a friend who was here remember about the people who said these things?
// It answers "nick | fact" lines; each is checked here before it is kept:
//   - the nick must be someone who actually spoke in those lines (no inventions,
//     nothing pinned on a person who was only talked ABOUT);
//   - the fact passes the same sensitive-topic filter as autofacts.js (no sex,
//     body, age, health, religion, caste, money, relationships, socials);
//   - it is short, and not something already known.
// Pure apart from the injected AI call; the bot does the buffering and saving.
const { SENSITIVE } = require('./autofacts');

const SYSTEM = 'You keep the memory of a friendly regular in an IRC chat room. From the lines below, '
    + 'pick AT MOST 4 things worth remembering about the people who SAID them - what a good friend '
    + 'would bring up next time: what they do, where they are from, what they are into, plans coming '
    + 'up (exam friday, trip to goa), a running joke, how they like to be talked to, who they are '
    + 'close to in the room. ONLY what a person said about THEMSELVES or clearly showed. NEVER: '
    + 'anything sexual or about bodies, age, health, religion, caste, money, relationships or '
    + 'marriage, phone numbers, socials, anything about minors, insults. '
    + 'Output one per line, exactly: nick | fact   (fact under 12 words, third person, no nick in '
    + 'it). If nothing is worth keeping, output NONE.';

// Age / sex tags the way the room writes them ("29, female", "asl", "f24").
const AGE = /\b\d{1,2}\s*(,|\/|yo|yrs?|years?)|\b(male|female|asl|years? old|[mf]\d{2})\b/i;
const SOCIALS = /\b(insta|instagram|snap|snapchat|telegram|tg|whatsapp|wa|number|phone|\d{6,})\b/i;

function parse(text, speakers) {
    const who = new Map([...speakers].map((n) => [String(n).toLowerCase(), n]));
    const out = [];
    for (const raw of String(text || '').split(/\n+/)) {
        const m = /^\s*[-*•\d.)]*\s*([^|]{2,40}?)\s*\|\s*(.{4,120})$/.exec(raw);
        if (!m) continue;
        const nick = m[1].replace(/[`*"']/g, '').trim().toLowerCase();
        let fact = m[2].replace(/[`*"]/g, '').trim().replace(/[.\s]+$/, '');
        if (!who.has(nick)) continue;                              // only people who spoke
        if (!fact || fact.split(/\s+/).length > 14 || SENSITIVE.test(fact) || SOCIALS.test(fact) || AGE.test(fact)) continue;
        if (new RegExp(`\\b${nick.replace(/[^a-z0-9]/g, '')}\\b`, 'i').test(fact.replace(/[^a-z0-9 ]/gi, ''))) {
            fact = fact.replace(new RegExp(nick.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), 'they').trim();
        }
        out.push([nick, fact.toLowerCase()]);
        if (out.length >= 4) break;
    }
    return out;
}

class Noticer {
    constructor({ ask, now = Date.now, every = 15 * 60000, minLines = 12, max = 80 } = {}) {
        this.ask = ask; this.now = now; this.every = every; this.minLines = minLines; this.max = max;
        this.buf = []; this.last = 0; this.busy = false; this.recent = [];   // recent: [[nick, fact, at]]
    }

    hear(nick, msg) {
        const t = String(msg || '').replace(/\s+/g, ' ').trim();
        if (!nick || !t || t.length > 300) return;
        this.buf.push({ nick: String(nick), msg: t });
        if (this.buf.length > this.max) this.buf.shift();
    }

    due() { return !this.busy && this.buf.length >= this.minLines && this.now() - this.last >= this.every; }

    /** One pass. facts: an autofacts.Facts. Returns what was kept. */
    async pass(facts) {
        if (!this.due()) return [];
        this.busy = true; this.last = this.now();
        const lines = this.buf.splice(0);
        try {
            const speakers = new Set(lines.map((l) => l.nick));
            const text = await this.ask(SYSTEM, lines.map((l) => `${l.nick}: ${l.msg.slice(0, 200)}`).join('\n'));
            const kept = [];
            for (const [nick, fact] of parse(text, speakers)) {
                if (facts.note(nick, fact)) { kept.push([nick, fact]); this.recent.push([nick, fact, this.now()]); }
            }
            this.recent = this.recent.slice(-20);
            return kept;
        } finally { this.busy = false; }
    }
}

module.exports = { Noticer, parse, SYSTEM };
