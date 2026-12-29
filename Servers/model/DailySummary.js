const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  // One immutable snapshot per IST calendar date; MongoDB's _id is unique.
  _id: { type: String, required: true },
  date: { type: String, required: true },
  generatedAt: { type: Date, required: true },
  metrics: {
    tasksCompleted: Number,
    tasksOpen: Number,
    dsaReviewed: Number,
    dsaPassed: Number,
    projectsUpdated: Number,
    contentStaged: Number,
    gymLogged: Boolean,
    calories: { type: Number, default: null },
    protein: { type: Number, default: null }
  },
  text: { type: String, required: true },
  telegramStatus: { type: String, enum: ['pending', 'claimed', 'sent'], required: true },
  telegramClaimId: String,
  telegramClaimedAt: Date,
  telegramSentAt: Date,
  // Additive: reports created before email support have no email fields.
  emailStatus: { type: String, enum: ['pending', 'claimed', 'sent'], default: 'pending' },
  emailClaimId: String,
  emailClaimedAt: Date,
  emailSentAt: Date
}, { versionKey: false });

module.exports = mongoose.model('DailySummary', schema);
