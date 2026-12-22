'use strict';
// Britty, BritChat's own room bot on this network, as a last resort (owner,
// 2026-12-22: "britty can be useful too ... for some other things that is not
// covered in the two bots").
//
// Tested 2026-12-22: Britty answers private messages within ~2 s, but only from
// someone sharing a channel with it (user mode +c), so she sits silently in one
// of its rooms. It answered "capital of australia?" -> "it's Canberra, love!"
// and tacks on adverts for britchat.co.uk.
//
// Used ONLY when our own AI came back with nothing for a real question, plus the
// owner's ,britty test. It is somebody else's bot: a hard daily cap, one question
// at a time, no nicks sent (the question only), nothing explicit or personal sent,
// and its adverts and pet names are stripped from what comes back.
const { SENSITIVE } = require('./autofacts');

const AD = /britchat|https?:\/\/|www\.|\.co\.uk|same chat as this|friendlier layout|i'?m on there/i;

function tidy(text) {
    let t = String(text || '').replace(/\s+/g, ' ').trim();
    t = t.replace(/[,!]?\s*\b(love|hun|pet|darling|mate|lovely)\b(?=[\s,.!?]|$)/gi, '');
    // Drop its closing follow-up question ("What else would you like to know?").
    t = t.replace(/\s*(what else|anything else|what'?s your favou?rite|fancy a|shall i)[^.!?]*\?\s*$/i, '');
    t = t.replace(/\s+([,.!?])/g, '$1').replace(/^[,.\s]+/, '').trim();
    // Never pass on Britty talking about itself or its room ('i'm the room bot').
    if (!t || /britty|room bot|\bi'?m a bot\b|\bbot here\b|this (room|chat|lobby)/i.test(t)) return '';
    return (t[0].toLowerCase() + t.slice(1)).slice(0, 240);
}

class Britty {
    constructor({ send, log = () => {}, now = Date.now, perDay = 15, timeoutMs = 9000 } = {}) {
        this.send = send; this.log = log; this.now = now; this.perDay = perDay; this.timeoutMs = timeoutMs;
        this.used = []; this.pending = null; this.ready = false;
    }

    /** Safe to ask at all? (cap, one at a time, joined, content). */
    may(question) {
        const q = String(question || '');
        this.used = this.used.filter((t) => this.now() - t < 24 * 3600e3);
        return this.ready && !this.pending && this.used.length < this.perDay
            && q.length >= 6 && q.length <= 200 && !SENSITIVE.test(q) && !/\b(fuck|sex|nude|horny|boob|dick|pussy|bdsm)\w*/i.test(q);
    }

    /** Ask; resolves to a tidied answer or '' (timeout, refused, advert only). */
    ask(question, strip = []) {
        if (!this.may(question)) return Promise.resolve('');
        let q = String(question);
        for (const n of strip) if (n && n.length >= 3) q = q.replace(new RegExp(`\\b${String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b[,:]?`, 'ig'), ' ');
        q = q.replace(/\s+/g, ' ').trim();
        if (q.length < 6) return Promise.resolve('');
        this.used.push(this.now());
        return new Promise((resolve) => {
            const done = (a) => { if (!this.pending) return; clearTimeout(this.pending.timer); this.pending = null; resolve(a); };
            this.pending = { done, timer: setTimeout(() => { this.log('BRITTY', 'no answer in time'); done(''); }, this.timeoutMs) };
            this.send(`PRIVMSG Britty :${q}`);
        });
    }

    /** A private line from Britty. True if it was ours to consume. */
    hear(text) {
        if (!this.pending) return true;           // late or unasked: swallow, never shown
        if (AD.test(text)) return true;           // its advert line: wait for the real answer
        const a = tidy(text);
        if (a) this.pending.done(a);
        return true;
    }
}

module.exports = { Britty, tidy };
