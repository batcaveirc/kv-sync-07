// The stay-out list rides with the saved switches, so a room that kicked or
// banned her is still off-limits after a restart (owner, 2026-12-22).
const { Switches } = require('../switches');
let f = 0; const c = (n, ok, d = '') => { if (!ok) f++; console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${n}${!ok && d ? ' — ' + d : ''}`); };
let saved = '';
const a = new Switches({ save: (j) => { saved = j; } });
a.stayOut['#kiss'] = { until: 0, why: 'kicked by op' };
a.stayOut['#full'] = { until: Date.now() + 3600000, why: 'room full' };
a.stayOut['#stale'] = { until: Date.now() - 1000, why: 'old' };
a.persist();
const b = new Switches({ raw: saved });
c('a for-good stay-out survives a restart', b.stayOut['#kiss'] && b.stayOut['#kiss'].until === 0, saved);
c('a one-day stay-out survives too', !!b.stayOut['#full'], saved);
c('an expired one is not carried over', !b.stayOut['#stale'], saved);
c('old saved switches without the list still load', (() => { const x = new Switches({ raw: '{"off":true}' }); return x.off && Object.keys(x.stayOut).length === 0; })());
console.log(f ? `\n${f} FAILED` : '\nALL PASS'); process.exit(f ? 1 : 0);
