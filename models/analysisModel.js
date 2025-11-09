// backend/models/analysisModel.js
const mongoose = require('mongoose');

const analysisSchema = new mongoose.Schema({
  sourceType: {
    type: String,
    required: true,
    enum: ['text', 'youtube', 'file', 'image'],
  },
  sourceUrl: {
    type: String, // For YouTube or cloud file URL
  },
  summary: {
    type: String,
    required: true,
  },
  sentiment: {
    type: String,
    required: true,
  },
  topics: {
    type: [String], // An array of strings
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Analysis', analysisSchema);