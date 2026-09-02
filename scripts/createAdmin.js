require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function createOrPromoteAdmin() {
  const email = process.argv[2] || process.env.ADMIN_EMAIL;
  const name = process.argv[3] || process.env.ADMIN_NAME || 'System Admin';
  const password = process.argv[4] || process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.log('Usage: node scripts/createAdmin.js <email> <name> <password>');
    console.log('Or set ADMIN_EMAIL, ADMIN_NAME, and ADMIN_PASSWORD in your .env file.');
    process.exit(1);
  }

  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/feedback-vault';

  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(mongoUri, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log('✅ Connected to MongoDB');

    const cleanEmail = email.toLowerCase().trim();
    let user = await User.findOne({ email: cleanEmail });

    if (user) {
      console.log(`User ${cleanEmail} already exists. Updating role to 'admin'...`);
      user.role = 'admin';
      if (name) user.name = name;
      if (password) user.password = password; // Pre-save hook will hash it
      await user.save();
      console.log(`✅ User ${cleanEmail} promoted to administrator successfully!`);
    } else {
      console.log(`Creating new admin account for ${cleanEmail}...`);
      user = new User({
        name,
        email: cleanEmail,
        password,
        role: 'admin'
      });
      await user.save();
      console.log(`✅ Admin account created successfully for ${cleanEmail}!`);
    }

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('❌ Error creating admin user:', err.message);
    process.exit(1);
  }
}

createOrPromoteAdmin();
