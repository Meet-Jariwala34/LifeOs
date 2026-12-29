const { test } = require('node:test');
const assert = require('node:assert/strict');
const { studyDay, dayStart, schedule, selectBatch, weeklyActivity } = require('../services/revision');
const date = s => new Date(s);
const now = date('2026-12-29T01:00:00Z');

test('study day changes at 06:00 IST independently of server timezone', () => {
  assert.equal(studyDay(date('2026-12-29T00:29:59Z')), '2026-12-28');
  assert.equal(studyDay(date('2026-12-29T00:30:00Z')), '2026-12-29');
  assert.equal(dayStart('2026-12-29').toISOString(), '2026-12-29T00:30:00.000Z');
});
test('passing advances by the correct interval; failure resets and mastery stops scheduling', () => {
  for (const [stage, interval] of [[0,2],[1,7],[2,15],[3,45]]) {
    const plan = schedule(stage, 'PASSED', now);
    assert.equal(plan.revisionStage, stage + 1);
    assert.equal(plan.nextVisibleRevisionDate.getTime(), dayStart('2026-12-29').getTime() + interval * 86400000);
  }
  assert.deepEqual(schedule(4,'PASSED',now), { revisionStage:5,nextVisibleRevisionDate:null });
  assert.equal(schedule(4,'FAILED',now).revisionStage,1);
  assert.throws(() => schedule(0,'UNKNOWN',now));
});
test('due problems come first; no tracked, duplicate or already seen problem is reassigned', () => {
  assert.deepEqual(selectBatch(['A','B','C','D','E','F'],['A','A','C'],['A','B','C'],['C'],3), ['A','D','E']);
  assert.deepEqual(selectBatch(['A'],[],['A'],[]), []);
});
test('weekly activity counts actual passes and failed reviews, including empty days', () => {
  const week = weeklyActivity([{day:'2026-12-29',action:'PASSED'},{day:'2026-12-29',action:'FAILED'},{day:'2026-12-22',action:'PASSED'}], now);
  assert.equal(week.length,7);
  assert.deepEqual(week[6], {day:'2026-12-29',passed:1,failed:1});
  assert.equal(week.reduce((n,d)=>n+d.passed,0),1);
});
