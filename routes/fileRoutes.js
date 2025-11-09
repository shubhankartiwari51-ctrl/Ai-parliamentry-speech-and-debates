// backend/routes/fileRoutes.js
const express = require('express');
const router = express.Router();
const { analyzeFile } = require('../controllers/fileController');
const { upload } = require('../services/uploadService'); // Import our uploader

// @route   POST /api/analyze/file
// 'upload.single('file')' is middleware. It runs *before* analyzeFile.
router.post('/', upload.single('file'), analyzeFile);

module.exports = router;