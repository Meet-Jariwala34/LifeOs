const DsaProblem = require('../model/DSA');
const { ensureDeck, deckView, nextDeck, byTitle } = require('../services/deck');
const { studyDay, schedule } = require('../services/revision');
const { autoTriggerContentTask } = require('../utils/contentTrigger');

exports.getDailyDeck = async (req, res, next) => {
  try {
    res.json({ success: true, ...await deckView(await ensureDeck()) });
  } catch (error) { next(error); }
};

exports.requestNextDeck = async (req, res, next) => {
  try {
    if (!Number.isInteger(req.body?.version)) return res.status(400).json({ success: false, message: 'Deck version is required.' });
    const view = await nextDeck(req.body.version);
    res.status(view.conflict ? 409 : 200).json({
      success: !view.conflict, ...view,
      ...(view.conflict ? { message: 'Complete the current set or refresh before requesting another.' } : {})
    });
  } catch (error) { next(error); }
};

exports.updateProblemStatus = async (req, res, next) => {
  try {
    const { title, action } = req.body || {};
    const problem = byTitle.get(title);
    if (!problem || !['PASSED', 'FAILED'].includes(action)) {
      return res.status(400).json({ success: false, message: 'A valid Blind 75 problem and review action are required.' });
    }
    const now = new Date();
    const day = studyDay(now);
    const deck = await ensureDeck(now);
    if (!deck.titles.includes(title)) {
      return res.status(409).json({ success: false, message: 'This problem is not in the active set. Refresh the deck.' });
    }
    const existing = await DsaProblem.findOne({ title }).lean();
    if (existing?.lastReviewDay === day) {
      return res.status(409).json({ success: false, message: 'This problem was already reviewed today.' });
    }
    const planned = schedule(existing?.revisionStage || 0, action, now);
    const fields = {
      ...planned, lastReviewDay: day, lastResult: action, lastSolvedAt: action === 'PASSED' ? now : existing?.lastSolvedAt,
      problemNumber: problem.problemNumber, topic: problem.topicTag, difficulty: problem.difficulty,
      problemUrl: problem.problemUrl, patternType: problem.patternType
    };
    const review = { day, action, at: now };
    let updated;
    if (existing) {
      updated = await DsaProblem.findOneAndUpdate(
        { title, revisionStage: existing.revisionStage, lastReviewDay: { $ne: day } },
        { $set: fields, $push: { reviews: { $each: [review], $slice: -100 } } },
        { returnDocument: 'after', runValidators: true }
      );
    } else {
      try { updated = await DsaProblem.create({ title, ...fields, reviews: [review] }); }
      catch (error) { if (error.code !== 11000) throw error; }
    }
    if (!updated) return res.status(409).json({ success: false, message: 'Review already recorded. Refresh the deck.' });
    if (action === 'PASSED') void autoTriggerContentTask(title, 'DSA');
    return res.json({ success: true, data: updated });
  } catch (error) { next(error); }
};

exports.getProblemHistory = async (req, res, next) => {
  try {
    const history = await DsaProblem.find({ revisionStage: { $gt: 0 } }).sort({ lastReviewDay: -1, lastSolvedAt: -1 }).select('-reviews').lean();
    res.json({ success: true, count: history.length, data: history });
  } catch (error) { next(error); }
};
