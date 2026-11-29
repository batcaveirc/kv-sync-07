'use strict';
// Pictures and voice for the room (owner, 2026-11-29: images and voices, not
// the Pollinations kind that "wasnt coming in right").
//
//   !!img <description>  → Cloudflare Workers AI (FLUX.1 schnell), free daily allowance
//   !!voice <text>       → Groq's Orpheus voice (English), on the existing Groq key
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

async function upload(buf, filename, f = fetch) {
    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('time', '72h');
    form.append('fileToUpload', new Blob([buf]), filename);
    const res = await f('https://litterbox.catbox.moe/resources/internals/api.php', { method: 'POST', body: form });
    const text = (await res.text()).trim();
    if (!res.ok || !/^https:\/\//.test(text)) throw new Error(`upload failed (HTTP ${res.status})`);
    return text;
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
    if (!res.ok) throw Object.assign(new Error(`Cloudflare HTTP ${res.status}`), { status: res.status });
    const j = await res.json();
    const b64 = j?.result?.image || j?.image;        // the docs show either shape
    if (!b64) throw new Error('Cloudflare returned no image');
    return upload(Buffer.from(b64, 'base64'), 'img.jpg', f);
}

async function voice(text, f = fetch) {
    const key = process.env.GROQ_API_KEY || process.env.GROQ_API_KEY_2;
    if (!key) throw Object.assign(new Error('voice is not set up (Groq key missing)'), { setup: true });
    const res = await f('https://api.groq.com/openai/v1/audio/speech', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: VOICE_MODEL, voice: VOICE, input: String(text).slice(0, 200), response_format: 'wav' }),
    });
    if (!res.ok) throw Object.assign(new Error(`Groq voice HTTP ${res.status}`), { status: res.status });
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100) throw new Error('Groq returned no audio');
    return upload(buf, 'voice.wav', f);
}

module.exports = { image, voice, upload, refuse, Limiter, MINOR, SEXUAL };
