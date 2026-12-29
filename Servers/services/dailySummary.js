const { randomUUID } = require('node:crypto');

const IST_OFFSET = 330 * 60_000;
const DAY_MS = 86_400_000;

function calendarBounds(now = new Date()) {
  const date = new Date(now.getTime() + IST_OFFSET).toISOString().slice(0, 10);
  const start = new Date(Date.parse(date + 'T00:00:00Z') - IST_OFFSET);
  const end = new Date(start.getTime() + DAY_MS);
  return { date, start, end };
}

function formatSummary(date, metrics) {
  const nutrition = metrics.calories === null && metrics.protein === null
    ? 'Not logged'
    : [metrics.calories === null ? null : metrics.calories + ' kcal',
       metrics.protein === null ? null : metrics.protein + ' g protein'].filter(Boolean).join(' | ');
  return [
    'LifeOS • Daily summary | ' + date + ' (IST)',
    'Tasks completed: ' + metrics.tasksCompleted + ' | Open: ' + metrics.tasksOpen,
    'DSA: ' + metrics.dsaPassed + ' passed / ' + metrics.dsaReviewed + ' reviewed',
    'Projects updated: ' + metrics.projectsUpdated,
    'Staged content updated: ' + metrics.contentStaged,
    'Gym: ' + (metrics.gymLogged ? 'Logged' : 'Not logged'),
    'Nutrition: ' + nutrition,
    'Snapshot of activity recorded in LifeOS.'
  ].join('\n');
}

function loggedNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

async function collectMetrics(models, now, bounds = calendarBounds(now)) {
  // Calendar-day reporting is separate from the DSA study-day rollover at 06:00 IST.
  const range = { $gte: bounds.start, $lt: new Date(Math.min(bounds.end.getTime(), now.getTime() + 1)) };
  const { Task, DSA, Project, Content, BodyLog } = models;
  const [tasksCompleted, tasksOpen, dsa, projectsUpdated, contentStaged, body] = await Promise.all([
    Task.countDocuments({ status: 'completed', updatedAt: range }),
    Task.countDocuments({ status: { $ne: 'completed' } }),
    DSA.aggregate([
      { $match: { reviews: { $elemMatch: { at: range, action: { $in: ['PASSED', 'FAILED'] } } } } },
      { $unwind: '$reviews' },
      { $match: { 'reviews.at': range, 'reviews.action': { $in: ['PASSED', 'FAILED'] } } },
      { $group: { _id: '$_id', passed: { $max: { $cond: [{ $eq: ['$reviews.action', 'PASSED'] }, 1, 0] } } } },
      { $group: { _id: null, reviewed: { $sum: 1 }, passed: { $sum: '$passed' } } }
    ]),
    Project.countDocuments({ updatedAt: range }),
    Content.countDocuments({ status: 'Staged', updatedAt: range }),
    BodyLog.findOne({ date: bounds.date }).select('exercises totalCaloriesIntake totalProteinIntake').lean()
  ]);
  return {
    tasksCompleted, tasksOpen, dsaReviewed: dsa[0]?.reviewed || 0, dsaPassed: dsa[0]?.passed || 0,
    projectsUpdated, contentStaged,
    gymLogged: Boolean(body?.exercises?.some(exercise => exercise.sets?.length)),
    calories: loggedNumber(body?.totalCaloriesIntake),
    protein: loggedNumber(body?.totalProteinIntake)
  };
}

function publicReport(report) {
  if (!report) return null;
  const { date, generatedAt, metrics, text, telegramStatus, telegramSentAt, emailStatus, emailSentAt } = report;
  return { date, generatedAt, metrics, text, telegramStatus, telegramSentAt, emailStatus: emailStatus || 'pending', emailSentAt };
}

// Inject model dependencies for deterministic tests; production uses real MongoDB models.
function createDailySummaryService(models) {
  const DailySummary = models.DailySummary;
  return {
    async generate({ deliverTelegram = false, deliverEmail = false, now = new Date() } = {}) {
      if (deliverTelegram && deliverEmail) throw new TypeError('Choose one delivery channel.');
      const channel = deliverEmail ? 'email' : deliverTelegram ? 'telegram' : null;
      const bounds = calendarBounds(now);
      let report = await DailySummary.findById(bounds.date).lean();
      if (!report) {
        const metrics = await collectMetrics(models, now, bounds);
        const snapshot = {
          _id: bounds.date, date: bounds.date, generatedAt: now,
          metrics, text: formatSummary(bounds.date, metrics), telegramStatus: 'pending', emailStatus: 'pending'
        };
        try {
          report = await DailySummary.findOneAndUpdate(
            { _id: bounds.date }, { $setOnInsert: snapshot },
            { upsert: true, new: true, setDefaultsOnInsert: false, runValidators: true }
          ).lean();
        } catch (error) {
          // Concurrent upsert may lose the primary-key race; read the winning snapshot.
          if (error.code !== 11000) throw error;
          report = await DailySummary.findById(bounds.date).lean();
          if (!report) throw error;
        }
      }
      if (!channel) return { report: publicReport(report), shouldSend: false };
      // One atomic claim per channel. Missing status on older reports is eligible.
      // An ambiguous provider send is NOT automatically retried.
      const claimId = randomUUID();
      const claimed = await DailySummary.findOneAndUpdate(
        { _id: bounds.date, [channel + 'Status']: { $in: ['pending', null] } },
        { $set: { [channel + 'Status']: 'claimed', [channel + 'ClaimId']: claimId, [channel + 'ClaimedAt']: now } },
        { new: true }
      ).lean();
      return claimed
        ? { report: publicReport(claimed), shouldSend: true, claimId }
        : { report: publicReport(await DailySummary.findById(bounds.date).lean()), shouldSend: false };
    },
    async confirm(date, claimId, now = new Date(), channel = 'telegram') {
      if (!['telegram', 'email'].includes(channel)) throw new TypeError('Invalid channel.');
      const sent = await DailySummary.findOneAndUpdate(
        { _id: date, [channel + 'ClaimId']: claimId, [channel + 'Status']: 'claimed' },
        { $set: { [channel + 'Status']: 'sent', [channel + 'SentAt']: now } },
        { new: true }
      ).lean();
      if (sent) return publicReport(sent);
      // Idempotent acknowledgement without changing the original sent timestamp.
      const existing = await DailySummary.findById(date).lean();
      if (existing?.[channel + 'Status'] === 'sent' && existing[channel + 'ClaimId'] === claimId) return publicReport(existing);
      return null;
    },
    async release(date, now = new Date(), channel = 'telegram') {
      if (!['telegram', 'email'].includes(channel)) throw new TypeError('Invalid channel.');
      if (date !== calendarBounds(now).date) return null;
      const released = await DailySummary.findOneAndUpdate(
        { _id: date, [channel + 'Status']: 'claimed', [channel + 'ClaimedAt']: { $lte: new Date(now.getTime() - 5 * 60_000) } },
        { $set: { [channel + 'Status']: 'pending' }, $unset: { [channel + 'ClaimId']: 1, [channel + 'ClaimedAt']: 1 } },
        { new: true }
      ).lean();
      return publicReport(released);
    },
    async history() {
      const reports = await DailySummary.find().sort({ _id: -1 }).limit(7).lean();
      return reports.map(publicReport);
    }
  };
}

module.exports = { calendarBounds, collectMetrics, formatSummary, createDailySummaryService };
