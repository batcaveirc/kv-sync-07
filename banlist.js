'use strict';
// The BatCave ban list, kept by the bot instead of the channel (owner,
// 2026-11-29: "add those banned ppl to github so i can clear my banlist").
//
// A channel's ban list is small and was full. This one lives in a PRIVATE
// GitHub Actions variable (BANLIST on this repo — the public cannot read it,
// HTTP 401), is loaded at start, and is enforced by the bot: anyone whose
// nick!user@host matches an entry is kicked as they join. A repeat rejoiner
// gets a temporary channel ban, removed again later, so the channel's own list
// never fills up again.
//
// Only plain nick!user@host masks are moved here. Extbans (R:account, m:, …)
// and ban-redirects (mask#room — how trusted regulars are sent to the emoji
// room) stay in the channel: they are not bans to enforce, they are routing.

const MAX_BYTES = 47000;     // a GitHub variable holds 48 KB

/** A plain nick!user@host mask — the kind we can enforce by matching on join. */
function isPlainMask(m) {
    return /^[^\s!@#:]+![^\s!@#]+@[^\s!@#]+$/.test(String(m || ''));
}

/**
 * A ban on a whole AREA rather than a person: a wildcard mixed into the host
 * (or ident) — *!*@*.40e0.2409.IP, *!*@*jp*, *!*84cv.40e0.2409.IP@*. Owner,
 * 2026-11-30: one of these kicked everyone on a region's network the moment
 * they joined; "dont want hardbans saved on github". A lone * (nick!*@*) is a
 * nick ban and is fine.
 */
function isRangeMask(m) {
    const s = String(m || '');
    const at = s.lastIndexOf('@'), bang = s.indexOf('!');
    if (at < 0 || bang < 0) return false;
    const partial = (x) => /[*?]/.test(x) && x !== '*';
    return partial(s.slice(bang + 1, at)) || partial(s.slice(at + 1));
}

function globToRe(mask) {
    const esc = String(mask).toLowerCase().replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp(`^${esc}$`);
}

class BanList {
    /**
     * @param {{load?:()=>string, save?:(json:string)=>Promise<void>, now?:()=>number, log?:Function}} d
     */
    constructor(d = {}) {
        this.d = d;
        this.entries = [];          // [{m, r, by, at}]
        this._re = new Map();
        this.dirty = false;
        this.droppedRanges = [];
        try {
            const raw = d.load ? d.load() : '';
            const arr = raw ? JSON.parse(raw) : [];
            if (Array.isArray(arr)) {
                const plain = arr.filter((e) => e && isPlainMask(e.m));
                this.entries = plain.filter((e) => !isRangeMask(e.m));
                this.droppedRanges = plain.filter((e) => isRangeMask(e.m)).map((e) => e.m);
                if (this.droppedRanges.length) this.dirty = true;     // the next save removes them from GitHub
            }
        } catch (e) { (d.log || (() => {}))('BANLIST', `could not read the saved list: ${e.message}`); }
    }

    _now() { return this.d.now ? this.d.now() : Date.now(); }
    get size() { return this.entries.length; }

    has(mask) { return this.entries.some((e) => e.m.toLowerCase() === String(mask).toLowerCase()); }

    /** Add a mask. Returns true if it was new. */
    add(mask, reason = '', by = '') {
        if (!isPlainMask(mask) || isRangeMask(mask) || this.has(mask)) return false;
        this.entries.push({ m: mask, r: String(reason).slice(0, 60), by: String(by).slice(0, 30), at: this._now() });
        this.dirty = true;
        return true;
    }

    /** Remove every entry this nick/mask/host matches. Returns the removed masks. */
    remove(target, hostOf = () => '') {
        const t = String(target || '').toLowerCase();
        if (!t) return [];
        const full = t.includes('!') ? t : `${t}!${(hostOf(t) || '*@*').toLowerCase()}`;
        const gone = this.entries.filter((e) => {
            const m = e.m.toLowerCase();
            if (m === t) return true;                                  // exact mask
            if (m.split('!')[0] === t) return true;                    // that nick's entry
            try { return this._match(e.m).test(full); } catch (err) { return false; }
        });
        if (gone.length) {
            this.entries = this.entries.filter((e) => !gone.includes(e));
            this.dirty = true;
        }
        return gone.map((e) => e.m);
    }

    _match(mask) {
        if (!this._re.has(mask)) this._re.set(mask, globToRe(mask));
        return this._re.get(mask);
    }

    /** The first entry matching nick!user@host, or null. */
    matches(nick, userHost) {
        const who = `${nick}!${userHost || '*@*'}`.toLowerCase();
        return this.entries.find((e) => { try { return this._match(e.m).test(who); } catch (err) { return false; } }) || null;
    }

    find(text) {
        const t = String(text || '').toLowerCase();
        return this.entries.filter((e) => e.m.toLowerCase().includes(t) || (e.r || '').toLowerCase().includes(t));
    }

    toJSON() { return JSON.stringify(this.entries); }
    bytes() { return Buffer.byteLength(this.toJSON()); }

    /** Write to GitHub if anything changed. Never throws; reports why it failed. */
    async flush() {
        if (!this.dirty || !this.d.save) return { ok: true, skipped: true };
        if (this.bytes() > MAX_BYTES) return { ok: false, why: `list is ${this.bytes()} bytes — over GitHub's 48 KB variable limit` };
        try {
            await this.d.save(this.toJSON());
            this.dirty = false;
            return { ok: true };
        } catch (e) { return { ok: false, why: e.message }; }
    }
}

/**
 * Save the list to the repo's BANLIST variable.
 * @returns {(json:string)=>Promise<void>}
 */
function githubSaver({ token, repo, name = 'BANLIST', fetchFn = fetch }) {
    return async (json) => {
        if (!token) throw new Error('no GH_PAT — cannot save to GitHub');
        const url = `https://api.github.com/repos/${repo}/actions/variables/${name}`;
        const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' };
        let res = await fetchFn(url, { method: 'PATCH', headers, body: JSON.stringify({ name, value: json }) });
        if (res.status === 404) {
            res = await fetchFn(`https://api.github.com/repos/${repo}/actions/variables`,
                { method: 'POST', headers, body: JSON.stringify({ name, value: json }) });
        }
        if (!res.ok && res.status !== 204 && res.status !== 201) {
            throw new Error(`GitHub said HTTP ${res.status}${res.status === 403 ? ' (GH_PAT lacks permission to write variables)' : ''}`);
        }
    };
}

module.exports = { BanList, githubSaver, isPlainMask, isRangeMask, globToRe };
