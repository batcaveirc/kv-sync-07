'use strict';
// Does a room's ban list mean US? (2026-12-22)
//
// With the vhost off and nicks random, a ban a room set on our old vhost
// (*!*@Just.Here.For.Fun in #pakindiachat.com and #friendschatroom.net) no
// longer stops the server letting us in. Walking back into a room whose ops
// banned us is ban evasion — the fastest way to a network ban — so after
// joining a room that is not ours, we read its bans and leave if one is ours.
// Mirrored in Andromeda's utils/banwatch.py.

function globRe(glob) {
    const esc = String(glob).toLowerCase().replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp(`^${esc}$`);
}

/**
 * @param {string} mask  one ban mask as the server lists it
 * @param {object} me    { nick, ident, host, oldHosts: [], accounts: [], realname, channels: [] }
 * @returns {string} why it means us, or '' if it does not
 */
function banHits(mask, me) {
    let m = String(mask || '').trim();
    if (!m) return '';
    // Mutes, geo and other "not a join ban" extbans: not our business.
    if (/^~?(m|mute|q|quiet|g|country|t|time|f|forward|n|nickchange):/i.test(m)) return '';
    const ext = m.match(/^~?([a-z]+):(.*)$/i);
    if (ext) {
        const [, kind, rest] = ext;
        const k = kind.toLowerCase();
        if (k === 'a' || k === 'account') {
            return (me.accounts || []).some((a) => globRe(rest).test(String(a).toLowerCase())) ? `account ${rest}` : '';
        }
        if (k === 'j' || k === 'c' || k === 'channel') {
            const c = rest.replace(/^[~&@%+]/, '').toLowerCase();
            return (me.channels || []).some((x) => String(x).toLowerCase() === c) ? `anyone in ${c}` : '';
        }
        if (k === 'r' || k === 'realname') {
            return me.realname && globRe(rest).test(String(me.realname).toLowerCase()) ? `realname ${rest}` : '';
        }
        if (k === 'u' || k === 'unregistered' || k === 's' || k === 'securitygroup') return '';
        return '';
    }
    if (!/[!@]/.test(m)) m = `${m}!*@*`;
    const re = globRe(m);
    const nick = String(me.nick || '').toLowerCase();
    const ident = String(me.ident || '*').toLowerCase();
    const hosts = [me.host, ...(me.oldHosts || [])].filter(Boolean).map((h) => String(h).toLowerCase());
    for (const h of hosts) {
        // An old vhost counts whatever nick and ident it was set against.
        const isOld = h !== String(me.host || '').toLowerCase();
        if (re.test(`${nick}!${ident}@${h}`)) return isOld ? `our old host ${h}` : 'our current address';
        const hp = m.split('@').pop();
        if (isOld && /[^*?.]/.test(hp) && globRe(hp).test(h)) return `our old host ${h}`;
    }
    return '';
}

/** First ban in the list that means us, as { mask, why }, or null. */
function bannedUs(masks, me) {
    for (const mask of masks || []) {
        const why = banHits(mask, me);
        if (why) return { mask, why };
    }
    return null;
}

module.exports = { banHits, bannedUs, globRe };
