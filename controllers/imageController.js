// backend/controllers/imageController.js
const Analysis = require('../models/analysisModel');
const aiService = require('../services/aiService');

const analyzeImage = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Image file is required' });
  }

  const imageUrl = req.file.path; // The secure URL from Cloudinary

  try {
    // 1. Let the AI Service scan the image for text
    const ocrText = await aiService.getTextFromImage(imageUrl);

    if (!ocrText) {
      return res.status(500).json({ error: 'Failed to read text from image.' });
    }
    
    // 2. Let the AI Service analyze the extracted text
    const [summary, sentiment] = await Promise.all([
      aiService.getSummary(ocrText),
      aiService.getSentiment(ocrText),
    ]);

    // 3. Save to MongoDB
    const newAnalysis = new Analysis({
      sourceType: 'image',
      sourceUrl: imageUrl,
      summary,
      sentiment,
      topics: ['Image Analysis', 'OCR'],
    });
    await newAnalysis.save();

    // 4. Send result
    res.status(201).json(newAnalysis);

  } catch (err) {
    console.error('Error in analyzeImage controller:', err.message);
    res.status(500).json({ error: 'Failed to analyze image' });
  }
};

module.exports = {
  analyzeImage,
};