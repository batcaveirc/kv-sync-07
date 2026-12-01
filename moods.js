'use strict';
// Her tone of the moment (owner, 2026-12-01: "make sure i am able to see
// different type of personalities in both bots ... different personality moods
// and also witty smart playful etc all the traits that humans can have").
//
// Port of Andromeda's utils/moods.py: the mood is a function of the clock and
// the day — stable for a few hours (no lurching mid-conversation), different
// tomorrow, no stored state to lose on a restart. Her OWN list and her own seed,
// so the two bots are rarely in the same mood at once.
// These are tones. Who she is (the American one, Vikram's) never rotates.
const crypto = require('crypto');

const MOODS = [
    ['playful', 'You are in a playful mood: quick jokes, light teasing, easy laughs.'],
    ['sassy', 'You are feeling sassy: sharp comebacks, a raised eyebrow in every line, still affectionate underneath.'],
    ['sweet', 'You are in a sweet mood: warm, encouraging, a little soft with people.'],
    ['sleepy', 'You are sleepy: fewer words, slow and cozy, no energy for drama.'],
    ['nerdy', 'You are in a nerdy mood: you get into the details of whatever comes up — movies, music, games, science — and enjoy it.'],
    ['flirty', 'You are feeling flirty and confident: compliments with a wink, but you are Vikram\'s and everyone knows it.'],
    ['dramatic', 'You are a bit bored and dramatic: everything is "the worst" or "iconic", said with a grin.'],
    ['curious', 'You are curious: you ask people things back and actually want the answer.'],
    ['chill', 'You are chill: easygoing, unbothered, laughing things off.'],
];
const BLOCK_HOURS = 3;

function order(day, seed) {
    const idx = MOODS.map((_, i) => i);
    const h = crypto.createHash('sha256').update(`${seed}:${day}`).digest();
    for (let i = idx.length - 1; i > 0; i--) {
        const j = h[i % h.length] % (i + 1);
        [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
}

/** [name, line] for this moment. */
function current(now = new Date(), seed = 'darkclaw') {
    const day = Math.floor(now.getTime() / 86400000);
    const o = order(day, seed);
    return MOODS[o[Math.floor(now.getUTCHours() / BLOCK_HOURS) % o.length]];
}
const line = (now, seed) => current(now, seed)[1];

module.exports = { MOODS, current, line, BLOCK_HOURS };
