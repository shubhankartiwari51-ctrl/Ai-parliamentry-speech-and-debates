// backend/routes/youtubeRoutes.js
const express = require('express');
const router = express.Router();
const { analyzeYouTube } = require('../controllers/youtubeController');

// @route   POST /api/analyze/youtube
router.post('/', analyzeYouTube);

module.exports = router;