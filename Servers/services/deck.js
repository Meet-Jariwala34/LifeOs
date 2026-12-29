const curriculum = require('../constants/blind75.json');
const DsaProblem = require('../model/DSA');
const DailyDeck = require('../model/DailyDeck');
const { studyDay, selectBatch, weeklyActivity, dayStart } = require('./revision');

const byTitle = new Map(curriculum.map(problem => [problem.title, problem]));
const titles = [...byTitle.keys()];
const TARGET = 5;

async function candidates(seen, now) {
  const [due, tracked] = await Promise.all([
    DsaProblem.find({
      title: { $in: titles.filter(title => !seen.includes(title)) },
      revisionStage: { $in: [1, 2, 3, 4] },
      lastReviewDay: { $ne: studyDay(now) },
      $or: [{ nextVisibleRevisionDate: { $lte: now } }, { nextVisibleRevisionDate: null }]
    }).sort({ nextVisibleRevisionDate: 1, title: 1 }).limit(TARGET).select('title').lean(),
    DsaProblem.find({ title: { $in: titles }, revisionStage: { $gt: 0 } }).select('title').lean()
  ]);
  return selectBatch(titles, due.map(p => p.title), tracked.map(p => p.title), seen, TARGET);
}

async function ensureDeck(now = new Date()) {
  const day = studyDay(now);
  const existing = await DailyDeck.findOne({ day }).lean();
  if (existing) return existing;
  const selection = await candidates([], now);
  try {
    return (await DailyDeck.create({ day, titles: selection, seen: selection })).toObject();
  } catch (error) {
    if (error.code !== 11000) throw error;
    return DailyDeck.findOne({ day }).lean();
  }
}

async function deckView(deck, now = new Date()) {
  const [records, reviewed] = await Promise.all([
    DsaProblem.find({ title: { $in: deck.titles } }).lean(),
    DsaProblem.find({ lastReviewDay: deck.day }).select('lastResult').lean()
  ]);
  const recordMap = new Map(records.map(p => [p.title, p]));
  const data = deck.titles.map(title => {
    const problem = byTitle.get(title);
    const record = recordMap.get(title);
    const result = record?.lastReviewDay === deck.day ? record.lastResult : null;
    return {
      ...problem, _id: record?._id || title, revisionStage: record?.revisionStage || 0,
      status: result === 'PASSED' ? 'Passed' : result === 'FAILED' ? 'Needs review' : 'Untouched',
      reviewed: Boolean(result), result, nextVisibleRevisionDate: record?.nextVisibleRevisionDate || null
    };
  });
  return {
    data, day: deck.day, version: deck.version, target: TARGET,
    solvedTodayCount: reviewed.filter(p => p.lastResult === 'PASSED').length,
    reviewedTodayCount: reviewed.length,
    canAdvance: data.length > 0 && data.every(problem => problem.reviewed),
    resetsAt: new Date(dayStart(studyDay(now)).getTime() + 86_400_000)
  };
}

async function nextDeck(expectedVersion, now = new Date()) {
  const deck = await ensureDeck(now);
  const view = await deckView(deck, now);
  if (deck.version !== expectedVersion || !view.canAdvance) {
    return { conflict: true, ...view };
  }
  const selection = await candidates(deck.seen, now);
  if (!selection.length) return { ...view, exhausted: true };
  const updated = await DailyDeck.findOneAndUpdate(
    { day: deck.day, version: expectedVersion },
    { $set: { titles: selection }, $addToSet: { seen: { $each: selection } }, $inc: { version: 1 } },
    { returnDocument: 'after' }
  ).lean();
  return updated ? deckView(updated, now) : { conflict: true, ...await deckView(await ensureDeck(now), now) };
}

async function activity(now = new Date()) {
  const week = weeklyActivity([], now);
  const entries = await DsaProblem.find({ 'reviews.day': { $gte: week[0].day, $lte: week[6].day } })
    .select('reviews').lean();
  return weeklyActivity(entries.flatMap(entry => entry.reviews), now);
}

module.exports = { ensureDeck, deckView, nextDeck, activity, byTitle };
