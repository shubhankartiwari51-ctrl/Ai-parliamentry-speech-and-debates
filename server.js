// backend/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

// Connect to Database
connectDB();
console.log(
  'AAI key loaded?',
  process.env.ASSEMBLYAI_API_KEY ? process.env.ASSEMBLYAI_API_KEY.slice(0,6) + '…' : 'NO'
);

const app = express();
app.use(cors());
// Increase the limit to 50mb to allow for file uploads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// --- ROUTES ---
// This is our main "traffic cop" router.
// All requests to /api/analyze/... will go to this file.
app.use('/api/analyze', require('./routes/index'));

// Health check route
app.get('/', (req, res) => {
  res.send('AI Analysis Server is running!');
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});