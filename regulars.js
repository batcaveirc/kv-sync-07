'use strict';
// What she already knows about each regular (owner, 2026-12-01: "from discord
// you now know how every user talks ... use that into your current bots to be
// already knowing them like real people"). Built offline from the room's
// Discord record: language, how they type, emoji, topics, who they chat with,
// when they are around. Nothing sexual, no age/health/politics, no quotes.
// Lives in the USER_NOTES secret, never in this PUBLIC repo or a variable
// (variables are printed in the public run logs). JSON {nick_lower: note}.
const stem = (n) => String(n || '').toLowerCase().replace(/[^a-z]/g, '');
let notes = null; let byStem = new Map();

function load() {
    if (notes) return notes;
    notes = {};
    try {
        const raw = JSON.parse(process.env.USER_NOTES || '{}');
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
            for (const [k, v] of Object.entries(raw)) notes[String(k).toLowerCase()] = String(v).slice(0, 300);
        }
    } catch (e) { console.log('[regulars] USER_NOTES is not valid JSON — no notes'); }
    byStem = new Map();
    for (const [k, v] of Object.entries(notes)) if (stem(k).length >= 4 && !byStem.has(stem(k))) byStem.set(stem(k), v);
    return notes;
}

function noteFor(nick) {
    const n = String(nick || '').toLowerCase();
    const all = load();
    return all[n] || (stem(n).length >= 4 ? byStem.get(stem(n)) || '' : '');
}

function promptLine(nick) {
    const v = noteFor(nick);
    return v ? `You already know ${nick} from the room: ${v}. Talk to them like someone who knows them - `
        + 'match their vibe - but never recite this or say you keep notes.' : '';
}

module.exports = { noteFor, promptLine, _reset: () => { notes = null; } };
