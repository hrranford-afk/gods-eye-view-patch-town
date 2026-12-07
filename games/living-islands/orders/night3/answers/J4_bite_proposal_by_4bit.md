# J4: why the check does not bite, and a proposed repair (4-bit Qwen 4 on the Dell, one answer). NOT APPLIED, NOT TESTED.

1) The team is stopped by the `(T.refRun || 0) >= C.TEAM_REFUSE_MAX` check at the top of `updateTeam`, because the ledger keeps refusing the carry `step` while the way is blocked.
2) The original line only waits on `routeClear` (which checks robots, not terrain), so the team is stopped by the ledger-refusal limit instead; asserting `T0.stopWhy` names the way and `T0.waitedRoute` reached the limit forces the fixed line to be the cause.

EDIT: crew/tests/test_crew.js
<<<<
  check(T0.done && T0.aborted, 'NIGHT3-J4: a team whose way stays blocked is stopped, not left waiting for ever (phase ' + T0.phase + ', waited ' + (T0.waitedRoute || 0).toFixed(0) + ' s of ' + M.C.TEAM_WALK_MAX + ')');
  check(p.place === 'shore' && p.site && /^ground_/.test(p.site) && p.lift === 0, 'NIGHT3-J4: its piece is on the ground where the team stood: ' + p.place + ' ' + p.site);
  check(j.log.some(e => e.type === 'team_stop'), 'NIGHT3-J4: the log says the team stopped and why');
====
  check(T0.done && T0.aborted && /way is not clear/.test(T0.stopWhy || ''), 'NIGHT3-J4: a team whose way stays blocked is stopped by the blocked way, not left waiting for ever (phase ' + T0.phase + ', stopWhy ' + T0.stopWhy + ', waited ' + (T0.waitedRoute || 0).toFixed(0) + ' s of ' + M.C.TEAM_WALK_MAX + ')');
  check(T0.waitedRoute >= M.C.TEAM_WALK_MAX - 1e-9 && (T0.refRun || 0) < M.C.TEAM_REFUSE_MAX, 'NIGHT3-J4: the stop came from the carry-phase way check (waitedRoute ' + (T0.waitedRoute || 0).toFixed(0) + ' s, refRun ' + (T0.refRun || 0) + ' of ' + M.C.TEAM_REFUSE_MAX + '), not from the ledger-refusal limit');
  check(p.place === 'shore' && p.site && /^ground_/.test(p.site) && p.lift === 0, 'NIGHT3-J4: its piece is on the ground where the team stood: ' + p.place + ' ' + p.site);
  check(j.log.some(e => e.type === 'team_stop'), 'NIGHT3-J4: the log says the team stopped and why');
>>>>

3) With the original line, `routeClear` stays true (it only checks robots, not the blocked terrain), so the team is stopped by the `T.refRun >= C.TEAM_REFUSE_MAX` limit with a different `stopWhy` and `waitedRoute` below the limit, failing both new checks. I am unsure whether `T0.stopWhy` is the exact field name set by `teamStop` and whether `T0.refRun` is reset before the stop, but the visible code shows `teamStop(J, T, 'the way is not clear')` and `T.refRun` only grows in `ledgerDo`.
