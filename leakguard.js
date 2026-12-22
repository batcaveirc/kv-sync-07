'use strict';
// Nothing about the bot's plumbing is ever said in a room or to a non-owner
// (owner, 2026-11-30, after Pollinations' "This model needs a paid balance ...
// [Top up](...)" was posted in #batcave: "never share any kind of details
// relating to those things on chat ever").
//
// Two layers use this:
//   1. providerNotice(): an AI reply that is really the service talking
//      (billing, quota, key) is treated as a failed call — the provider is
//      benched and the next one answers (adultai.guardNotice).
//   2. leakReason(): every outgoing PRIVMSG/NOTICE/TOPIC is checked last,
//      just before the socket (action-bot.js outboundAllowed). A match is
//      dropped and logged. Lines addressed to an owner are exempt, so the
//      owner's own diagnostics (,aicheck) still arrive.
//
// Every pattern is shaped like plumbing, not like conversation: "top up your
// phone", "Gemini season", "my balance is zero" all pass (test/providernotice.js and test/leakwire.js,
// the second driving the real bot). Measured on 821 real room lines: 1 hit, the leak.

// Billing / quota / account notices from AI and media services.
const NOTICE = [
    ['billing notice', /paid balance/i],
    ['billing notice', /\binsufficient (balance|credits?|funds|quota)\b/i],
    ['billing notice', /\b(this|the) model (needs|requires) (a )?(paid|credit|balance)/i],
    ['account notice', /if this isn.?t your \w+ account/i],
    ['account notice', /contact whoever runs the (app|service)/i],
    ['billing notice', /\b(add|buy|purchase) (more )?credits\b/i],
    ['key notice', /\b(api[ -]?key|access token|auth(entication)? token)\b.{0,20}\b(invalid|missing|required|expired|revoked|rejected)\b/i],
    ['quota notice', /\brate[ -]?limit(ed)? (exceeded|reached|hit)\b/i],
    ['quota notice', /\bquota (exceeded|exhausted|reached)\b/i],
    ['quota notice', /\btoo many requests\b/i],
    ['billing notice', /\bupgrade (your|to a) (plan|paid|tier)/i],
];

// Anything else that is internal: keys, service hosts, error traces, runner paths.
const INTERNAL = [
    ['secret', /\b(sk|gsk|pk|rk|sk-or-v1)[-_][A-Za-z0-9_-]{16,}/],
    ['secret', /\bAIza[0-9A-Za-z_-]{20,}/],
    ['secret', /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
    ['secret', /\bBearer\s+[A-Za-z0-9._~+/-]{12,}/i],
    ['secret', /\bxox[abpr]-[A-Za-z0-9-]{10,}/],
    ['service host', /\b(api\.groq\.com|generativelanguage\.googleapis\.com|openrouter\.ai|pollinations\.ai|api\.venice\.ai|api\.cloudflare\.com|api\.github\.com)\b/i],
    ['service error', /\b(groq|gemini|pollinations|openrouter|venice|cloudflare|github)\b[^.!?]{0,40}\b(HTTP|status|error|failed|benched|quota|credit|balance|key|token|402|401|403|429|5\d\d)\b/i],
    ['service error', /\bHTTP [45]\d\d\b/],
    ['error trace', /\b(TypeError|ReferenceError|SyntaxError|RangeError|UnhandledPromiseRejection\w*|Traceback \(most recent call last\))\b/],
    ['error trace', /\bat (async )?[\w.<>$]+ \((\/|node:)[^)]*:\d+:\d+\)/],
    ['error trace', /\b(ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE)\b/],
    ['runner detail', /\/home\/runner\/|\bprocess\.env\b|\bGITHUB_TOKEN\b|\b[A-Z]+_API_KEY\b/],
];

/** IRC colours/bold off, fancy-font letters back to plain (NFKC: "𝒆𝒔𝒕" -> "est"). */
function plain(text) {
    return String(text || '')
        .replace(/\x03\d{0,2}(,\d{1,2})?|[\x02\x0f\x11\x16\x1d\x1e\x1f]/g, '')
        .normalize('NFKC');
}

function providerNotice(text) {
    const t = plain(text);
    return NOTICE.some(([, r]) => r.test(t));
}

/** Why this text must not be shown to the room, or '' when it is fine. */
function leakReason(text) {
    const t = plain(text);
    for (const [why, r] of NOTICE.concat(INTERNAL)) if (r.test(t)) return why;
    return '';
}

/**
 * For a raw IRC line: why it must not go out, or ''. Only chat-carrying lines
 * are checked. `isOwnerNick` exempts lines sent privately to an owner.
 */
function lineLeak(line, isOwnerNick = () => false) {
    const m = /^(?:@\S+ )?(PRIVMSG|NOTICE|TOPIC) (\S+) :(.*)$/is.exec(String(line || ''));
    if (!m) return '';
    const [, , target, text] = m;
    if (!target.startsWith('#') && isOwnerNick(target)) return '';
    // Partner-bot bookkeeping (::hb, ::saw, ::act) is machine traffic.
    if (/^::\w+/.test(text)) return '';
    return leakReason(text);
}

// ── What she SAYS (owner, 2026-11-30: "the rooms are nsfw so be lenient ...
// stop only the absolute necessary things"). Adult talk is allowed. Only these
// are stopped, on lines the bot itself writes (chatSay), from the Discord
// record of 16-30 Nov:
//   - anything sexual next to anything that says "minor" — one line paired
//     "sexy dress" with "school girl";
//   - saying she is a bot ("Just a bot trying to play matchmaker, ignore the
//     spam lol", "did the chatbot just drop a moonlit joke");
//   - typing a command into the room (",yt …", "!!yt …": 42 of them);
//   - claiming an action she did not take ("Topic changed to …").
const MINOR = /\b(school ?girls?|school ?boys?|school ki|schoolgirl|teen(ager|agers|s)?|under ?age(d)?|minors?|child(ren)?|kids?|little girls?|chhoti (ladki|bachi)|bach?ch?i|nabalig|lolita|loli|jail ?bait|1[0-7] ?(yo|y\/o|yrs?|years? old|saal)|class (5|6|7|8|9|10|11|12)(th)?)\b/i;
const SEXUAL = /\b(sex\w*|nude\w*|naked|horny|kiss\w*|bed|fuck\w*|chod\w*|chud\w*|boobs?|tits?|ass|dick|cock|pussy|lund|cho+t|chut|rape\w*|seduc\w*|kinky|porn\w*|arous\w*|moan\w*|lingerie|strip\w*|hot(tie)?|naughty|bang\w*|thigh\w*|lust\w*)\b/i;
const SELF_BOT = /\b(i'?m|i am|just|only|me,? (a|an|the)) ?(a |an |the )?(bot|chat ?bot|robot|ai|language model)\b|\bthe chat ?bot\b|\bas an ai\b/i;
// A slur in HER line (2026-12-01: "the scroll bar is bored of you cock sucking
// faggot" went out as Natalie38). Swearing is allowed in this room; a slur never
// is — the network bans the client for it and the channel can go with it.
const SLUR = /\b(fag+(ot|it|s)?|faggots?|retard(ed|s)?|nigg(a|er|ers|as|az)|tranny|trannies|chink|kike|spic|chamar|bhangi|katu(a|e|we)|katwe)\b/i;
const TYPED_CMD = /^\s*(!!|\$\$?|,|\.)[a-z]{2,}\b/i;
const FAKE_ACTION = /\btopic changed to\b|\bhas (kicked|banned|muted) \w+/i;
function talkBlock(text, opts = {}) {
    const minorNick = typeof opts.minorNick === 'function' ? opts.minorNick : () => false;
    const t = plain(text);
    if (SEXUAL.test(t) && (MINOR.test(t) || t.split(/[^\w|^\-]+/).some((w) => w && minorNick(w)))) return 'sexual + minor';
    if (SLUR.test(t)) return 'a slur';
    // Unprompted, never. But when somebody has just asked her straight out
    // ("are you a bot?"), she does not claim to be human (2026-12-22) — so the
    // answer that owns it is allowed through.
    if (SELF_BOT.test(t) && !opts.askedBot) return 'calls herself a bot';
    if (TYPED_CMD.test(t)) return 'a typed command';
    if (FAKE_ACTION.test(t)) return 'claims an action';
    return '';
}

// "are you a bot", "Sophie85 is bot?", "kya tum bot ho", "bot hai kya".
const ASKS_BOT = /\b(are|r|is|ur|you|u)\s+(you|u|she|ya|an?|real|human|\w+\d*)?\s*(a\s+|an\s+)?(bot|ai|robot|chat ?bot)\b\s*\??|\b(bot|ai|robot)\s*(ho|hai|hain|h|he)\b|\b(tum|tu|aap|ye|yeh)\s+(bot|ai|robot)\b|\bare\s+you\s+(real|human)\b/i;
module.exports = { providerNotice, leakReason, lineLeak, plain, talkBlock, ASKS_BOT };
