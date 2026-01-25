const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const xss = require('xss-clean');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const authRoutes = require('./routes/auth');
const locationRoutes = require('./routes/location');
const caregiverRoutes = require('./routes/caregiver');

const app = express();

// --- CONFIG ---
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is not set. Define it in your environment or .env file.');
  process.exit(1);
}

// --- SECURITY MIDDLEWARE ---

// Set security HTTP headers
app.use(helmet());

// Limit requests from same API (Prevent DoS / Brute Force)
const limiter = rateLimit({
  max: 500, // limit per 15 minutes per IP
  windowMs: 15 * 60 * 1000, // 15 minutes
  message: 'Too many requests from this IP, please try again in an hour!'
});
app.use('/api', limiter);

// Data sanitization against XSS
app.use(xss());

// CORS Configuration
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true,
}));

// Body parser
app.use(express.json({ limit: '10kb' })); // Limit body size to prevent DoS

// Request Logger (dev only, after body parse)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    if (req.body && Object.keys(req.body).length > 0) {
       console.log('Body:', JSON.stringify(req.body, null, 2));
    }
    next();
  });
}

// --- ROUTES ---
app.use('/api', authRoutes); // Handles /caregivers/login, /seniors/auth
app.use('/api/locations', locationRoutes); // Handles /locations
app.use('/api/caregiver', caregiverRoutes); // Handles /caregiver/seniors

// --- DATABASE & SERVER ---
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 5003;
const DB_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/safewalk';

const startServer = async () => {
  console.log("SERVER STARTING...");
  console.log(`Using PORT: ${PORT} from environment`);
  try {
    // Attempt Mongoose, but don't die if fails
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/safewalk', {
        serverSelectionTimeoutMS: 3000 // Fail fast after 3 seconds
    });
    console.log('DB connection successful');
  } catch (err) {
    console.error('DB Connection Error:', err.message);
    console.log('Running in IN-MEMORY MODE (Mock Data) because MongoDB is not available.');
  }

  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
  
  // Keep alive
  process.on('SIGTERM', () => {
      server.close(() => {
          console.log('Process terminated');
      });
  });
};

startServer();

// Global handler
process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err);
});
