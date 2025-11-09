// backend/services/uploadService.js
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

// Configure Cloudinary (gets keys from .env)
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Configure Multer to use Cloudinary storage
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'parliament-lens-uploads', // A folder name in your Cloudinary account
    resource_type: 'auto', // Automatically detect if it's an image, video, or audio
    allowed_formats: ['mp3', 'mp4', 'm4a', 'wav', 'png', 'jpg', 'jpeg'],
  },
});

// Create the upload middleware
const upload = multer({ storage: storage });

module.exports = { upload };