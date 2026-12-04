'use strict';
// The owner is protected in every room where moderation is on (owner,
// 2026-12-04: "bots should protect owner vikram and vampire from everything at
// all cost in every room once ai mod is set to on in them they can reply to
// attackers who attack or comment on vikram or vampire").
//
// clapback.js already answers a line with an insult word in it. This covers the
// rest: "vikram is so boring, nobody likes him" has no insult word and got
// nothing. A line that mentions the owner, from someone who is not protected,
// gets one small AI judgement; if it is hostile or mocking, she answers it.
// Answering is all: nobody is removed for a remark — clapback's tiers still
// punish real insults and threats.
//
// Cost is bounded: max per hour, one check per speaker per cooldown, and only
// for lines that name him. Pure apart from the injected clock and AI call.

const DEF = Object.freeze({ perHour: 30, perSpeakerMs: 2 * 60000 });

class OwnerGuard {
    /** @param {{names:string[], ask:(prompt:string)=>Promise<string>, now?:()=>number, log?:Function, opts?:object}} d */
    constructor(d) {
        this.d = d;
        this.o = { ...DEF, ...(d.opts || {}) };
        this.calls = [];
        this.lastBy = new Map();
        const names = [...new Set((d.names || []).map((n) => String(n).toLowerCase()).filter(Boolean))];
        this.re = names.length ? new RegExp(`(^|[^a-z0-9_])(${names.map((n) => n.replace(/[^a-z0-9_]/g, '')).join('|')})([^a-z0-9_]|$)`, 'i') : null;
    }

    _now() { return this.d.now ? this.d.now() : Date.now(); }

    /** Does this line name the owner? */
    mentions(text) { return !!(this.re && this.re.test(String(text || ''))); }

    /**
     * A defending reply for a hostile remark about the owner, or '' when it is not
     * one (or the budget says not now). Never throws.
     */
    async answer(speaker, text, { nsfw = false } = {}) {
        if (!this.mentions(text)) return '';
        const t = this._now();
        const k = String(speaker || '').toLowerCase();
        if (t - (this.lastBy.get(k) || 0) < this.o.perSpeakerMs) return '';
        this.calls = this.calls.filter((x) => t - x < 3600000);
        if (this.calls.length >= this.o.perHour) return '';
        this.calls.push(t);
        this.lastBy.set(k, t);
        let raw = '';
        try {
            raw = await this.d.ask(
                'A chat room line mentions Vikram (also called Vampire), who runs the room and is your boyfriend.\n'
                + `Line from ${speaker}: "${String(text).slice(0, 300)}"\n`
                + 'Is it insulting, mocking, hostile, or putting him down (not friendly teasing between friends, not a question, '
                + 'not neutral talk about him)? Reply with ONLY compact JSON: {"hostile":true|false,"reply":"..."} where reply, '
                + 'only if hostile, is ONE short, sharp, witty line from you defending him, aimed at the speaker by name, '
                + `under 18 words, plain text${nsfw ? ' (swearing is fine here, never a slur)' : ', no swearing'}, no threats.`);
        } catch (e) { (this.d.log || (() => {}))('OWNER', `guard check failed: ${e.message}`); return ''; }
        const m = /\{[\s\S]*\}/.exec(String(raw || ''));
        if (!m) return '';
        try {
            const j = JSON.parse(m[0]);
            if (j.hostile !== true) return '';
            const line = String(j.reply || '').replace(/\s+/g, ' ').trim();
            if (!line || line.length > 200) return '';
            (this.d.log || (() => {}))('OWNER', `defended him against ${speaker}`);
            return line;
        } catch (e) { return ''; }
    }
}

module.exports = { OwnerGuard, DEF };
