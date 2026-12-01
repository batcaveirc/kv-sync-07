'use strict';
// Pictures and voice for the room (owner, 2026-11-29: images and voices, not
// the Pollinations kind that "wasnt coming in right").
//
//   ,img <description>  → Cloudflare Workers AI (FLUX.1 schnell), free daily allowance
//   ,voice <text>       → Groq's Orpheus voice (English), on the existing Groq key
//
// IRC cannot show a picture or play a sound, so the file is uploaded to
// Litterbox (catbox.moe's temporary host — links expire after 72 hours, no
// account) and the room gets the link. Nothing runs on the owner's computer.
//
// Limits keep it inside the free allowances and stop one person draining it:
// per person 3 images and 5 voices an hour, the room 40 images a day.

const IMG_MODEL = process.env.CF_IMAGE_MODEL || '@cf/black-forest-labs/flux-1-schnell';
const VOICE_MODEL = process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english';
const VOICE = process.env.GROQ_TTS_VOICE || 'hannah';
const HOUR = 3600000;

const MINOR = /\b(child|children|kid|kids|minor|minors|underage|teen|teens|teenage|schoolgirl|schoolboy|loli|shota|preteen|toddler|baby|babies|1[0-7]\s?(yo|y\/o|years?\s?old))\b/i;
const SEXUAL = /\b(nude|naked|nsfw|sex|sexy|porn|explicit|topless|lingerie|bikini|erotic|boobs?|breasts?|nipples?|genital|penis|vagina|aroused|horny|seductive|strip(ping)?)\b/i;

/** Why this prompt is refused, or '' if it may go ahead. */
function refuse(prompt, adultRoom) {
    const p = String(prompt || '');
    if (MINOR.test(p) && SEXUAL.test(p)) return 'never anything sexual involving minors.';
    if (!adultRoom && SEXUAL.test(p)) return 'explicit pictures only in an adult room.';
    return '';
}

class Limiter {
    constructor(now = Date.now) { this.now = now; this.per = new Map(); this.day = []; }
    ok(kind, nick, perHour, perDay) {
        const t = this.now();
        const k = `${kind}|${String(nick).toLowerCase()}`;
        const mine = (this.per.get(k) || []).filter((x) => t - x < HOUR);
        if (mine.length >= perHour) return `that's your ${perHour} for this hour — try again later`;
        if (perDay) {
            this.day = this.day.filter((x) => t - x < 24 * HOUR);
            if (this.day.length >= perDay) return 'the room has used today\'s free pictures — back tomorrow';
            this.day.push(t);
        }
        mine.push(t); this.per.set(k, mine);
        return '';
    }
}

// Several temporary hosts, tried in order: a host that refuses GitHub's
// servers must not take the feature down (the first live ,img failed in a
// second, before a picture could even have been drawn).
const HOSTS = [
    {
        name: 'litterbox',
        async send(buf, filename, f) {
            const form = new FormData();
            form.append('reqtype', 'fileupload');
            form.append('time', '72h');
            form.append('fileToUpload', new Blob([buf]), filename);
            const res = await f('https://litterbox.catbox.moe/resources/internals/api.php', { method: 'POST', body: form });
            const text = (await res.text()).trim();
            if (!res.ok || !/^https:\/\//.test(text)) throw new Error(`litterbox HTTP ${res.status} ${text.slice(0, 60)}`);
            return text;
        },
    },
    {
        name: 'tmpfiles',
        async send(buf, filename, f) {
            const form = new FormData();
            form.append('file', new Blob([buf]), filename);
            const res = await f('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: form });
            const j = res.ok ? await res.json() : null;
            const u = j?.data?.url;
            if (!u) throw new Error(`tmpfiles HTTP ${res.status}`);
            // The page link → the direct file link, so it opens as the picture.
            return u.replace('://tmpfiles.org/', '://tmpfiles.org/dl/');
        },
    },
    {
        name: 'catbox',
        async send(buf, filename, f) {
            const form = new FormData();
            form.append('reqtype', 'fileupload');
            form.append('fileToUpload', new Blob([buf]), filename);
            const res = await f('https://catbox.moe/user/api.php', { method: 'POST', body: form });
            const text = (await res.text()).trim();
            if (!res.ok || !/^https:\/\//.test(text)) throw new Error(`catbox HTTP ${res.status} ${text.slice(0, 60)}`);
            return text;
        },
    },
];

// The room's own file service (the web chat's upload button uses it; tus
// protocol, no login). A link from here plus the audio tag is what makes the
// web chat show a PLAYER in the message instead of a download link.
const KIWI_FILES = process.env.KIWI_FILES_URL || 'https://kiwiirc.hybridirc.com/files/';
async function kiwiUpload(buf, filename, type, f = fetch) {
    const b64 = (v) => Buffer.from(String(v)).toString('base64');
    const res = await f(KIWI_FILES, {
        method: 'POST',
        headers: { 'Tus-Resumable': '1.0.0', 'Upload-Length': String(buf.length),
            'Upload-Metadata': `filename ${b64(filename)},filetype ${b64(type)}` },
    });
    const loc = res.headers && res.headers.get && res.headers.get('location');
    if (res.status !== 201 || !loc) throw new Error(`kiwi files HTTP ${res.status}`);
    const url = new URL(loc, KIWI_FILES).href;
    const put = await f(url, {
        method: 'PATCH',
        headers: { 'Tus-Resumable': '1.0.0', 'Upload-Offset': '0', 'Content-Type': 'application/offset+octet-stream' },
        body: buf,
    });
    if (put.status !== 204) throw new Error(`kiwi files PATCH HTTP ${put.status}`);
    // The web chat's own uploads end in /<filename>; the server serves both.
    return `${url}/${encodeURIComponent(filename)}`;
}

async function upload(buf, filename, f = fetch) {
    const errs = [];
    for (const h of HOSTS) {
        try { return await h.send(buf, filename, f); } catch (e) { errs.push(e.message); }
    }
    throw new Error(`every upload host refused — ${errs.join('; ')}`);
}

/** ,aicheck: is the Cloudflare token valid, and does Groq's voice model answer? Never prints a key. */
async function probe(f = fetch) {
    const out = [];
    const token = process.env.CLOUDFLARE_API_TOKEN;
    if (!token || !process.env.CLOUDFLARE_ACCOUNT_ID) out.push(`Cloudflare: ${token ? 'no CLOUDFLARE_ACCOUNT_ID' : 'no CLOUDFLARE_API_TOKEN'}`);
    else {
        try {
            const r = await f('https://api.cloudflare.com/client/v4/user/tokens/verify', { headers: { Authorization: `Bearer ${token}` } });
            const j = r.ok ? await r.json() : null;
            out.push(`Cloudflare token: ${r.ok ? (j?.result?.status || 'ok') : `HTTP ${r.status}`}`);
        } catch (e) { out.push(`Cloudflare: ${e.message}`); }
    }
    if (process.env.WIT_TOKEN) {
        const b = await witAudio('ok', f);
        out.push(`Wit.ai voice: ${b ? 'OK' : (witAudio.last || 'failed')}`);
    } else out.push('Wit.ai voice: no WIT_TOKEN');
    for (const [i, key] of groqKeys().entries()) {
        try {
            const r = await f('https://api.groq.com/openai/v1/audio/speech', {
                method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: VOICE_MODEL, voice: VOICE, input: 'ok', response_format: 'wav' }),
            });
            const why = r.ok ? 'OK' : `HTTP ${r.status} ${(typeof r.text === 'function' ? await r.text().catch(() => '') : '').slice(0, 90)}`;
            out.push(`Groq voice, key ${i + 1}: ${why}`);
        } catch (e) { out.push(`Groq voice, key ${i + 1}: ${e.message}`); }
    }
    return out;
}

async function image(prompt, f = fetch) {
    const acct = process.env.CLOUDFLARE_ACCOUNT_ID;
    const token = process.env.CLOUDFLARE_API_TOKEN;
    if (!acct || !token) throw Object.assign(new Error('pictures are not set up (Cloudflare key missing)'), { setup: true });
    const res = await f(`https://api.cloudflare.com/client/v4/accounts/${acct}/ai/run/${IMG_MODEL}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: String(prompt).slice(0, 900), steps: 6 }),
    });
    if (!res.ok) {
        const body = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
        throw Object.assign(new Error(`Cloudflare HTTP ${res.status} ${body.slice(0, 120)}`), { status: res.status });
    }
    const j = await res.json();
    const b64 = j?.result?.image || j?.image;        // the docs show either shape
    if (!b64) throw new Error('Cloudflare returned no image');
    // The room's own file service first, like Andromeda's .img: the web chat
    // shows the picture in place (owner, 2026-12-01: ".img is showing direct
    // picture which is good do the same for ,img"). Public hosts if it refuses.
    return (await postClip(Buffer.from(b64, 'base64'), 'img.jpg', 'image/jpeg', f)).url;
}

// Every Groq key we hold, in order. Voice needs the Orpheus terms accepted by
// the org that OWNS a key; the bots' keys can come from different accounts
// (2026-11-30: all of them answered chat, none answered speech), so voice tries
// each key rather than giving up on the first.
function groqKeys() {
    return [...new Set([process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_2, process.env.GROQ_API_KEY1]
        .map((k) => String(k || '').trim()).filter(Boolean))];
}

// Wit.ai (Meta) speech, tried first when WIT_TOKEN is set (owner, 2026-12-01).
// English voices only (en_US/en_CA/en_GB); it answers in MP3 directly, so no
// ffmpeg step. Returns null on any failure so Groq answers instead.
const WIT_VOICE = process.env.WIT_VOICE || 'wit$Rebecca';
// Wit's own controls, set per bot from the workflow: WIT_STYLE (default, soft,
// formal, fast, projected), WIT_SPEED and WIT_PITCH (Wit's scale, 100 = normal).
function witExtras() {
    const x = {};
    if (process.env.WIT_STYLE) x.style = String(process.env.WIT_STYLE);
    for (const [k, env] of [['speed', 'WIT_SPEED'], ['pitch', 'WIT_PITCH']]) {
        const n = Number(process.env[env]);
        if (process.env[env] && Number.isFinite(n)) x[k] = n;
    }
    return x;
}
async function witAudio(text, f = fetch) {
    const token = String(process.env.WIT_TOKEN || '').trim();
    if (!token) return null;
    try {
        const res = await f('https://api.wit.ai/synthesize?v=20240304', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
            body: JSON.stringify({ q: String(text).slice(0, 280), voice: WIT_VOICE, ...witExtras() }),
        });
        if (!res.ok) {
            const body = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
            witAudio.last = `HTTP ${res.status} ${body.slice(0, 90)}`;
            console.log(`[voice] Wit.ai refused (${witAudio.last})`);
            return null;
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 100) { console.log('[voice] Wit.ai returned no audio'); return null; }
        witAudio.last = 'OK';
        return buf;
    } catch (e) { console.log(`[voice] Wit.ai failed (${e.message})`); return null; }
}

async function postClip(out, name, type, f) {
    let url = '';
    try { url = await kiwiUpload(out, name, type, f); } catch (e) {
        if (!kiwiUpload.warned) { kiwiUpload.warned = true; console.log(`[voice] room file service refused, using a public host: ${e.message}`); }
    }
    if (!url) url = await upload(out, name, f);
    return { url, size: out.length, type };
}

// Wit.ai first, Groq the fallback (owner, 2026-12-01, after first asking for a
// random mix). WIT_SHARE < 1 brings the random mix back without a code change.
async function voiceClip(text, f = fetch, rnd = Math.random) {
    const share = String(process.env.WIT_SHARE ?? '').trim();   // an unset repo variable arrives as ''
    const witFirst = rnd() < (share === '' ? 1 : Number(share));   // owner 2026-12-01: Wit first, Groq the fallback
    if (witFirst) {
        const wit = await witAudio(text, f);
        if (wit) return postClip(wit, 'voice.mp3', 'audio/mpeg', f);
        return groqClip(text, f);
    }
    try { return await groqClip(text, f); } catch (e) {
        const wit = await witAudio(text, f);
        if (wit) { console.log(`[voice] Groq failed (${e.message.slice(0, 80)}) — Wit.ai answered`); return postClip(wit, 'voice.mp3', 'audio/mpeg', f); }
        throw e;
    }
}

async function groqClip(text, f = fetch) {
    const keys = groqKeys();
    if (!keys.length) throw Object.assign(new Error('voice is not set up (no WIT_TOKEN or Groq key)'), { setup: true });
    let res = null; const errs = [];
    for (const [i, key] of keys.entries()) {
        res = await f('https://api.groq.com/openai/v1/audio/speech', {
            method: 'POST',
            headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: VOICE_MODEL, voice: VOICE, input: String(text).slice(0, 200), response_format: 'wav' }),
        });
        if (res.ok) break;
        const body = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
        errs.push(`key ${i + 1}: HTTP ${res.status} ${body.slice(0, 90)}`);
        res = null;
    }
    if (!res) throw Object.assign(new Error(`Groq voice refused on every key — ${errs.join(' | ')}`), { status: 400 });
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100) throw new Error('Groq returned no audio');
    // 2026-11-30 owner: "it sends a .wav file which doesnt play ... i want the
    // voice to be posted as .mp3". Groq's Orpheus only speaks WAV, so convert.
    let mp3 = null;
    try { mp3 = await toMp3(buf); } catch (e) {
        if (!toMp3.warned) { toMp3.warned = true; console.log(`[voice] mp3 conversion failed, posting wav: ${e.message}`); }
    }
    const out = mp3 || buf; const name = mp3 ? 'voice.mp3' : 'voice.wav';
    const type = mp3 ? 'audio/mpeg' : 'audio/wav';
    return postClip(out, name, type, f);
}

/** The link only (callers that just post a URL). */
async function voice(text, f = fetch) { return (await voiceClip(text, f)).url; }

/** WAV bytes -> MP3 bytes through ffmpeg (on every GitHub runner). Rejects with the reason. */
function toMp3(wav, bin = process.env.FFMPEG_PATH || 'ffmpeg') {
    return new Promise((resolve, reject) => {
        const { spawn } = require('child_process');
        const p = spawn(bin, ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'mp3', '-b:a', '96k', 'pipe:1']);
        const out = []; let err = '';
        p.stdout.on('data', (d) => out.push(d));
        p.stderr.on('data', (d) => { err += d; });
        p.on('error', reject);
        p.on('close', (code) => {
            const b = Buffer.concat(out);
            if (code === 0 && b.length > 100) resolve(b);
            else reject(new Error(`ffmpeg exit ${code} ${err.slice(0, 80)}`));
        });
        p.stdin.on('error', () => {});
        p.stdin.end(wav);
    });
}

module.exports = { image, voice, voiceClip, kiwiUpload, toMp3, upload, probe, refuse, Limiter, MINOR, SEXUAL, HOSTS };
