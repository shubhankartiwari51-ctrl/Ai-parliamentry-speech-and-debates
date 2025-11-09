// backend/routes/imageRoutes.js
const express = require('express');
const router = express.Router();
const { analyzeImage } = require('../controllers/imageController');
const { upload } = require('../services/uploadService'); // Re-use the same uploader

// @route   POST /api/analyze/image
router.post('/', upload.single('file'), analyzeImage);

module.exports = router;