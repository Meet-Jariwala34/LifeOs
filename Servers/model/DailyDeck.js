const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  day: { type: String, required: true, unique: true },
  titles: { type: [String], default: [] },
  seen: { type: [String], default: [] },
  version: { type: Number, default: 1 }
}, { timestamps: true });
module.exports = mongoose.model('DailyDeck', schema);
