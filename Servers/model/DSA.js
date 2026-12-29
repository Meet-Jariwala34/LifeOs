const mongoose = require('mongoose');
const reviewSchema = new mongoose.Schema({
  day: String,
  action: { type: String, enum: ['PASSED', 'FAILED'] },
  at: Date
}, { _id: false });
const schema = new mongoose.Schema({
  title: { type: String, required: true, unique: true, trim: true },
  problemNumber: Number,
  topic: { type: String, required: true },
  difficulty: { type: String, required: true, enum: ['Easy', 'Medium', 'Hard'] },
  problemUrl: { type: String, required: true },
  patternType: String,
  revisionStage: { type: Number, default: 0, min: 0, max: 5 },
  nextVisibleRevisionDate: { type: Date, default: Date.now },
  lastSolvedAt: Date,
  lastReviewDay: String,
  lastResult: { type: String, enum: ['PASSED', 'FAILED'] },
  reviews: { type: [reviewSchema], default: [] }
});
schema.index({ revisionStage: 1, nextVisibleRevisionDate: 1, title: 1 });
schema.index({ lastReviewDay: 1 });
schema.index({ 'reviews.day': 1 });
module.exports = mongoose.model('DsaProblem', schema);
