'use strict';
// ,host — the bot hosts a room like a person would (owner request 2026-11-28).
//
//   "it talks to everyone like a normal human would ... it can invite people to
//    populate the room once people start talking and the bot does icebreakers
//    between users then it goes quiet"
//
// One decision per room per tick (a minute), and every decision is a cheap
// look at lines already in memory. Nothing here talks to the server except
// through say() and invite(), which go through the bot's paced send queue, and
// the AI is asked at most AI_PER_HOUR times an hour across ALL rooms — with a
// canned line when the budget says no. So host mode cannot be what floods the
// server or burns the AI allowance.
//
// What it does, in order of priority, at most one per tick:
//   1. somebody said hello to the room and nobody answered → greet them
//   2. the room had a conversation and it died down       → one icebreaker
//      pairing two people who were just here
//   3. people are talking and the room is small           → invite 1-3 people
//      through the recruiter (same safety filters as ,recruit)
// And it says NOTHING while:
//   - the conversation is flowing on its own (that is "then it goes quiet")
//   - any of our bots spoke in the last few minutes (no two hosts talking over
//     each other, no bot answering a bot)

const { Lines } = require('./hostlines');

const MIN = 60000;
const DEF = Object.freeze({
    flowWindow: 4 * MIN,       // "is it flowing?" looks this far back
    flowLines: 4,              // ≥ this many human lines, from ≥2 people
    botQuiet: 5 * MIN,         // after any of ours spoke, say nothing for this long
    lullAfter: 3 * MIN,        // the room has been silent this long…
    lullWindow: 20 * MIN,      // …after ≥2 people talked within this window
    // 2026-12-04: 1 in 10 unprompted lines got an answer — fewer, and to one person.
    iceGap: 25 * MIN,          // between icebreakers in one room
    icePerHour: 2,
    greetWithin: 90 * 1000,    // a hello older than this is stale
    arrivalWithin: 3 * MIN,    // welcome people who joined this recently
    openerSilence: 5 * MIN,    // a room with people in it, silent this long, gets an opener
    greetGap: 6 * MIN,         // 2026-12-05: was 3 — greeting bursts read as a bot
    activeWindow: 15 * MIN,    // recruiting only while people are talking
    inviteGapMin: 6 * MIN,
    inviteGapMax: 12 * MIN,
    inviteBatch: 15,           // owner: "at least 15 ppl"; the send queue paces them
    // Owner, 2026-12-04: "invite every 5 second till the room is talking then
    // only talk or else continue inviting". One invite this often while the room
    // is NOT talking, none while it is. 0 = the old batches every 6-12 minutes.
    inviteEvery: Math.max(0, Number(process.env.HOST_INVITE_EVERY_SEC ?? 5)) * 1000,
    roomTarget: 25,            // stop inviting at this many humans present
    aiPerHour: 10,
    // Back seat: this many people with this many lines in the window means the
    // room is carrying itself — no greetings, icebreakers, invites, anything.
    seatWindow: 10 * MIN,
    seatPeople: 3,
    seatLines: 10,
});

const GREETING = /^(hi+|hey+|hello+|helo|hlo|hii+|yo+|sup|namaste|salam|good (morning|evening|night|afternoon)|anyone( here| there| alive)?|koi (hai|h)|kya haal)\b[\s\S]{0,30}$/i;

// One person, one question — never two strangers paired by name (2026-12-04:
// 1 in 10 of those got an answer in the room's Discord record).
const ICEBREAKERS = Object.freeze([
    '{a} settle something: chai or coffee at 2am?',
    'ok {a}, what song has been stuck in your head this week?',
    '{a} which city would you move to tomorrow if money didn\'t matter?',
    'night owl or early bird, {a}?',
    'so {a}, if you could only eat one cuisine forever?',
    '{a} mountains or beach, defend it',
    '{a} what\'s a small thing that made your day lately?',
])

const WELCOMES = Object.freeze([
    'welcome in {n} 👋',
    'hey {n}! where you joining from?',
    '{n}, welcome! quick one to break the ice: chai or coffee?',
    'ayy {n}',
]);

const GREETINGS = Object.freeze([
    'hey {n}, pull up a chair',
    'heyy {n} 👋 how\'s the night going?',
    'hi {n}! good timing, the room was getting sleepy',
    '{n}! welcome in, what brings you here tonight?',
    'hey {n}, make yourself at home',
]);

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const fill = (t, vars) => t.replace(/\{(\w)\}/g, (m, k) => (vars[k] == null ? m : vars[k]));

class Host {
    /**
     * @param {object} d
     *   now(), rnd(), log(tag,msg)
     *   say(chan, line)
     *   lines(chan) → [{at, nick, msg}] recent room history, oldest first
     *   isOurs(nick) → true for any of our bots (including ourselves)
     *   humansIn(chan) → number of people present who are not our bots
     *   canInvite(chan) → whether recruiting from this room makes sense
     *   invite(n) → [{target, chan}] actually invited
     *   ai(prompt) → Promise<string|null>   one short line, or null
     *   aiOk() → the bot's own global AI rate gate
     */
    constructor(d, opts = {}) {
        this.d = d;
        this.o = { ...DEF, ...opts };
        this.rooms = new Map();          // chanKey -> state
        this.aiCalls = [];               // timestamps, across all rooms
        this.punished = new Map();       // nick -> when the bot last punished them
        this.lines = new Lines(() => this._rnd());
    }

    _key(chan) { return String(chan || '').toLowerCase(); }
    _now() { return this.d.now ? this.d.now() : Date.now(); }
    _rnd() { return this.d.rnd ? this.d.rnd() : Math.random(); }

    on(chan) {
        const k = this._key(chan);
        if (!this.rooms.has(k)) {
            this.rooms.set(k, {
                chan, since: this._now(), lastIce: 0, ice: [], lastGreet: 0,
                // lastInvite 0: the first batch may go out on the first tick, not
                // 6-12 minutes after ,host on (owner: "its not inviting users?").
                greetFor: null, lastInvite: 0, inviteGap: this._gap(),
                invited: 0, greeted: 0, icebreakers: 0, busy: false,
            });
        }
        return this.rooms.get(k);
    }
    off(chan) { return this.rooms.delete(this._key(chan)); }
    /** Who switched it on, so a lower rank cannot undo the owner's choice. */
    lockedByOwner(chan) { const s = this.rooms.get(this._key(chan)); return Boolean(s && s.ownerOn); }
    isOn(chan) { return this.rooms.has(this._key(chan)); }

    status(chan) {
        const s = this.rooms.get(this._key(chan));
        if (!s) return 'Host mode is OFF here. ,host on to start.';
        const mins = Math.round((this._now() - s.since) / MIN);
        return `Host mode ON for ${mins}m — ${s.icebreakers} icebreakers, ${s.greeted} greetings, `
            + `${s.invited} invited. Right now: ${this._mood(s.chan)}. Invites: ${this._inviteWhy(s)}.`;
    }

    /** Why the next batch is or is not going out — said plainly, never silent. */
    _inviteWhy(s) {
        if (this.o.inviteEvery) {
            if (this._now() < (this.pausedUntil || 0)) return 'paused — the server asked us to slow down';
            return this._flowing(s.chan) || this._backSeat(s.chan) ? 'paused while the room is talking'
                : `one every ${Math.round(this.o.inviteEvery / 1000)}s while the room is quiet`;
        }
        if (this._backSeat(s.chan)) return 'paused while the room is busy';
        if (!this.d.canInvite(s.chan)) return 'cannot see any recruit room (none set, or banned from all)';
        const humans = this.d.humansIn(s.chan);
        if (humans >= this.o.roomTarget) return `room already has ${humans} people (target ${this.o.roomTarget})`;
        const wait = s.lastInvite + s.inviteGap - this._now();
        if (wait > 0) return `next batch of ${this.o.inviteBatch} in ~${Math.ceil(wait / MIN)}m`;
        return `batch of ${this.o.inviteBatch} due on the next tick`;
    }

    _gap() {
        const { inviteGapMin: a, inviteGapMax: b } = this.o;
        return a + Math.floor(this._rnd() * (b - a));
    }

    _humanLines(chan, within) {
        const t = this._now();
        return (this.d.lines(chan) || [])
            .filter((e) => e && e.nick && t - e.at <= within && !this.d.isOurs(e.nick));
    }

    _oursSpokeWithin(chan, within) {
        const t = this._now();
        return (this.d.lines(chan) || []).some((e) => e && this.d.isOurs(e.nick) && t - e.at <= within);
    }

    _flowing(chan) {
        const l = this._humanLines(chan, this.o.flowWindow);
        return l.length >= this.o.flowLines && new Set(l.map((e) => e.nick.toLowerCase())).size >= 2;
    }

    /** Enough people are talking that the host has nothing to add. */
    _backSeat(chan) {
        const l = this._humanLines(chan, this.o.seatWindow);
        return l.length >= this.o.seatLines
            && new Set(l.map((e) => e.nick.toLowerCase())).size >= this.o.seatPeople;
    }

    _mood(chan) {
        if (this._backSeat(chan)) return 'the room is busy — taking a back seat, not inviting either';
        if (this._flowing(chan)) return 'chat is flowing, staying quiet';
        if (this._oursSpokeWithin(chan, this.o.botQuiet)) return 'one of us spoke recently, waiting';
        const recent = this._humanLines(chan, this.o.lullWindow);
        if (!recent.length) return 'room is silent, waiting for someone to talk';
        return 'watching for a lull';
    }

    /** Every line in a hosted room. Only notes greetings; never speaks. */
    onLine(chan, nick, msg) {
        const s = this.rooms.get(this._key(chan));
        if (!s || !nick || this.d.isOurs(nick)) return;
        if (!GREETING.test(String(msg || '').trim())) return;
        const g = s.greetFor;
        // "heyy megha" after megha's "hi" is somebody ANSWERING her, not a new
        // hello to the room: the pending greeting is covered, nothing to add.
        if (g && g.nick.toLowerCase() !== nick.toLowerCase()
            && this._now() - g.at <= this.o.greetWithin) { s.greetFor = null; return; }
        s.greetFor = { nick, at: this._now() };
    }

    /** Called once a minute. At most one action per room. */
    tick() {
        for (const s of this.rooms.values()) {
            if (s.busy) continue;               // an AI line still on its way
            try { this._tickRoom(s); } catch (e) { this.d.log('HOST', `tick ${s.chan}: ${e.message}`); }
        }
    }

    _tickRoom(s) {
        const t = this._now();
        const chan = s.chan;
        // Owner, 2026-11-28: "when ... there are enough people who are
        // participating in convos then it can take back seat and let others
        // talk". Nothing at all — it resumes by itself once the room slows.
        if (this._backSeat(chan)) {
            if (!s.seated) { s.seated = true; this.d.log('HOST', `${chan}: room is busy, taking a back seat`); }
            return;
        }
        if (s.seated) { s.seated = false; this.d.log('HOST', `${chan}: room slowed down, hosting again`); }

        // Invitations first, and whatever the room is doing — an INVITE goes to
        // the person, not the room, so it never interrupts anyone. The owner's
        // order is "invite people ... starting the room with conversations and
        // then taking a back seat": fill the room, THEN get it talking. The
        // first version waited for people to be talking already, so an empty
        // room stayed empty.
        this._maybeInvite(s);

        const quiet = this._flowing(chan) || this._oursSpokeWithin(chan, this.o.botQuiet);
        if (quiet) return;

        // 1. people who just arrived (mostly the ones we invited)
        // Only people still here and not just punished: it welcomed
        // "delhinaughtyfem" seven seconds after she had been de-voiced and left.
        const here = new Set((this.d.present ? this.d.present(chan) : []).map((n) => n.toLowerCase()));
        s.arrivals = (s.arrivals || []).filter((a) => t - a.at <= this.o.arrivalWithin
            && !this._minor(a.nick)
            // A regular coming back is not a newcomer: "hey hey Ruchi, you new here
            // or just quiet?" — Ruchi: "I am older than you here" (2026-12-20).
            && !(this.d.isRegular && this.d.isRegular(a.nick))
            && (!this.d.present || here.has(a.nick.toLowerCase()))
            && !(this.punished.get(a.nick.toLowerCase()) > t - 30 * MIN));
        // Greet only newcomers who SAY something after arriving, one at a time —
        // people answer the ones who talk, they do not hail every joiner (2026-12-05:
        // with invites every 5 s, the host greeted nearly everyone who arrived).
        const spokeUp = s.arrivals.filter((a) => this._humanLines(chan, t - a.at + 1000)
            .some((e) => e.nick.toLowerCase() === a.nick.toLowerCase() && e.at >= a.at));
        if (spokeUp.length && t - s.lastGreet >= this.o.greetGap) {
            const names = [spokeUp[spokeUp.length - 1].nick];
            s.arrivals = s.arrivals.filter((a) => !spokeUp.includes(a));
            s.lastGreet = t;
            s.greeted += names.length;
            const who = names.length === 1 ? names[0]
                : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
            // Hand them to somebody already here — whoever spoke most recently,
            // else anyone present who is not one of the newcomers.
            const newSet = new Set(names.map((n) => n.toLowerCase()));
            const spoke = this._humanLines(chan, 30 * MIN).map((e) => e.nick).reverse();
            const pool = [...spoke, ...(this.d.present ? this.d.present(chan) : [])]
                .filter((n) => !newSet.has(n.toLowerCase()) && !this.d.isOurs(n) && !this._minor(n)
                    && !(this.punished.get(n.toLowerCase()) > t - 30 * MIN));
            // Nobody else is named any more (2026-12-04), so nobody else has to be here.
            this._welcome(s, who, '', this._humanLines(chan, this.o.lullWindow));
            return;
        }

        // 2. a hello nobody answered
        const g = s.greetFor;
        if (g && t - g.at > this.o.greetWithin) s.greetFor = null;
        if (s.greetFor && t - s.lastGreet >= this.o.greetGap) {
            const answered = this._humanLines(chan, t - g.at)
                .some((e) => e.at > g.at && e.nick.toLowerCase() !== g.nick.toLowerCase());
            s.greetFor = null;
            if (!answered && this._stillHere(chan, [g.nick]) && !this._minor(g.nick)) {
                s.lastGreet = t;
                s.greeted += 1;
                this.d.say(chan, fill(pick(GREETINGS, () => this._rnd()), { n: g.nick }));
                return;
            }
        }

        s.ice = s.ice.filter((x) => t - x < 60 * MIN);
        // ,autoai makes a hosted room livelier: icebreakers twice as often.
        const iceGap = s.lively ? Math.min(this.o.iceGap, 12 * MIN) : this.o.iceGap;
        const icePer = s.lively ? Math.max(this.o.icePerHour, 4) : this.o.icePerHour;
        const iceOk = t - s.lastIce >= iceGap && s.ice.length < icePer;
        if (!iceOk) return;

        // 3. a lull after a real conversation: pair two who were just talking
        const recent = this._humanLines(chan, this.o.lullWindow);
        const last = recent.length ? recent[recent.length - 1].at : 0;
        const hereNow = this._hereSet(chan);
        const talkers = [...new Set(recent.map((e) => e.nick))]
            .filter((n) => (!this.d.present || hereNow.has(n.toLowerCase())) && !this._minor(n));
        if (talkers.length >= 2 && last && t - last >= this.o.lullAfter) {
            this._icebreak(s, talkers.slice(-2), recent);
            return;
        }

        // 4. a SILENT room with people in it: start a conversation between two
        //    of them. This is what turns a room of strangers into a room.
        const silentFor = last ? t - last : Infinity;
        const present = (this.d.present ? this.d.present(chan) : []).filter((n) => !this.d.isOurs(n)
            && !this._minor(n)
            && !(this.punished.get(n.toLowerCase()) > t - 30 * MIN));
        if (silentFor >= this.o.openerSilence && present.length >= 2) {
            const shuffled = present.slice().sort(() => this._rnd() - 0.5);
            this._icebreak(s, shuffled.slice(0, 2), recent);
        }
    }

    /** Call every second or so: one invite per inviteEvery while a hosted room is quiet. */
    inviteStep() {
        if (!this.o.inviteEvery) return;
        const t = this._now();
        if (t < (this.pausedUntil || 0)) return;
        for (const s of this.rooms.values()) {
            if (s.busy || t - (s.lastOne || 0) < this.o.inviteEvery) continue;
            if (this._flowing(s.chan) || this._backSeat(s.chan)) {
                if (!s.talkLogged) { s.talkLogged = true; this.d.log('HOST', `${s.chan}: the room is talking — inviting paused`); }
                continue;
            }
            if (s.talkLogged) { s.talkLogged = false; this.d.log('HOST', `${s.chan}: the room went quiet — inviting again`); }
            if (!this.d.canInvite(s.chan) || this.d.humansIn(s.chan) >= this.o.roomTarget) continue;
            s.lastOne = t;
            const sent = this.d.invite(1, s.chan) || [];
            s.invited += sent.length;
            if (!sent.length && t - (s.emptyLogged || 0) > 10 * MIN) {
                s.emptyLogged = t;
                this.d.log('HOST', `${s.chan}: nobody eligible to invite right now`);
            }
        }
    }

    /** The server asked us to slow down: stop inviting for a while. */
    pauseInvites(ms, why) {
        this.pausedUntil = this._now() + ms;
        this.d.log('HOST', `invites paused for ${Math.round(ms / MIN)} min — ${why}`);
    }

    _maybeInvite(s) {
        if (this.o.inviteEvery) return;                 // inviteStep() does it, one at a time
        const t = this._now();
        if (t - s.lastInvite < s.inviteGap) return;
        if (!this.d.canInvite(s.chan) || this.d.humansIn(s.chan) >= this.o.roomTarget) return;
        s.lastInvite = t;
        s.inviteGap = this._gap();
        const sent = this.d.invite(this.o.inviteBatch, s.chan) || [];
        s.invited += sent.length;
        this.d.log('HOST', sent.length
            ? `${s.chan}: invited ${sent.length} — ${sent.map((r) => r.target).join(', ')}`
            : `${s.chan}: nobody eligible to invite this round`);
    }

    /** The bot just punished someone: never welcome or pair them for a while. */
    onPunished(nick) {
        if (nick) this.punished.set(String(nick).toLowerCase(), this._now());
    }

    /** Someone joined a hosted room. */
    onJoin(chan, nick) {
        const s = this.rooms.get(this._key(chan));
        if (!s || !nick || this.d.isOurs(nick)) return;
        (s.arrivals = s.arrivals || []).push({ nick, at: this._now() });
    }

    _aiAllowed() {
        const t = this._now();
        this.aiCalls = this.aiCalls.filter((x) => t - x < 60 * MIN);
        if (this.aiCalls.length >= this.o.aiPerHour) return false;
        if (this.d.aiOk && !this.d.aiOk()) return false;
        this.aiCalls.push(t);
        return true;
    }

    /** A nick that advertises being under 18: never welcomed, greeted or paired. */
    _minor(nick) { return Boolean(this.d.isMinor && this.d.isMinor(nick)); }

    /** Did another of OUR bots speak after `since`? Then this line is stale. */
    _oursSpokeSince(chan, since) {
        return (this.d.lines(chan) || []).some((e) => e && e.at > since && this.d.isOurs(e.nick)
            && !(this.d.isMe && this.d.isMe(e.nick)));
    }

    /** Lowercased nicks in the room right now. */
    _hereSet(chan) {
        return new Set((this.d.present ? this.d.present(chan) : []).map((n) => n.toLowerCase()));
    }

    /**
     * Does this line name somebody who has LEFT? The AI reads recent chat and
     * will happily address whoever spoke in it — "prachi28, are you guys
     * planning a karaoke session?" fifteen minutes after she was gone.
     */
    _namesAbsent(chan, line) {
        if (!this.d.present) return false;
        const here = this._hereSet(chan);
        const known = new Set(this._humanLines(chan, 60 * MIN).map((e) => e.nick.toLowerCase()));
        for (const a of this.rooms.get(this._key(chan))?.arrivals || []) known.add(a.nick.toLowerCase());
        const words = String(line).toLowerCase().split(/[^a-z0-9_\-\[\]{}^|`]+/).filter(Boolean);
        return words.some((w) => known.has(w) && !here.has(w));
    }

    /** Everyone named must still be here when the line is finally sent. */
    _stillHere(chan, names) {
        if (!this.d.present) return true;
        const here = this._hereSet(chan);
        return names.filter(Boolean).every((n) => here.has(n.toLowerCase()));
    }

    _dontRepeat() {
        const r = this.lines.recent();
        return r.length ? `\nDo NOT ask anything like these, already asked: ${r.join(' | ')}` : '';
    }

    /** A newcomer: greet them like a person would, then hand them to someone. */
    _welcome(s, who, other, recent) {
        const canned = () => this.lines.welcome(who, other);
        if (!this.d.ai || !this._aiAllowed()) { this.d.say(s.chan, canned()); return; }
        const talk = recent.slice(-6).map((e) => `${e.nick}: ${String(e.msg).slice(0, 140)}`).join('\n');
        const prompt = `${who} just walked into the room.`
            + (other ? ` ${other} is here too.` : ' Nobody else is talking right now.')
            + (talk ? ` Recent lines:\n${talk}\n\n` : '\n\n')
            + `Write ONE short, casual hello the way a friendly regular would — not a host, not a bot. `
            + `Greet ${who} by name, and only them — never introduce them to anyone else `
            + '(2026-12-04: that was the commonest bot line and nobody answered it). Maybe one light question for them.'
            + ' Under 16 words. No explanation. Mostly lowercase, plain text. Never bring up TV shows, movies or Netflix - food, music, weather or a daily annoyance instead. Only mention things that are IN the recent lines — never '
            + 'invent what anyone said, posted or did.' + this._dontRepeat();
        s.busy = true;
        const started = this._now();
        Promise.resolve(this.d.ai(prompt))
            .then((line) => {
                const first = who.split(/,| and /)[0].trim();
                const ok = line && line.includes(first) && (!other || line.includes(other)) && line.length <= 240
                    && !this._namesAbsent(s.chan, line);
                if (ok) this.lines.noteAi(line);
                this._sayIfHere(s, who.split(/, | and /).concat(other ? [other] : []), ok ? line : canned(), started);
            })
            .catch(() => this._sayIfHere(s, who.split(/, | and /).concat(other ? [other] : []), canned(), started))
            .finally(() => { s.busy = false; });
    }

    /** Say it only if everyone it names is still in the room. */
    _sayIfHere(s, names, line, since = 0) {
        if (!this._stillHere(s.chan, names)) {
            this.d.log('HOST', `${s.chan}: dropped a line — ${names.join(', ')} no longer all here`);
            return;
        }
        // The AI took seconds to write it; if the other bot spoke meanwhile, the
        // room already has its welcome (both welcomed the same pair, 24s apart).
        if (since && this._oursSpokeSince(s.chan, since)) {
            this.d.log('HOST', `${s.chan}: dropped a line — another of our bots spoke while it was being written`);
            return;
        }
        this.d.say(s.chan, line);
    }

    _icebreak(s, pair, recent) {
        const t = this._now();
        s.lastIce = t;
        s.ice.push(t);
        s.icebreakers += 1;
        const [a, b] = pair;
        const canned = () => this.lines.pair(a, b);
        if (!this.d.ai || !this._aiAllowed()) { this.d.say(s.chan, canned()); return; }
        const talk = recent.slice(-8).map((e) => `${e.nick}: ${String(e.msg).slice(0, 140)}`).join('\n');
        const prompt = `${talk ? 'The room went quiet' : 'The room is silent'}. ${a} and ${b} are both here. `
            + (talk ? `Recent lines:\n${talk}\n\n` : 'Nobody has said anything yet.\n\n')
            + ``
            + `Say ONE short, casual line, like a friendly regular would, that gets ${a} and ${b} talking `
            + 'to EACH OTHER — a fresh, specific question or a playful observation (use something either '
            + 'said if you can). Name ONLY ONE of them, the one who spoke most recently. Under 12 words. No greeting, no explanation. Mostly lowercase, plain text. Never bring up TV shows, movies or Netflix - food, music, weather or a daily annoyance instead. Only mention '
            + 'things that are IN the recent lines — never invent what anyone said, posted or did.'
            + this._dontRepeat();
        s.busy = true;
        const started = this._now();
        Promise.resolve(this.d.ai(prompt))
            .then((line) => {
                // One name is enough now (2026-12-04: no pairing strangers); it must name someone here.
                const ok = line && (line.includes(a) || line.includes(b)) && line.length <= 240
                    && !this._namesAbsent(s.chan, line);
                if (ok) this.lines.noteAi(line);
                this._sayIfHere(s, [a, b], ok ? line : canned(), started);
            })
            .catch(() => this._sayIfHere(s, [a, b], canned(), started))
            .finally(() => { s.busy = false; });
    }
}

module.exports = { Host, HOST_DEFAULTS: DEF, GREETING, ICEBREAKERS, GREETINGS };
