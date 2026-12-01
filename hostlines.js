'use strict';
// What a host says, built so it never sounds like the same bot twice.
//
// Owner, 2026-11-29: "the icebreaker in the room asking same question dont make
// it feel like a bot be creative and be new all the time when new ppl arrive
// make them feel like real person is talking to them and then redirect them to
// other users."
//
// A line is assembled from parts — an opener, an introduction, a question —
// so the same sentence almost never comes round twice, and a question is not
// asked again until thirty others have been. The AI writes the line first when
// the budget allows (host.js); these are the fallback, and the variety floor.

const QUESTIONS = [
    'what was the best thing you ate this week?',
    'which song are you embarrassed to love?',
    'what would you do with a completely free day tomorrow?',
    'tea or coffee, and how strong?',
    'what\'s the last thing that made you laugh out loud?',
    'which city would you move to if you could pick anywhere?',
    'what\'s a song you can play again and again?',
    'are you a night owl or do you actually sleep?',
    'what\'s your comfort food when the day goes badly?',
    'what were you obsessed with as a kid?',
    'what\'s something you\'re weirdly good at?',
    'mountains or beach, and why?',
    'what\'s the one show everyone should watch?',
    'what\'s a place you\'ve been that surprised you?',
    'what are you looking forward to this month?',
    'street food or a fancy dinner?',
    'what\'s the best advice anyone ever gave you?',
    'which festival do you enjoy the most?',
    'if you could learn one skill overnight, what would it be?',
    'what\'s the most random thing in your bag right now?',
    'rain or winter — which one wins?',
    'what\'s a song that takes you straight back to school days?',
    'what do you do when you can\'t sleep?',
    'who\'s the funniest person you know?',
    'what\'s something small that always cheers you up?',
    'what\'s your go-to order at a chai stall?',
    'do you plan trips properly or just go?',
    'what\'s a hobby you keep meaning to start?',
    'what\'s the best thing about where you live?',
    'cricket, football or neither?',
    'what were you doing before you came here tonight?',
    'which era of Bollywood songs is the best?',
    'what\'s the last thing you ate that was actually worth it?',
    'what\'s your hidden talent nobody knows about?',
    'sweet tooth or spicy everything?',
    'what\'s a food you hated as a kid but love now?',
    'what\'s the strangest job you\'ve ever thought of doing?',
    'if tonight had a soundtrack, what would be playing?',
    'what\'s one thing on your bucket list?',
    'what\'s the best road trip you\'ve been on?',
];

const OPEN = [
    'hey {n}', 'heyy {n}', 'oh hi {n}', 'welcome {n}', '{n}! hey', 'look who\'s here — hi {n}',
    'ayy {n} 👋', 'hello {n}, good timing', 'hiii {n}', '{n}, welcome in', 'there you are {n}',
    'hey hey {n}', 'oh nice, {n} is here',
];

// Introduces the newcomer {n} to someone already here {x}, then asks {q}.
const INTRO = [
    '{x} is around, {x} — {q}',
    'you should meet {x}. {x}, {n} needs to hear this: {q}',
    '{x} and {n}, quick one for you both — {q}',
    '{x} is the one to talk to here. {x}: {q}',
    'sit with {x} for a bit. {x}, {q}',
    '{x}, be nice to {n} 😄 and tell them — {q}',
    'we were just about to ask {x} something, so — {x}, {n}: {q}',
];

const ALONE = [
    'make yourself at home — {q}',
    'grab a seat. tell me, {q}',
    'it\'s a slow minute, so: {q}',
    'glad you came. {q}',
];

// Two people present, silent room: {a} and {b}, then {q}.
const PAIR = [
    '{a}, {b} — settle this for the room: {q}',
    'ok {a} and {b}, {q}',
    '{a} you look like you\'d have a good answer, and {b} can disagree: {q}',
    'random one for {a} and {b} — {q}',
    'so {a}, {b}… {q}',
    '{a}, {b}, the room is too quiet. {q}',
    'question for {a} first, then {b}: {q}',
    '{b} and {a}, go: {q}',
];

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length) % arr.length];
const fill = (t, v) => t.replace(/\{(\w)\}/g, (m, k) => (v[k] == null ? m : v[k]));

class Lines {
    constructor(rnd = Math.random) {
        this.rnd = rnd;
        this.usedQ = [];          // last questions asked, never repeated within 30
        this.usedT = [];          // last templates, never repeated within 4
    }

    question() {
        const fresh = QUESTIONS.filter((q) => !this.usedQ.includes(q));
        const q = pick(fresh.length ? fresh : QUESTIONS, this.rnd);
        this.usedQ.push(q);
        // Every question is used once before any comes round again.
        if (this.usedQ.length > QUESTIONS.length - 1) this.usedQ.shift();
        return q;
    }

    _template(pool) {
        const fresh = pool.filter((t) => !this.usedT.includes(t));
        const t = pick(fresh.length ? fresh : pool, this.rnd);
        this.usedT.push(t);
        if (this.usedT.length > 4) this.usedT.shift();
        return t;
    }

    /** Greet newcomer(s) {n}, and hand them to {x} if anyone is here. */
    welcome(n, x) {
        const open = fill(pick(OPEN, this.rnd), { n });
        const q = this.question();
        const rest = x ? fill(this._template(INTRO), { n, x, q }) : fill(this._template(ALONE), { q });
        return `${open}, ${rest}`;
    }

    /** Get two people talking to each other. */
    pair(a, b) {
        return fill(this._template(PAIR), { a, b, q: this.question() });
    }

    /** Recently asked questions, so the AI can be told not to repeat them. */
    recent() { return this.usedQ.slice(-12); }

    /** Remember a line the AI wrote, so its question is not asked again either. */
    noteAi(line) {
        this.usedQ.push(String(line).slice(0, 160));
        if (this.usedQ.length > 30) this.usedQ.shift();
    }
}

module.exports = { Lines, QUESTIONS, OPEN, INTRO, ALONE, PAIR };
