// backend/routes/textRoutes.js
const express = require('express');
const router = express.Router();
const { analyzeText } = require('../controllers/textController');

// @route   POST /api/analyze/text
router.post('/', analyzeText);

module.exports = router;