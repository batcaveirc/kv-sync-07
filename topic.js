'use strict';
// A fresh #batcave topic every day (owner, 2026-11-29: "keep chasing the topic
// of room to make it seem new everyday"), in the font of the day.
//
// Deliberately boring about WHEN: once a day, after DAILY_TOPIC_HOUR IST, and
// never again that day — the owner has already complained about a bot that
// rewrote the topic on every connect. The date is IN the topic, so a restart
// can see it has already been done today, and a topic a PERSON set today is
// left alone until tomorrow.

const { style, fontOfDay } = require('./style');
const { QUESTIONS } = require('./hostlines');

// One per weekday (0 = Sunday), each an invitation to do something today.
const DAY_THEMES = Object.freeze([
    'Sunday slow mode — share the song on repeat this week',
    'Monday mood check — rate your day 1 to 10 and why',
    'Throwback Tuesday — the song or show that defined your school days',
    'Wild card Wednesday — ask the room the question you never get to ask',
    'Throwback Thursday — first crush, first concert, first fail',
    'Filmy Friday — your all-time favourite dialogue, go',
    'Saturday night lounge — where are you and what are you sipping',
]);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const IST_MS = 5.5 * 3600000;

/** The IST calendar day for a timestamp: {key:'2026-11-29', label:'29 Nov', weekday, hour, index}. */
function istDay(ms = Date.now()) {
    const d = new Date(ms + IST_MS);
    return {
        key: d.toISOString().slice(0, 10),
        label: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`,
        weekday: d.getUTCDay(),
        hour: d.getUTCHours(),
        index: Math.floor((ms + IST_MS) / 86400000),
    };
}

// A fancy letter is 4 bytes, and the server cuts a topic at TOPICLEN BYTES —
// fully styled, the topic ran to 518. So the styling steps down until it fits.
const TOPIC_MAX_BYTES = Math.max(120, Number(process.env.TOPIC_MAX_BYTES) || 300);

// The "welcome board" style (owner, 2026-11-29, modelled on the emoji room's
// topic): a greeting, two house rules, the 18+ note, a couple of the room's
// Discord emoji. Every other day, a different combination each time, and only
// ONE short phrase in a fancy font and one in colour so it still fits.
const WELCOMES = Object.freeze([
    'Welcome to the night shift', 'Welcome to the Inner Circle', 'Pull up a chair, the bats are awake',
    'You found the cave — stay a while', 'Lights low, vibes high', 'The cave is open, come in',
    'Welcome home, night owls', 'Late-night lounge is open',
]);
const RULES = Object.freeze([
    'Judged by actions, not your name', 'No spam or ads', 'No harassment, no drama',
    'Be respectful to all', 'Flirt nicely, take no for an answer', 'Say hi, someone will answer',
    'Keep it fun, keep it kind', 'DMs only with permission',
]);
const MOJI = Object.freeze([':skeletonblobparty:', ':d-nonono:', ':acid-cat:', ':memeduckwalk:',
    ':parrot:', ':patrickseaweeddance:']);
const COLORS = ['04', '06', '07', '10', '12', '13'];
const at = (arr, n) => arr[Math.abs(n) % arr.length];

function welcomeTopic(day, font, tag, maxBytes) {
    const n = day.index;
    const w = at(WELCOMES, n * 7 + 3);
    const r1 = at(RULES, n * 5), r2 = at(RULES, n * 5 + 3);
    const m = [at(MOJI, n), at(MOJI, n * 3 + 1)].filter((x, i, a) => a.indexOf(x) === i).join(' ');
    const col = (t) => `\x03${at(COLORS, n)}${t}\x03`;
    const fancy = (t) => style(t, { font, color: null, runWords: 4 });
    const build = (useFancy, useMoji) => `🦇 \x02${useFancy ? fancy('The BatCave') : 'The BatCave'}\x02 ✦ ${day.label} ✦ `
        + `${useFancy ? fancy(w) : w} | ⚖ ${col(r1)} | ${r2} | 🔞 18+ ${useMoji ? '| ' + m + ' ' : ''}✦ ${tag},help`;
    for (const [a, b] of [[1, 1], [1, 0], [0, 1], [0, 0]]) {
        const t = build(a, b);
        if (Buffer.byteLength(t) <= maxBytes) return t;
    }
    return '';
}

/** Today's topic text. The plain date label is kept so a restart can recognise it. */
// opts.nsfw: the room's NSFW switch, shown as a plain "NSFW on/off" so people
// know — the switch itself never rewrites the topic (owner, 2026-11-29).
function dailyTopic(ms = Date.now(), maxBytes = TOPIC_MAX_BYTES, opts = {}) {
    const tag = opts.nsfw === undefined ? '' : `NSFW ${opts.nsfw ? 'on' : 'off'} ✦ `;
    const day = istDay(ms);
    const font = fontOfDay(new Date(ms + IST_MS));
    // Alternate days: the welcome board; the others: theme + question.
    if (opts.style !== 'question' && (opts.style === 'welcome' || day.index % 2 === 1)) {
        const t = welcomeTopic(day, font, tag, maxBytes);
        if (t) return t;
    }
    const theme = DAY_THEMES[day.weekday];
    const q = QUESTIONS[day.index % QUESTIONS.length];
    const f = (t, on) => (on ? style(t, { font, color: null }) : t);
    const build = (titleF, themeF, qF) => `\x02${f('The BatCave', titleF)}\x02 ✦ ${day.label} ✦ `
        + `${f(theme, themeF)} ✦ ${f(`today's question: ${q}`, qF)} ✦ ${tag},help`;
    for (const [a, b, c] of [[1, 1, 1], [1, 1, 0], [1, 0, 0], [0, 0, 0]]) {
        const t = build(a, b, c);
        if (Buffer.byteLength(t) <= maxBytes) return t;
    }
    return `\x02The BatCave\x02 ✦ ${day.label} ✦ ${theme} ✦ ${tag},help`;
}

/** Does this topic already belong to today? */
function isTodays(topic, ms = Date.now()) {
    const plainTopic = String(topic || '').replace(/\x03\d{0,2}(,\d{1,2})?|[\x02\x0f\x16\x1d\x1f]/g, '');
    return plainTopic.includes(`✦ ${istDay(ms).label} ✦`);
}

module.exports = { dailyTopic, isTodays, istDay, DAY_THEMES };
