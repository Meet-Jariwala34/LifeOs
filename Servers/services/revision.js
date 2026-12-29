// The workspace rolls over at 06:00 Asia/Kolkata, independent of the server's
// local timezone. IST is a fixed +05:30 offset and has no daylight-saving shift.
const DAY_MS = 86_400_000;
const IST_MS = 330 * 60_000;
const RESET_MS = 6 * 60 * 60_000;
const INTERVALS = [0, 2, 7, 15, 45];

function studyDay(now = new Date()) {
  return new Date(now.getTime() + IST_MS - RESET_MS).toISOString().slice(0, 10);
}

function dayStart(day) {
  return new Date(Date.parse(day + 'T00:00:00.000Z') - IST_MS + RESET_MS);
}

function schedule(stage, action, now = new Date()) {
  if (!Number.isInteger(stage) || stage < 0 || stage > 5) throw new RangeError('Invalid revision stage');
  if (!['PASSED', 'FAILED'].includes(action)) throw new RangeError('Invalid review action');
  const nextStage = action === 'FAILED' ? 1 : Math.min(5, stage + 1);
  return {
    revisionStage: nextStage,
    nextVisibleRevisionDate: nextStage === 5 ? null
      : new Date(dayStart(studyDay(now)).getTime() + INTERVALS[nextStage] * DAY_MS)
  };
}

function selectBatch(curriculum, due, tracked, seen, limit = 5) {
  const excluded = new Set(seen);
  const known = new Set(tracked);
  const output = [];
  for (const title of [...due, ...curriculum.filter(title => !known.has(title))]) {
    if (excluded.has(title)) continue;
    output.push(title);
    excluded.add(title);
    if (output.length === limit) break;
  }
  return output;
}

function weeklyActivity(reviews, now = new Date()) {
  const end = dayStart(studyDay(now)).getTime();
  const days = Array.from({ length: 7 }, (_, i) => ({
    day: studyDay(new Date(end - (6 - i) * DAY_MS)),
    passed: 0, failed: 0
  }));
  const byDay = new Map(days.map(day => [day.day, day]));
  for (const review of reviews) {
    const item = byDay.get(review.day);
    if (item && review.action === 'PASSED') item.passed++;
    if (item && review.action === 'FAILED') item.failed++;
  }
  return days;
}
module.exports = { studyDay, dayStart, schedule, selectBatch, weeklyActivity };
