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
    const deliverEmail = req.body?.deliverEmail ?? false;
    if (typeof deliverTelegram !== 'boolean' || typeof deliverEmail !== 'boolean' || (deliverTelegram && deliverEmail)) {
      return res.status(400).json({ success: false, message: 'Choose at most one delivery channel using boolean flags.' });
    }
    const result = await service.generate({ deliverTelegram, deliverEmail });
    res.json({ success: true, ...result });
  } catch (error) { next(error); }
};

const confirm = channel => async (req, res, next) => {
  try {
    const { date } = req.params;
    const claimId = req.body?.claimId;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof claimId !== 'string' || !/^[0-9a-f-]{36}$/i.test(claimId)) {
      return res.status(400).json({ success: false, message: 'A valid report date and delivery claim are required.' });
    }
    const report = await service.confirm(date, claimId, new Date(), channel);
    if (!report) return res.status(409).json({ success: false, message: 'No matching delivery claim.' });
    res.json({ success: true, report });
  } catch (error) { next(error); }
};

exports.confirm = confirm('telegram');
exports.confirmEmail = confirm('email');

exports.history = async (req, res, next) => {
  try {
    res.json({ success: true, reports: await service.history() });
  } catch (error) { next(error); }
};

// Owner-only escape hatch for a failed/ambiguous delivery, never automatic.
const release = channel => async (req, res, next) => {
  try {
    if (req.body?.confirmedNotDelivered !== true) return res.status(400).json({ success: false, message: 'Confirm that the message was not delivered.' });
    const report = await service.release(req.params.date, new Date(), channel);
    if (!report) return res.status(409).json({ success: false, message: 'Only today’s unconfirmed delivery can be retried, at least five minutes after its claim.' });
    res.json({ success: true, report });
  } catch (error) { next(error); }
};

exports.release = release('telegram');
exports.releaseEmail = release('email');
