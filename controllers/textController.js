// backend/controllers/textController.js
const Analysis = require('../models/analysisModel');
const aiService = require('../services/aiService');

const analyzeText = async (req, res) => {
  const { text } = req.body;

  if (!text) {
    return res.status(400).json({ error: 'Text is required' });
  }

  try {
    // 1. Let the AI Service do the work
    const [summary, sentiment] = await Promise.all([
      aiService.getSummary(text),
      aiService.getSentiment(text),
    ]);

    // 2. Save to MongoDB
    const newAnalysis = new Analysis({
      sourceType: 'text',
      summary,
      sentiment,
      topics: ['Text Analysis'],
    });
    await newAnalysis.save();

    // 3. Send result
    res.status(201).json(newAnalysis);

  } catch (err) {
    console.error('Error in analyzeText controller:', err.message);
    res.status(500).json({ error: 'Failed to analyze text' });
  }
};

module.exports = {
  analyzeText,
};