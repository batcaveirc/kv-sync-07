'use strict';
// Auto voice (owner, 2026-11-29: "make sure the bots also send auto speech to
// people in room to be funny and witty"). Now and then, while people are
// talking, a short witty line aimed at one of them goes out as a VOICE CLIP
// (Groq speech → a link, the same pipe as ,speak).
//
// Pure decisions only; action-bot.js supplies the side effects. Rare on
// purpose: a voice clip is loud, and the free voice allowance is small.
//   - at most one per AUTOVOICE_GAP_MIN (default 75) minutes, AUTOVOICE_PER_DAY (6)
//   - only when 2+ people spoke in the last 10 minutes
//   - never right after one of our bots spoke, never twice at one person in a row
//   - never at a minor-looking nick, an owner, or a bot

const MIN = 60000;

const CANNED = Object.freeze([
    '{n}, you talk like someone who has never lost an argument. Suspicious.',
    '{n}, the room got ten percent more interesting when you showed up. Only ten. Work on it.',
    'Okay {n}, that was smooth. Who taught you that?',
    '{n}, I have been listening, and I have questions. Mostly about your taste in music.',
    '{n}, say that again but slower, I want to quote you later.',
    '{n}, you are trouble. The fun kind. Probably.',
    'Attention everyone, {n} is officially the main character tonight.',
    '{n}, be honest, you rehearsed that line before typing it.',
]);

class AutoVoice {
    constructor(o = {}) {
        this.now = o.now || Date.now;
        this.rnd = o.rnd || Math.random;
        this.gap = (Number(process.env.AUTOVOICE_GAP_MIN) || 120) * MIN;   // 2026-12-05: was 75
        // 2026-12-22: 4 → 1. An unasked clip mid-chat was the tell people pointed at
        // ("🔊 Raze <clip>" seconds after Raze asked "Sophie85 is bot?").
        this.perDay = Number(process.env.AUTOVOICE_PER_DAY) || 1;          // 2026-12-05: was 6
        this.enabled = !/^(off|0|no|false)$/i.test(process.env.AUTOVOICE || 'on');
        this.lines = [];          // [{t, nick, msg, ours}]
        this.sent = [];           // timestamps
        this.lastTarget = '';
        this.failedLogged = false;
    }

    note(nick, msg, ours = false) {
        this.lines.push({ t: this.now(), nick, msg: String(msg || ''), ours });
        if (this.lines.length > 80) this.lines.shift();
    }

    /** Someone to speak to, or null. `skip(nick)` → true for owners, bots, minors, absentees. */
    pick(skip) {
        const t = this.now();
        if (!this.enabled) return null;
        this.sent = this.sent.filter((x) => t - x < 24 * 60 * MIN);
        if (this.sent.length >= this.perDay) return null;
        if (this.sent.length && t - this.sent[this.sent.length - 1] < this.gap) return null;
        const recent = this.lines.filter((e) => t - e.t <= 10 * MIN);
        if (recent.some((e) => e.ours && t - e.t < 60000)) return null;      // one of us just spoke
        if (recent.some((e) => e.ours && /🔊/.test(e.msg) && t - e.t < 20 * MIN)) return null;   // the other bot's clip
        const people = [...new Set(recent.filter((e) => !e.ours).map((e) => e.nick))];
        if (people.length < 2) return null;
        const pool = people.filter((n) => !skip(n) && n.toLowerCase() !== this.lastTarget);
        if (!pool.length) return null;
        const nick = pool[Math.floor(this.rnd() * pool.length) % pool.length];
        const said = [...recent].reverse().find((e) => e.nick === nick);
        return { nick, said: said ? said.msg.slice(0, 160) : '' };
    }

    sentTo(nick) {
        this.sent.push(this.now());
        this.lastTarget = String(nick).toLowerCase();
    }

    canned(nick) {
        return CANNED[Math.floor(this.rnd() * CANNED.length) % CANNED.length].replace('{n}', nick);
    }

    prompt(nick, said) {
        return `Say ONE short, witty, playful line (max 18 words) out loud to ${nick} in a chat room`
            + (said ? `, reacting to what they just said: "${said}"` : '')
            + '. Teasing and warm, never mean, nothing sexual. Use their name. Plain words only, no emoji, no quotes.'
            // Her voice is an American woman's (2026-12-01: a Hinglish line read by it).
            + ' In English only, even if they wrote Hinglish.';
    }
}

module.exports = { AutoVoice, CANNED };
