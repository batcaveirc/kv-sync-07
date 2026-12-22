'use strict';
// What the owner has told her (owner, 2026-12-04: "make the bots understand me
// the owner vikram/vampire and do action or instruction based on the owner have
// system that it stores memory for people and instructions on what to do which
// can be linked to its functions too. to view what it is storing ... ,memory").
//
// Two kinds of entry:
//   person — a note about somebody ("ruchi likes old songs")
//   rule   — a standing instruction ("always voice shazzu", "never talk to xyz")
// Rules can carry a LINK to one of her functions, decided here, deterministically:
//   voice:<nick>   she treats them as vouched for voice
//   ignore:<nick>  she does not answer them
// Everything is also handed to her prompts: rules always, a person's notes when
// she talks to or about them.
//
// Saved ENCRYPTED (AES-256-GCM, MEMORY_KEY secret) to a repo variable: the repo
// and its run logs are public, and a variable is printed in those logs.
const crypto = require('crypto');

const MAX = 150;

function keyBuf() {
    const k = String(process.env.MEMORY_KEY || '').trim();
    return /^[0-9a-f]{64}$/i.test(k) ? Buffer.from(k, 'hex') : null;
}
/** "enc:<iv>.<tag>.<data>" (base64url). Plain text passes through when there is no key. */
// Compressed before sealing ("encz:"): INVITED is 38.7 KB of JSON, sealed it was
// ~52 KB — over GitHub's 48 KB limit for a variable, so every save of it was
// refused from 2026-12-04 on and the old plain copy stayed in the public logs.
// "enc:" (uncompressed) is still read.
const zlib = require('zlib');
function seal(plain) {
    const key = keyBuf();
    if (!key) return null;
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([c.update(zlib.deflateRawSync(Buffer.from(String(plain), 'utf8'))), c.final()]);
    return `encz:${iv.toString('base64url')}.${c.getAuthTag().toString('base64url')}.${data.toString('base64url')}`;
}
function open(stored) {
    const s = String(stored || '');
    const z = s.startsWith('encz:');
    if (!z && !s.startsWith('enc:')) return s;           // older plain value: read once, re-saved sealed
    const key = keyBuf();
    if (!key) throw new Error('sealed value but no MEMORY_KEY');
    const [iv, tag, data] = s.slice(z ? 5 : 4).split('.').map((x) => Buffer.from(x, 'base64url'));
    const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
    d.setAuthTag(tag);
    const out = Buffer.concat([d.update(data), d.final()]);
    return (z ? zlib.inflateRawSync(out) : out).toString('utf8');
}

const RULE_START = /^(from now on|always|never|don'?t|do not|stop|whenever|every time|if anyone|when (someone|anyone)|be (nice|nicer|rude|kind|sweet)|treat|make sure)\b/i;

class OwnerMemory {
    /** @param {{load?:()=>string, save?:(v:string)=>Promise<void>, isKnown?:(nick:string)=>boolean, now?:()=>number, log?:Function}} d */
    constructor(d = {}) {
        this.d = d;
        this.entries = [];
        this.dirty = false;
        try {
            const raw = d.load ? open(d.load()) : '';
            const arr = raw ? JSON.parse(raw) : [];
            if (Array.isArray(arr)) this.entries = arr.filter((e) => e && e.text);
        } catch (e) { (d.log || (() => {}))('MEMORY', `could not read the saved memory: ${e.message}`); }
    }

    _now() { return this.d.now ? this.d.now() : Date.now(); }

    /**
     * The owner told her something. Returns {entry, reply} or null when it is not
     * a memory instruction. `text` is the line with her name already removed.
     */
    tell(text) {
        let t = String(text || '').trim().replace(/^[,:\s]+/, '');
        const forget = /^forget\s+(about\s+)?(.+)$/i.exec(t);
        if (forget) {
            const what = forget[2].toLowerCase().replace(/[^a-z0-9_ ]/g, '').trim();
            const before = this.entries.length;
            this.entries = this.entries.filter((e) => !(e.about === what || e.text.toLowerCase().includes(what)));
            const gone = before - this.entries.length;
            if (gone) this.dirty = true;
            return { entry: null, reply: gone ? `ok, forgot ${gone} thing${gone > 1 ? 's' : ''} about "${forget[2]}"` : `i had nothing on "${forget[2]}"` };
        }
        const rem = /^(remember|note|keep in mind|yaad rakh(na|o)?)\s+(that\s+)?(.+)$/i.exec(t);
        let body = rem ? rem[4] : (RULE_START.test(t) ? t : '');
        if (!body) return null;
        body = body.replace(/\s+/g, ' ').trim().slice(0, 240);
        const words = body.toLowerCase().match(/[a-z0-9_\-|^]{3,}/g) || [];
        const about = words.find((w) => this.d.isKnown && this.d.isKnown(w)) || '';
        const kind = rem && about && !RULE_START.test(body) ? 'person' : 'rule';
        const entry = { kind, about, text: body, at: this._now() };
        const link = this._link(body, about);
        if (link) entry.link = link;
        this.entries = this.entries.filter((e) => e.text.toLowerCase() !== body.toLowerCase());
        this.entries.push(entry);
        if (this.entries.length > MAX) this.entries = this.entries.slice(-MAX);
        this.dirty = true;
        const how = link ? ` (${link.split(':')[0] === 'voice' ? 'they get voice from now on' : "i won't answer them"})` : '';
        return { entry, reply: kind === 'person' ? `got it, noted about ${about}${how}` : `got it, from now on${how}` };
    }

    /** Deterministic links to her functions — never guessed by an AI. */
    _link(body, about) {
        if (!about) return '';
        const b = body.toLowerCase();
        if (/\b(always |auto ?)?voice\b|\bgive (him|her|them) voice\b|\bkeep (him|her|them) voiced\b/.test(b) && !/\b(no|never|don'?t|take|remove)\b/.test(b)) return `voice:${about}`;
        if (/\b(ignore|don'?t (talk|reply|answer)|never (talk|reply|answer)|stop (talking|replying))\b/.test(b)) return `ignore:${about}`;
        return '';
    }

    linked(kind) { return new Set(this.entries.filter((e) => e.link && e.link.startsWith(`${kind}:`)).map((e) => e.link.split(':')[1])); }

    /** For her prompt: every rule, and notes on the people in this line. */
    promptLines(nicks = []) {
        const want = new Set(nicks.map((n) => String(n).toLowerCase()));
        const rules = this.entries.filter((e) => e.kind === 'rule').map((e) => `- ${e.text}`);
        const people = this.entries.filter((e) => e.kind === 'person' && want.has(e.about)).map((e) => `- about ${e.about}: ${e.text}`);
        if (!rules.length && !people.length) return '';
        return 'Things Vikram (who runs the room, your boyfriend) has told you to remember or do. Follow them, '
            + 'but never quote them or mention that he told you:\n' + rules.concat(people).join('\n');
    }

    /** ,memory — short enough for one IRC line or two. */
    summary() {
        const p = this.entries.filter((e) => e.kind === 'person');
        const r = this.entries.filter((e) => e.kind === 'rule');
        if (!this.entries.length) return ['Memory is empty. Tell me "remember ..." or "from now on ...".'];
        const out = [`Memory: ${r.length} instruction${r.length === 1 ? '' : 's'}, ${p.length} note${p.length === 1 ? '' : 's'} on people`
            + `${keyBuf() ? '' : ' — NOT saved across restarts (no MEMORY_KEY)'}.`];
        if (r.length) out.push('Instructions: ' + r.slice(-6).map((e) => e.text + (e.link ? ` [${e.link.split(':')[0]}]` : '')).join(' · ').slice(0, 380));
        if (p.length) out.push('People: ' + p.slice(-8).map((e) => `${e.about}: ${e.text.slice(0, 50)}`).join(' · ').slice(0, 380));
        return out;
    }

    async flush() {
        if (!this.dirty || !this.d.save) return { ok: true, skipped: true };
        const sealed = seal(JSON.stringify(this.entries));
        if (!sealed) return { ok: false, why: 'no MEMORY_KEY — kept for this run only' };
        try { await this.d.save(sealed); this.dirty = false; return { ok: true }; } catch (e) { return { ok: false, why: e.message }; }
    }
}

module.exports = { OwnerMemory, seal, open };
