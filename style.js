'use strict';
// How the bots' own lines look (owner, 2026-11-29): the fonts from the owner's
// Cool Fonts Typer extension (vendor/coolfonts.js, unchanged) — fonts only, no
// effects or combos — plus IRC colour and bold.
//
// What is NEVER restyled, because it has to keep working:
//   - people's nicks: a nick in a fancy font no longer highlights the person.
//     Names go BOLD instead, in plain letters.
//   - links, #channels and ,commands: restyled, they stop being clickable or
//     runnable (",yt …" sent in a font is not a command any more).

const CoolFonts = require('./vendor/coolfonts');

// The ones that stay readable in every IRC client we have seen.
const FONTS = Object.freeze(['boldScript', 'bold', 'italic', 'boldItalic', 'gothic', 'boldGothic',
    'outline', 'sansBold', 'sansItalic', 'smallCaps', 'script']);
// mIRC colours that read on both light and dark backgrounds.
const COLORS = Object.freeze(['03', '04', '06', '07', '10', '12', '13']);

const B = '\x02';
const C = '\x03';

/** Same font all day, a different one tomorrow. */
function fontOfDay(date = new Date()) {
    const day = Math.floor(date.getTime() / 86400000);
    return FONTS[day % FONTS.length];
}

// A different font on every line, never the same one twice running (owner,
// 2026-11-29: "the font style was same all the time"). The daily topic still
// uses fontOfDay() so it stays one look all day.
let lastFont = '';
function nextFont(rnd = Math.random) {
    const pool = FONTS.filter((f) => f !== lastFont);
    lastFont = pool[Math.floor(rnd() * pool.length) % pool.length];
    return lastFont;
}

const KEEP = /^(https?:\/\/\S+|www\.\S+|#\S+|!!\S*|\$\$?\S*|[,.][a-z]\S*|@\S+)$/i;

/**
 * Style one line.
 * @param {string} text
 * @param {{names?:string[], font?:string, color?:string|null, rnd?:Function}} o
 */
function style(text, o = {}) {
    // A command must reach the other bot exactly as typed.
    if (/^\s*(!!|\$\$?|\.|,)[a-z]/i.test(String(text))) return String(text);
    const names = new Set((o.names || []).map((n) => String(n).toLowerCase()));
    const font = o.font || nextFont(o.rnd || Math.random);
    const rnd = o.rnd || Math.random;
    const color = o.color === null ? null : (o.color || COLORS[Math.floor(rnd() * COLORS.length)]);
    // Only ONE short run of words gets the font (owner, 2026-11-29: "dont let
    // it use up every word with fancy font so it dont take much space"). A
    // fancy letter is 4 bytes; a fully styled line overflowed IRC's 512-byte
    // limit and was cut off mid-sentence.
    const toks = String(text).split(/(\s+)/);
    const plainWord = (tok) => tok && !/^\s+$/.test(tok) && !KEEP.test(tok) && !/[^\x00-\x7F]/.test(tok)
        && !names.has(tok.replace(/^[^A-Za-z0-9_]+|[^A-Za-z0-9_]+$/g, '').toLowerCase());
    const eligible = toks.map((t, i) => (plainWord(t) ? i : -1)).filter((i) => i >= 0);
    const runLen = Math.max(1, Math.min(eligible.length, o.runWords || (2 + Math.floor(rnd() * 3))));
    const startAt = eligible.length > runLen ? Math.floor(rnd() * (eligible.length - runLen + 1)) : 0;
    const fancy = new Set(eligible.slice(startAt, startAt + runLen));
    const out = toks.map((tok, i) => {
        if (!tok || /^\s+$/.test(tok)) return tok;
        const m = tok.match(/^([^A-Za-z0-9_\[\]{}^|`\\-]*)(.*?)([^A-Za-z0-9_\[\]{}^|`\\-]*)$/);
        const [, pre, core, post] = m || ['', '', tok, ''];
        if (core && names.has(core.toLowerCase())) return `${pre}${B}${core}${B}${post}`;
        if (!fancy.has(i)) return tok;                                   // the rest stays plain
        return CoolFonts.transform(tok, font, 'none');
    }).join('');
    return color ? `${C}${color}${out}${C}` : out;
}

/** Remove IRC formatting (for Discord, logs, and comparing lines). */
function plain(text) {
    return String(text).replace(/\x03\d{0,2}(,\d{1,2})?|[\x02\x0f\x16\x1d\x1f]/g, '');
}

module.exports = { style, plain, fontOfDay, nextFont, FONTS, COLORS };
