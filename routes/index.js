// backend/routes/index.js
const express = require('express');
const router = express.Router();

// It maps '/api/analyze/text' to the textRoutes.js file
router.use('/text', require('./textRoutes'));
// It maps '/api/analyze/youtube' to the youtubeRoutes.js file
router.use('/youtube', require('./youtubeRoutes'));
// It maps '/api/analyze/file' to the fileRoutes.js file
router.use('/file', require('./fileRoutes'));
// It maps '/api/analyze/image' to the imageRoutes.js file
router.use('/image', require('./imageRoutes'));

module.exports = router;