const { createDailySummaryService } = require('../services/dailySummary');
const service = createDailySummaryService({
  DailySummary: require('../model/DailySummary'),
  Task: require('../model/Task'),
  DSA: require('../model/DSA'),
  Project: require('../model/Project'),
  Content: require('../model/Content'),
  BodyLog: require('../model/BodyLog')
});

exports.generate = async (req, res, next) => {
  try {
    const deliverTelegram = req.body?.deliverTelegram ?? false;
    if (typeof deliverTelegram !== 'boolean') return res.status(400).json({ success: false, message: 'deliverTelegram must be a boolean.' });
    const result = await service.generate({ deliverTelegram });
    res.json({ success: true, ...result });
  } catch (error) { next(error); }
};

exports.confirm = async (req, res, next) => {
  try {
    const { date } = req.params;
    const claimId = req.body?.claimId;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof claimId !== 'string' || !/^[0-9a-f-]{36}$/i.test(claimId)) {
      return res.status(400).json({ success: false, message: 'A valid report date and delivery claim are required.' });
    }
    const report = await service.confirm(date, claimId);
    if (!report) return res.status(409).json({ success: false, message: 'No matching Telegram delivery claim.' });
    res.json({ success: true, report });
  } catch (error) { next(error); }
};

exports.history = async (req, res, next) => {
  try {
    res.json({ success: true, reports: await service.history() });
  } catch (error) { next(error); }
};

// Owner-only escape hatch for a failed/ambiguous delivery, never automatic.
exports.release = async (req, res, next) => {
  try {
    if (req.body?.confirmedNotDelivered !== true) return res.status(400).json({ success: false, message: 'Confirm that the Telegram message was not delivered.' });
    const report = await service.release(req.params.date);
    if (!report) return res.status(409).json({ success: false, message: 'Only today’s unconfirmed delivery can be retried, at least five minutes after its claim.' });
    res.json({ success: true, report });
  } catch (error) { next(error); }
};
