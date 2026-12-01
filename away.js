'use strict';
// When the owner is away (owner, 2026-11-29): "when someone mention Vikram the
// bots talk to them if my username is not there in the room they become
// sentient and talkative without even being addressed because i dont want
// them to feel that i am not there. make this feature only work when vikram or
// vampire are not there."
//
// Only while NONE of the owner's nicks is in the room. Then:
//   - a line that mentions the owner gets an answer (at most every 2 minutes)
//   - the bot joins conversations on its own: at most every FREE_GAP, and only
//     by chance, so it reads like a person dropping in, not a bot on every line
// Never: a line aimed at somebody else ("pinto: …"), or right after one of our
// own bots spoke. The moment the owner is back, all of it stops.

const MIN = 60000;
const DEF = Object.freeze({
    mentionGap: 2 * MIN,
    freeGap: Math.max(MIN, Number(process.env.AWAY_FREE_GAP_MS) || 3 * MIN),
    freeChance: Math.min(1, Math.max(0, Number(process.env.AWAY_FREE_CHANCE) || 0.35)),
    oursQuiet: Math.max(0, Number(process.env.AWAY_OURS_QUIET_MS) || 45000),
});

class Away {
    constructor(o = {}) {
        this.o = { ...DEF, ...o };
        this.now = o.now || Date.now;
        this.rnd = o.rnd || Math.random;
        this.lastMention = 0;
        this.lastFree = 0;
    }

    /** Is any of the owner's nicks in the room? */
    static ownerHere(present, owners) {
        const p = new Set((present || []).map((n) => String(n).toLowerCase()));
        return (owners || []).some((o) => p.has(String(o).toLowerCase()));
    }

    /** Does the line talk about the owner? */
    static mentionsOwner(msg, owners) {
        const text = String(msg || '').toLowerCase();
        return (owners || []).some((o) => new RegExp(`\\b${String(o).toLowerCase().replace(/[^a-z0-9_]/g, '')}\\b`).test(text));
    }

    /** A line opened at somebody else ("pinto: hi") is their conversation. */
    static aimedElsewhere(msg, present, me) {
        const m = /^\s*([A-Za-z0-9_\[\]{}\\^`|-]{2,30})\s*[:,]/.exec(String(msg || ''));
        if (!m) return false;
        const k = m[1].toLowerCase();
        if (k === String(me || '').toLowerCase()) return false;
        return (present || []).some((n) => String(n).toLowerCase() === k);
    }

    /**
     * 'mention' | 'free' | null
     * @param {{ownerHere:boolean, mentionsOwner:boolean, aimedElsewhere:boolean, oursSpokeAgoMs:number}} s
     */
    decide(s) {
        if (s.ownerHere) return null;
        const t = this.now();
        if (s.oursSpokeAgoMs != null && s.oursSpokeAgoMs < this.o.oursQuiet) return null;
        if (s.mentionsOwner) {
            if (t - this.lastMention < this.o.mentionGap) return null;
            this.lastMention = t;
            return 'mention';
        }
        if (s.aimedElsewhere) return null;
        if (t - this.lastFree < this.o.freeGap) return null;
        if (this.rnd() >= this.o.freeChance) return null;
        this.lastFree = t;
        return 'free';
    }
}

/** What the model is told, so it answers like a friend covering for the owner. */
function note(mode, owner) {
    return mode === 'mention'
        ? `${owner} runs this room and is not here right now. The person is talking about him. Answer them `
          + 'like his old friend would: say he is away for now, and keep them company — chat, ask them '
          + 'something. Never say when he will be back unless you know. One or two short lines.'
        : 'Nobody addressed you — you are joining the conversation on your own, like a regular who '
          + 'has something to add. React to what was just said: a short, natural line, a joke, or a '
          + 'question. Do not greet, do not explain yourself, do not mention being away or anyone missing.';
}

module.exports = { Away, note, AWAY_DEFAULTS: DEF };
