'use strict';
// ,autoai — keep a room talking the way a real regular does (owner, 2026-12-22:
// "keeps the bot talkative in the chatroom with users and act like real ppl to
// attract ppl to participate in conversations").
//
// What the room record showed works (2026-12-05..20): lines that REACT to what
// someone just said get answered; cold openers mostly do not (1 in 10). So the
// main thing auto AI does is join in on open lines people say to the room — a
// short reaction, now and then, never on top of a conversation between two
// others, never twice running, never on commands or "ok"/"lol". A quiet room
// with people in it gets one light opener now and then.
// Mirrored in Andromeda's utils/autoai.py.

const MIN = 60000;
const DEF = Object.freeze({
    gapAfterOurs: Number(process.env.AUTOAI_GAP_SEC ?? 150) * 1000,   // after any line of ours, wait this long
    linesSinceOurs: 2,         // …and for this many lines from people
    perHour: 12,               // join-ins per room per hour
    pQuestion: 0.6,            // an open question to the room
    pLine: 0.25,               // any other open line
    quietAfter: 8 * MIN,       // a room silent this long…
    quietHumans: 3,            // …with this many people in it gets an opener
    openerGap: 20 * MIN,
});

const ACK = /^(ok+|okay|k+|hm+|hmm+|lol+|lmao+|haha+|hehe+|ya+|yes+|yeah|yep|no+|nope|nah|acha+|achha|thik|theek|hi+|hey+|hello|bye+|gn|gm|brb|ty|thx|thanks|wow|nice|cool|sure|same|true|right)[\s!.?]*$/i;
const ASKS_ROOM = /\?|\b(anyone|anybody|someone|everyone|guys|koi|kaun|kisi|who('?s| is)?|what do you|kya (scene|chal|haal))\b/i;

class AutoAi {
    constructor(o = {}) {
        this.o = { ...DEF, ...(o.opts || {}) };
        this.now = o.now || Date.now;
        this.rnd = o.rnd || Math.random;
        this.rooms = new Map();      // room -> { joins: [times], lastOpener, lastJoin }
    }
    _st(room) {
        const k = String(room).toLowerCase();
        if (!this.rooms.has(k)) this.rooms.set(k, { joins: [], lastOpener: 0, lastJoin: 0 });
        return this.rooms.get(k);
    }
    /**
     * Join in on this line?
     * @param {string} room
     * @param {object} c  { msg, fromUs, aimedElsewhere, lastOursAt, humanLinesSinceOurs }
     * @returns {string} '' or the reason it is a good moment
     */
    decide(room, c) {
        const msg = String(c.msg || '').trim();
        if (c.fromUs || !msg) return '';
        if (/^[,.!$/@]|^\x01/.test(msg)) return '';                 // commands, CTCP
        if (ACK.test(msg) || msg.split(/\s+/).length < 3) return '';
        if (c.aimedElsewhere) return '';                             // a line to someone else
        const t = this.now();
        if (c.lastOursAt && t - c.lastOursAt < this.o.gapAfterOurs) return '';
        if (c.lastOursAt && (c.humanLinesSinceOurs || 0) < this.o.linesSinceOurs) return '';
        const st = this._st(room);
        st.joins = st.joins.filter((x) => t - x < 60 * MIN);
        if (st.joins.length >= this.o.perHour) return '';
        const q = ASKS_ROOM.test(msg);
        if (this.rnd() >= (q ? this.o.pQuestion : this.o.pLine)) return '';
        return q ? 'an open question to the room' : 'an open line';
    }
    joined(room) { const st = this._st(room); st.joins.push(this.now()); st.lastJoin = this.now(); }
    /** A quiet room with people in it: time for one light opener? */
    wantsOpener(room, { lastLineAt, lastWasOurs, humans }) {
        const t = this.now();
        const st = this._st(room);
        if (lastWasOurs || (humans || 0) < this.o.quietHumans) return false;
        if (!lastLineAt || t - lastLineAt < this.o.quietAfter) return false;
        if (t - st.lastOpener < this.o.openerGap) return false;
        return true;
    }
    openerSaid(room) { this._st(room).lastOpener = this.now(); }
    status(room) {
        const st = this._st(room);
        const t = this.now();
        const n = st.joins.filter((x) => t - x < 60 * MIN).length;
        return `joined in ${n}× in the last hour (max ${this.o.perHour})`;
    }
}

const JOIN_NOTE = 'Nobody spoke to you: this was said to the whole room and you are joining in, '
    + 'the way a regular does. One short, natural reaction to what they said — witty or warm, '
    + 'not a question back every time, never a greeting, never their name at the start. '
    + 'If there is nothing worth adding, answer with just: SKIP';

/**
 * Is this line aimed at someone else? Their name first, with or without ':' or
 * ',' — people here write "maverick kya doing" as often as "maverick: …". A
 * 4+ letter start of a name counts ("spirit…" for MaverickSpirit90 does not;
 * "mave…" does).
 */
function aimedAt(msg, people, me) {
    const first = (String(msg || '').trim().split(/\s+/)[0] || '').replace(/[:,!?.]+$/, '').toLowerCase();
    if (first.length < 2 || first === String(me || '').toLowerCase()) return false;
    return (people || []).some((n) => {
        const k = String(n || '').toLowerCase();
        return k && k !== String(me || '').toLowerCase() && (k === first || (first.length >= 4 && k.startsWith(first)));
    });
}

module.exports = { aimedAt, AutoAi, JOIN_NOTE, ACK, ASKS_ROOM };
