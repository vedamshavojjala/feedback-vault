require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// --------------------
// Serve Frontend
// --------------------
app.use(express.static(path.join(__dirname, 'public')));

// Middleware to parse JSON
app.use(express.json());

// --------------------
// Connect to MongoDB Atlas
// --------------------
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log('✅ Connected to MongoDB Atlas'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// --------------------
// Feedback Schema & Model
// --------------------
const feedbackSchema = new mongoose.Schema({
  name: String,
  email: String,
  feedback: String,
  createdAt: { type: Date, default: Date.now }
});

const Feedback = mongoose.model('Feedback', feedbackSchema);

// --------------------
// Routes
// --------------------

// Test route (optional)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// POST route to save feedback
app.post('/feedback', async (req, res) => {
  try {
    const newFeedback = new Feedback(req.body);
    await newFeedback.save();
    res.status(200).send('Feedback saved');
  } catch (err) {
    console.error(err);
    res.status(500).send('Error saving feedback');
  }
});

// GET route to fetch all feedbacks (for admin page)
app.get('/feedbacks', async (req, res) => {
  try {
    const allFeedbacks = await Feedback.find().sort({ createdAt: -1 });
    res.json(allFeedbacks);
  } catch (err) {
    console.error(err);
    res.status(500).send('Error fetching feedbacks');
  }
});

// --------------------
// Start Server
// --------------------
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
