'use strict';
// The owner's switches (2026-12-22), kept across restarts in one small variable:
//   ,off / ,on           — the whole bot does nothing at all, then comes back
//   ,off #room / ,on #room — silent in that one room only
//   ,autoai #room on|off — keep the conversation going there (autoai.js)
// Mirrored in Andromeda's utils/switches.py.

const KEEPALIVE = /^(PONG|PING|QUIT|CAP|AUTHENTICATE|USER|PASS|ACCEPT|WHO|WHOIS|NAMES|ISON|USERHOST|PART)\b/i;

class Switches {
    constructor({ raw = '', save = null, log = () => {} } = {}) {
        this.off = false;
        this.offRooms = new Set();
        this.autoai = new Set();
        // Rooms that kicked or banned us, kept across restarts (owner, 2026-12-22:
        // "if kicked or banned from now on you stay out of those rooms").
        // { room: { until: ms (0 = until the owner says ,join), why } }
        this.stayOut = {};
        this.save = save;
        this.log = log;
        this.bypass = false;       // set while answering ,on / ,off themselves
        this._saved = '';
        try {
            const o = raw ? JSON.parse(raw) : {};
            this.off = !!o.off;
            (o.offRooms || []).forEach((r) => this.offRooms.add(String(r).toLowerCase()));
            (o.autoai || []).forEach((r) => this.autoai.add(String(r).toLowerCase()));
            if (o.stayOut && typeof o.stayOut === 'object') this.stayOut = { ...o.stayOut };
            this._saved = this.json();
        } catch (e) { log('SWITCH', `could not read saved switches: ${e.message}`); }
    }
    json() {
        const now = Date.now();
        const stay = Object.fromEntries(Object.entries(this.stayOut).filter(([, e]) => e && (!e.until || e.until > now)));
        return JSON.stringify({ off: this.off, offRooms: [...this.offRooms], autoai: [...this.autoai], stayOut: stay });
    }
    persist() {
        const j = this.json();
        if (j === this._saved || !this.save) return;
        Promise.resolve(this.save(j)).then(() => { this._saved = j; })
            .catch((e) => this.log('SWITCH', `could not save switches: ${e.message}`));
    }
    /** Silent here? (whole bot off, or this room off). */
    silent(room) { return this.off || (!!room && this.offRooms.has(String(room).toLowerCase())); }
    setOff(v, room) {
        if (room) { const k = String(room).toLowerCase(); if (v) this.offRooms.add(k); else this.offRooms.delete(k); }
        else this.off = !!v;
        this.persist();
    }
    setAuto(room, v) {
        const k = String(room).toLowerCase();
        if (v) this.autoai.add(k); else this.autoai.delete(k);
        this.persist();
    }
    auto(room) { return !this.off && !!room && this.autoai.has(String(room).toLowerCase()) && !this.offRooms.has(String(room).toLowerCase()); }

    /**
     * May this outgoing line go out right now?
     * @param {string} line
     * @param {(room: string) => boolean} isHome  our own rooms (rejoining them is allowed while off)
     */
    allows(line, isHome) {
        if (this.bypass) return true;
        const s = String(line).replace(/^@\S+ /, '');
        if (this.off) {
            if (KEEPALIVE.test(s)) return true;
            if (/^PRIVMSG (NickServ|HostServ) /i.test(s)) return true;
            if (/^MODE [^#]/i.test(s)) return true;                  // our own user modes
            const j = /^JOIN (\S+)/i.exec(s);
            if (j) return j[1].split(',').every((r) => isHome(r));
            return false;
        }
        const m = /^(?:PRIVMSG|NOTICE|INVITE \S+|KICK|TOPIC|MODE) (#\S+)/i.exec(s);
        if (m && this.offRooms.has(m[1].toLowerCase())) return false;
        return true;
    }
}

module.exports = { Switches };
