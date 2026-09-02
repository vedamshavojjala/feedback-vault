const express = require('express');
const mongoose = require('mongoose');
const Feedback = require('../models/Feedback');
const { authenticateToken, requireAdmin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Helper to validate email format
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ----------------------------------------------------
// POST /api/feedback (and /feedback) - Submit feedback
// Supports both authenticated users and guests
// ----------------------------------------------------
router.post('/', optionalAuth, async (req, res) => {
  try {
    let { name, email, feedback } = req.body;

    // If authenticated and name/email not provided or empty, default to user's info
    if (req.user) {
      if (!name || !name.trim()) name = req.user.name;
      if (!email || !email.trim()) email = req.user.email;
    }

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Name is required.' });
    }

    if (!email || typeof email !== 'string' || !isValidEmail(email.trim())) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }

    if (!feedback || typeof feedback !== 'string' || !feedback.trim()) {
      return res.status(400).json({ error: 'Feedback content cannot be empty.' });
    }

    const newFeedback = new Feedback({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      feedback: feedback.trim(),
      userId: req.user ? req.user.id : null
    });

    const saved = await newFeedback.save();

    return res.status(201).json({
      message: 'Feedback submitted successfully!',
      feedback: saved
    });
  } catch (err) {
    console.error('Error saving feedback:', err);
    return res.status(500).json({ error: 'Failed to submit feedback. Please try again.' });
  }
});

// ----------------------------------------------------
// GET /api/user/feedbacks - Authenticated User Dashboard
// Strictly returns ONLY the authenticated user's feedback
// ----------------------------------------------------
router.get('/user', authenticateToken, async (req, res) => {
  try {
    const userFeedbacks = await Feedback.find({ userId: req.user.id })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      feedbacks: userFeedbacks,
      count: userFeedbacks.length
    });
  } catch (err) {
    console.error('Error fetching user feedback:', err);
    return res.status(500).json({ error: 'Error fetching your feedback.' });
  }
});

// ----------------------------------------------------
// GET /api/admin/feedbacks - Admin Dashboard
// Search, Filter, Sort all feedback records
// ----------------------------------------------------
router.get('/admin', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { search, filter, sort } = req.query;

    const query = {};

    // Search by name, email, or feedback text
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { feedback: searchRegex }
      ];
    }

    // Filter by submitter type: 'user' | 'guest' | 'all'
    if (filter === 'user') {
      query.userId = { $ne: null };
    } else if (filter === 'guest') {
      query.userId = null;
    }

    // Sort order: default newest first (-1)
    const sortOrder = sort === 'oldest' ? 1 : -1;

    const [feedbacks, totalCount, userCount, guestCount] = await Promise.all([
      Feedback.find(query).sort({ createdAt: sortOrder }),
      Feedback.countDocuments(),
      Feedback.countDocuments({ userId: { $ne: null } }),
      Feedback.countDocuments({ userId: null })
    ]);

    return res.status(200).json({
      feedbacks,
      totalCount,
      userCount,
      guestCount,
      matchingCount: feedbacks.length
    });
  } catch (err) {
    console.error('Error fetching admin feedbacks:', err);
    return res.status(500).json({ error: 'Error retrieving feedback records.' });
  }
});

// ----------------------------------------------------
// DELETE /api/admin/feedbacks/:id - Admin Delete
// ----------------------------------------------------
router.delete('/admin/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid feedback ID format.' });
    }

    const deleted = await Feedback.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ error: 'Feedback record not found.' });
    }

    return res.status(200).json({
      message: 'Feedback deleted successfully.',
      id
    });
  } catch (err) {
    console.error('Error deleting feedback:', err);
    return res.status(500).json({ error: 'Failed to delete feedback.' });
  }
});

module.exports = router;
