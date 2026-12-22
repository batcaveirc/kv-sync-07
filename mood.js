'use strict';
// Her own mood — when she hosts and how much she talks (owner, 2026-11-30):
//
//   "keep the host mode off from now on turn it on randomly if you feel like
//    ... feel free to not type all the time or tag people all the time become
//    a real human like bot so its all randomly done shouldnt look like its
//    been commanded to do it ... give it free will ... it can also save up
//    tokens"
//
// Two independent dice, re-rolled at random intervals so nothing about it runs
// on a visible clock:
//   - HOSTING: off by default. Now and then she feels like hosting for a spell
//     (20-60 min), then stops for a good while. An owner's ,host on/off wins
//     for OVERRIDE_MS.
//   - CHAT LEVEL: quiet / normal / chatty. Scales her unprompted lines, and in
//     a quiet mood she lets some passing mentions go (no AI call = tokens saved).
//
// What it never touches: moderation, commands, answers to an owner, and direct
// questions. Free will is about small talk, not about doing her job.
// Pure apart from the injected clock and dice (test/mood.js).

const MIN = 60000;
const DEF = Object.freeze({
    hostChance: 0.25,                 // per roll: feel like hosting?
    hostSpell: [20 * MIN, 60 * MIN],  // how long a hosting spell lasts
    restSpell: [40 * MIN, 150 * MIN], // how long until she considers it again
    levelSpell: [20 * MIN, 90 * MIN], // how long one chat mood lasts
    override: 3 * 60 * MIN,           // an owner's ,host on/off holds this long
    levels: { quiet: 0.35, normal: 0.45, chatty: 0.20 },   // how often each mood comes up
});
const SCALE = Object.freeze({ quiet: 0.3, normal: 1, chatty: 1.6 });
// 2026-12-22: 0.35/0.1 → 0.1/0. Quiet spells covered ~3½ of a 5½-hour run and
// people who said her name got nothing; tokens are not the constraint any more.
const SKIP_PASSING = Object.freeze({ quiet: 0.1, normal: 0, chatty: 0 });

class Mood {
    /** @param {{now?:()=>number, rand?:()=>number, log?:Function, opts?:object}} d */
    constructor(d = {}) {
        this.now = d.now || Date.now;
        this.rand = d.rand || Math.random;
        this.log = d.log || (() => {});
        this.o = { ...DEF, ...(d.opts || {}) };
        const t = this.now();
        this.hosting = false;
        this.hostUntil = t + this._span(this.o.restSpell) / 2;   // first thought comes sooner
        this.manualUntil = 0;
        this.level = 'normal';
        this.levelUntil = t;              // roll a level on the first tick
    }

    _span([lo, hi]) { return lo + this.rand() * (hi - lo); }

    _rollLevel() {
        let r = this.rand();
        for (const [name, p] of Object.entries(this.o.levels)) {
            if ((r -= p) < 0) return name;
        }
        return 'normal';
    }

    /** Call about once a minute. Returns 'on' / 'off' when hosting should flip, else ''. */
    tick() {
        const t = this.now();
        if (t >= this.levelUntil) {
            const was = this.level;
            this.level = this._rollLevel();
            this.levelUntil = t + this._span(this.o.levelSpell);
            if (was !== this.level) this.log('MOOD', `feeling ${this.level} for ~${Math.round((this.levelUntil - t) / MIN)}m`);
        }
        if (t < this.manualUntil || t < this.hostUntil) return '';
        if (this.hosting) {
            this.hosting = false;
            this.hostUntil = t + this._span(this.o.restSpell);
            this.log('MOOD', `done hosting; resting ~${Math.round((this.hostUntil - t) / MIN)}m`);
            return 'off';
        }
        if (this.rand() < this.o.hostChance) {
            this.hosting = true;
            this.hostUntil = t + this._span(this.o.hostSpell);
            this.log('MOOD', `feels like hosting for ~${Math.round((this.hostUntil - t) / MIN)}m`);
            return 'on';
        }
        this.hostUntil = t + this._span(this.o.restSpell);
        return '';
    }

    /** An owner switched hosting by hand: that wins for a while. */
    manual(on) {
        this.hosting = !!on;
        this.manualUntil = this.now() + this.o.override;
        this.hostUntil = this.manualUntil;
    }

    /** Multiplier for her unprompted lines (0.3 quiet … 1.6 chatty). */
    chatScale() { return SCALE[this.level] ?? 1; }

    /**
     * Let a mention pass without answering? Never for an owner or a question —
     * only small talk, and only by mood.
     */
    letPass({ owner = false, question = false } = {}) {
        if (owner || question) return false;
        return this.rand() < (SKIP_PASSING[this.level] ?? 0);
    }
}

module.exports = { Mood, DEF };
