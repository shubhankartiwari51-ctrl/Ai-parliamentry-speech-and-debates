// backend/controllers/youtubeController.js
const Analysis = require('../models/analysisModel');
const aiService = require('../services/aiService');

const analyzeYouTube = async (req, res) => {
  // --- ADDED LOGGING AND VALIDATION ---
  console.log('--- analyzeYouTube Controller ---');
  console.log('Received request body:', JSON.stringify(req.body, null, 2));

  const { youtubeUrl } = req.body;

  console.log(`Extracted youtubeUrl: ${youtubeUrl}`);
  
  // This is a stronger check to block bad data
  if (!youtubeUrl || typeof youtubeUrl !== 'string' || youtubeUrl.trim() === '') {
    console.error('Validation failed: youtubeUrl is missing, empty, or not a string.');
    return res.status(400).json({ 
      error: 'Invalid request: "youtubeUrl" is required and must be a non-empty string.' 
    });
  }
  // --- END ADDED CODE ---

  try {
    // 1. Let the AI Service get the transcript
    const transcriptText = await aiService.getTranscriptFromYouTube(youtubeUrl);

    if (!transcriptText && transcriptText !== "") { // Allow empty transcripts, but not null/undefined
      return res.status(500).json({ error: 'Failed to get any text from video.' });
    }
    
    // 2. Let the AI Service analyze the transcript
    // Handle case where transcript is empty string
    if (transcriptText.trim() === "") {
      console.log("Video transcript was empty. Returning neutral/empty analysis.");
      const emptyAnalysis = new Analysis({
        sourceType: 'youtube',
        sourceUrl: youtubeUrl,
        summary: 'Video contains no spoken words.',
        sentiment: 'NEUTRAL',
        topics: ['YouTube Analysis', 'No Transcript'],
      });
      await emptyAnalysis.save();
      return res.status(201).json(emptyAnalysis);
    }

    // Only run analysis if transcript has content
    const [summary, sentiment] = await Promise.all([
      aiService.getSummary(transcriptText),
      aiService.getSentiment(transcriptText),
    ]);

    // 3. Save to MongoDB
    const newAnalysis = new Analysis({
      sourceType: 'youtube',
      sourceUrl: youtubeUrl,
      summary,
      sentiment,
      topics: ['YouTube Analysis'],
    });
    await newAnalysis.save();

    // 4. Send result
    res.status(201).json(newAnalysis);

  } catch (err) {
    console.error('Error in analyzeYouTube controller:', err.message);
    // Send back the *specific* error message
    res.status(500).json({ error: err.message || 'Failed to analyze YouTube video' });
  }
};

module.exports = {
  analyzeYouTube,
};