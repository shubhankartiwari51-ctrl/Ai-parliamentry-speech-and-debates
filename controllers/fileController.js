// backend/controllers/fileController.js
const Analysis = require('../models/analysisModel');
const aiService = require('../services/aiService');

const analyzeFile = async (req, res) => {
  // 'req.file' is added by the 'upload' middleware.
  // It contains the Cloudinary URL ('req.file.path').
  if (!req.file) {
    return res.status(400).json({ error: 'File is required' });
  }

  const fileUrl = req.file.path; // The secure URL from Cloudinary

  try {
    // 1. Let the AI Service get the transcript from the URL
    const transcriptText = await aiService.getTranscriptFromFile(fileUrl);

    if (!transcriptText) {
      return res.status(500).json({ error: 'Failed to transcribe file.' });
    }
    
    // 2. Let the AI Service analyze the transcript
    const [summary, sentiment] = await Promise.all([
      aiService.getSummary(transcriptText),
      aiService.getSentiment(transcriptText),
    ]);

    // 3. Save to MongoDB
    const newAnalysis = new Analysis({
      sourceType: 'file',
      sourceUrl: fileUrl,
      summary,
      sentiment,
      topics: ['File Analysis'],
    });
    await newAnalysis.save();

    // 4. Send result
    res.status(201).json(newAnalysis);

  } catch (err) {
    console.error('Error in analyzeFile controller:', err.message);
    res.status(500).json({ error: 'Failed to analyze file' });
  }
};

module.exports = {
  analyzeFile,
};