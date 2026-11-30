'use strict';
// Who was invited into the room, remembered across restarts (owner, 2026-11-30:
// "one of the invited people wasnt voiced by bot ... also i dont want the
// disconnected user to not get voice they should get voice ... after a
// reconnect too if invited by bots").
//
// The invite list used to live only in memory, keyed by nick. Every restart
// (several a day: the six-hour cycle plus every deploy) forgot it, and a
// reconnect under a changed nick (name_, Guest123) did not match it. Now each
// invitation is saved to a private GitHub Actions variable (INVITED, like
// BANLIST) and the invitee's host is attached the first time they join, so a
// later arrival matches by nick OR by that host.

const MAX_AGE_MS = 30 * 24 * 3600 * 1000;   // an invitation counts for 30 days
const MAX_ENTRIES = 600;                     // ~60 bytes each, far under 48 KB

const hostPart = (userHost) => String(userHost || '').split('@').pop().toLowerCase();

class InvitedList {
    /** @param {{load?:()=>string, save?:(json:string)=>Promise<void>, now?:()=>number, log?:Function}} d */
    constructor(d = {}) {
        this.d = d;
        this.entries = [];     // [{n: nick(lower), h: host|'', by, at}]
        this.dirty = false;
        try {
            const raw = d.load ? d.load() : '';
            const arr = raw ? JSON.parse(raw) : [];
            if (Array.isArray(arr)) this.entries = arr.filter((e) => e && typeof e.n === 'string' && e.n);
        } catch (e) { (d.log || (() => {}))('INVITED', `could not read the saved list: ${e.message}`); }
        this.prune();
    }

    _now() { return this.d.now ? this.d.now() : Date.now(); }
    get size() { return this.entries.length; }

    prune() {
        const cutoff = this._now() - MAX_AGE_MS;
        const before = this.entries.length;
        this.entries = this.entries.filter((e) => (e.at || 0) >= cutoff);
        if (this.entries.length > MAX_ENTRIES) this.entries = this.entries.slice(-MAX_ENTRIES);
        if (this.entries.length !== before) this.dirty = true;
    }

    /**
     * An invitation was seen. A repeat refreshes it. `vouched` marks a
     * moderator's decision (their +v, or voice kept from before a restart),
     * which outranks the automatic voice rules (Guest, under-18, VPN).
     */
    note(nick, by = '', vouched = false) {
        const n = String(nick || '').toLowerCase();
        if (!n) return;
        const old = this.entries.find((e) => e.n === n);
        this.entries = this.entries.filter((e) => e !== old);
        const e = { n, h: old ? old.h : '', by: String(by).slice(0, 30), at: this._now() };
        if (vouched || (old && old.v)) e.v = 1;
        this.entries.push(e);
        this.dirty = true;
        this.prune();
    }

    /** They joined: attach their host so a reconnect under another nick still matches. */
    arrived(nick, userHost) {
        const n = String(nick || '').toLowerCase();
        const h = hostPart(userHost);
        if (!n || !h) return;
        const e = this.entries.find((x) => x.n === n);
        if (e && e.h !== h) { e.h = h; this.dirty = true; }
    }

    /** Invited, by this nick or (once we have seen them) by this host. */
    has(nick, userHost = '') {
        const n = String(nick || '').toLowerCase();
        const h = hostPart(userHost);
        const cutoff = this._now() - MAX_AGE_MS;
        return this.entries.some((e) => (e.at || 0) >= cutoff && (e.n === n || (h && e.h && e.h === h)));
    }

    /** A moderator vouched for them (by nick, or by the host we saw them on). */
    vouched(nick, userHost = '') {
        const n = String(nick || '').toLowerCase();
        const h = hostPart(userHost);
        const cutoff = this._now() - MAX_AGE_MS;
        return this.entries.some((e) => e.v && (e.at || 0) >= cutoff && (e.n === n || (h && e.h && e.h === h)));
    }

    toJSON() { return JSON.stringify(this.entries); }

    /** Write to GitHub if anything changed. Never throws; reports why it failed. */
    async flush() {
        if (!this.dirty || !this.d.save) return { ok: true, skipped: true };
        try {
            await this.d.save(this.toJSON());
            this.dirty = false;
            return { ok: true };
        } catch (e) { return { ok: false, why: e.message }; }
    }
}

module.exports = { InvitedList, MAX_AGE_MS };
