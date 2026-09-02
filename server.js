require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');

const authRoutes = require('./routes/auth');
const feedbackRoutes = require('./routes/feedback');
const Feedback = require('./models/Feedback');
const { authenticateToken, requireAdmin } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// --------------------
// Middleware
// --------------------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve Frontend static assets
app.use(express.static(path.join(__dirname, 'public')));

// --------------------
// API Routes
// --------------------
app.use('/api/auth', authRoutes);
app.use('/api/feedback', feedbackRoutes);

// Compatibility alias for POST /feedback
app.post('/feedback', (req, res, next) => {
  req.url = '/';
  feedbackRoutes(req, res, next);
});

// Protected backwards-compatible route for legacy GET /feedbacks (admin only)
app.get('/feedbacks', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const allFeedbacks = await Feedback.find().sort({ createdAt: -1 });
    return res.json(allFeedbacks);
  } catch (err) {
    console.error('Error fetching feedbacks:', err);
    return res.status(500).json({ error: 'Error fetching feedbacks' });
  }
});

// Fallback error handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  if (res.headersSent) return next(err);
  return res.status(500).json({ error: 'Internal server error' });
});

// --------------------
// Database Connection & Server Listen
// --------------------
if (process.env.NODE_ENV !== 'test') {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.warn('⚠️ Warning: MONGO_URI is not set in environment variables. Please check your .env file.');
  } else {
    mongoose.connect(mongoUri, { useNewUrlParser: true, useUnifiedTopology: true })
      .then(() => console.log('✅ Connected to MongoDB'))
      .catch(err => console.error('❌ MongoDB connection error:', err));
  }

  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
