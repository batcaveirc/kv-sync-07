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

/** Today's topic text. The plain date label is kept so a restart can recognise it. */
// opts.nsfw: the room's NSFW switch, shown as a plain "NSFW on/off" so people
// know — the switch itself never rewrites the topic (owner, 2026-11-29).
function dailyTopic(ms = Date.now(), maxBytes = TOPIC_MAX_BYTES, opts = {}) {
    const tag = opts.nsfw === undefined ? '' : `NSFW ${opts.nsfw ? 'on' : 'off'} ✦ `;
    const day = istDay(ms);
    const font = fontOfDay(new Date(ms + IST_MS));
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
