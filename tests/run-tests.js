process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-feedback-vault-12345';

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../server');
const User = require('../models/User');
const Feedback = require('../models/Feedback');

let mongoServer;

async function runAllTests() {
  console.log('====================================================');
  console.log('🚀 Starting Feedback Vault Complete Test Suite');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // 1. Setup in-memory MongoDB
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log('Connected to In-Memory MongoDB instance.\n');

    let aliceToken = null;
    let aliceId = null;
    let bobToken = null;
    let bobId = null;
    let adminToken = null;
    let adminId = null;
    let aliceFeedbackId = null;
    let bobFeedbackId = null;
    let guestFeedbackId = null;

    // -----------------------------------------------------------------
    // TEST 1: User can register
    // -----------------------------------------------------------------
    console.log('TEST 1: User Registration');
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Cooper',
        email: 'alice@example.com',
        password: 'Password123'
      });

    assert(regRes.status === 201, 'Registration returns 201 status');
    assert(!!regRes.body.token, 'Registration returns JWT token');
    assert(regRes.body.user && regRes.body.user.role === 'user', 'New registered user defaults to role "user"');
    assert(!regRes.body.user.password, 'Password is not exposed in registration response');
    aliceToken = regRes.body.token;
    aliceId = regRes.body.user.id;

    // -----------------------------------------------------------------
    // TEST 2: User can log in
    // -----------------------------------------------------------------
    console.log('\nTEST 2: User Login');
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'alice@example.com',
        password: 'Password123'
      });

    assert(loginRes.status === 200, 'Login returns 200 status with valid credentials');
    assert(!!loginRes.body.token, 'Login response includes JWT token');
    assert(loginRes.body.user.email === 'alice@example.com', 'User object matches logged-in user');

    const invalidLoginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'alice@example.com',
        password: 'WrongPassword'
      });
    assert(invalidLoginRes.status === 401, 'Login rejects incorrect password with 401');

    // -----------------------------------------------------------------
    // TEST 3: User can log out
    // -----------------------------------------------------------------
    console.log('\nTEST 3: User Logout');
    const logoutRes = await request(app).post('/api/auth/logout');
    assert(logoutRes.status === 200, 'Logout endpoint returns 200 status');

    // -----------------------------------------------------------------
    // TEST 4: Duplicate registration is rejected
    // -----------------------------------------------------------------
    console.log('\nTEST 4: Duplicate Registration Prevention');
    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Imposter',
        email: 'ALICE@example.com', // Case-insensitive duplicate
        password: 'Password123'
      });
    assert(dupRes.status === 400, 'Duplicate email registration returns 400 Bad Request');
    assert(dupRes.body.error && dupRes.body.error.includes('already exists'), 'Duplicate error message is clear');

    // -----------------------------------------------------------------
    // TEST 5: User can submit feedback
    // -----------------------------------------------------------------
    console.log('\nTEST 5: Authenticated Feedback Submission');
    const fbRes = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'Alice Cooper',
        email: 'alice@example.com',
        feedback: 'Loving the clean interface of Feedback Vault!'
      });

    assert(fbRes.status === 201, 'Feedback submission returns 201 status');
    assert(fbRes.body.feedback && fbRes.body.feedback.userId === aliceId, 'Feedback is linked to authenticated user ID');
    aliceFeedbackId = fbRes.body.feedback._id;

    // -----------------------------------------------------------------
    // TEST 6: User can see their own feedback
    // -----------------------------------------------------------------
    console.log('\nTEST 6: User Dashboard (Retrieve Own Feedback)');
    const myFbRes = await request(app)
      .get('/api/feedback/user')
      .set('Authorization', `Bearer ${aliceToken}`);

    assert(myFbRes.status === 200, 'User feedback endpoint returns 200 status');
    assert(Array.isArray(myFbRes.body.feedbacks), 'Feedbacks returned as array');
    assert(myFbRes.body.feedbacks.length === 1, 'Contains Alice\'s 1 submitted feedback');
    assert(myFbRes.body.feedbacks[0]._id === aliceFeedbackId, 'Feedback ID matches Alice\'s submission');

    // -----------------------------------------------------------------
    // TEST 7: User cannot access another user's feedback
    // -----------------------------------------------------------------
    console.log('\nTEST 7: Ownership Enforcement (Cannot access another user\'s feedback)');
    // Register Bob
    const bobReg = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Bob Builder',
        email: 'bob@example.com',
        password: 'PasswordBob123'
      });
    bobToken = bobReg.body.token;
    bobId = bobReg.body.user.id;

    // Bob submits feedback
    const bobFb = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        name: 'Bob Builder',
        email: 'bob@example.com',
        feedback: 'Can we add export to CSV in the future?'
      });
    bobFeedbackId = bobFb.body.feedback._id;

    // Bob views his feedbacks
    const bobView = await request(app)
      .get('/api/feedback/user')
      .set('Authorization', `Bearer ${bobToken}`);

    assert(bobView.body.feedbacks.length === 1, 'Bob only sees his 1 feedback');
    assert(bobView.body.feedbacks[0]._id === bobFeedbackId, 'Bob sees his own feedback ID');
    assert(!bobView.body.feedbacks.some(f => f._id === aliceFeedbackId), 'Alice\'s feedback is NOT accessible to Bob');

    // Alice views her feedbacks
    const aliceRecheck = await request(app)
      .get('/api/feedback/user')
      .set('Authorization', `Bearer ${aliceToken}`);

    assert(!aliceRecheck.body.feedbacks.some(f => f._id === bobFeedbackId), 'Bob\'s feedback is NOT accessible to Alice');

    // -----------------------------------------------------------------
    // TEST 8 & 9: Normal user cannot access admin dashboard / admin APIs
    // -----------------------------------------------------------------
    console.log('\nTEST 8 & 9: Authorization Enforcement (User cannot access Admin APIs)');
    const adminGetAsUser = await request(app)
      .get('/api/feedback/admin')
      .set('Authorization', `Bearer ${aliceToken}`);
    assert(adminGetAsUser.status === 403, 'Normal user calling /api/feedback/admin returns 403 Forbidden');

    const adminDeleteAsUser = await request(app)
      .delete(`/api/feedback/admin/${bobFeedbackId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    assert(adminDeleteAsUser.status === 403, 'Normal user calling DELETE /api/feedback/admin returns 403 Forbidden');

    const legacyFeedbacksAsUser = await request(app)
      .get('/feedbacks')
      .set('Authorization', `Bearer ${aliceToken}`);
    assert(legacyFeedbacksAsUser.status === 403, 'Normal user calling legacy /feedbacks returns 403 Forbidden');

    // -----------------------------------------------------------------
    // TEST 10: Admin can log in
    // -----------------------------------------------------------------
    console.log('\nTEST 10: Admin User Creation & Login');
    // Create admin user directly in database
    const adminUser = new User({
      name: 'Administrator Charlie',
      email: 'admin@example.com',
      password: 'AdminPassword123',
      role: 'admin'
    });
    await adminUser.save();

    const adminLoginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@example.com',
        password: 'AdminPassword123'
      });

    assert(adminLoginRes.status === 200, 'Admin login returns 200 status');
    assert(adminLoginRes.body.user.role === 'admin', 'Admin user role is verified as "admin"');
    adminToken = adminLoginRes.body.token;
    adminId = adminLoginRes.body.user.id;

    // -----------------------------------------------------------------
    // TEST 11: Admin can view all feedback
    // -----------------------------------------------------------------
    console.log('\nTEST 11: Admin View All Feedback');
    const adminAllRes = await request(app)
      .get('/api/feedback/admin')
      .set('Authorization', `Bearer ${adminToken}`);

    assert(adminAllRes.status === 200, 'Admin can fetch all feedback records');
    assert(adminAllRes.body.totalCount >= 2, 'Admin view returns total count including all users');
    assert(adminAllRes.body.feedbacks.some(f => f._id === aliceFeedbackId), 'Alice\'s feedback is visible to Admin');
    assert(adminAllRes.body.feedbacks.some(f => f._id === bobFeedbackId), 'Bob\'s feedback is visible to Admin');

    // Also check legacy /feedbacks route with admin token
    const legacyAdminRes = await request(app)
      .get('/feedbacks')
      .set('Authorization', `Bearer ${adminToken}`);
    assert(legacyAdminRes.status === 200, 'Admin can fetch legacy /feedbacks endpoint');

    // -----------------------------------------------------------------
    // TEST 12: Admin can search, filter, and sort feedback
    // -----------------------------------------------------------------
    console.log('\nTEST 12: Admin Search, Filter, and Sort');
    // Search test: search for 'export' (in Bob's feedback)
    const searchRes = await request(app)
      .get('/api/feedback/admin?search=export')
      .set('Authorization', `Bearer ${adminToken}`);
    assert(searchRes.body.feedbacks.length === 1, 'Search query matches only 1 feedback containing "export"');
    assert(searchRes.body.feedbacks[0]._id === bobFeedbackId, 'Search returned Bob\'s feedback correctly');

    // Filter test: user vs guest
    const filterUserRes = await request(app)
      .get('/api/feedback/admin?filter=user')
      .set('Authorization', `Bearer ${adminToken}`);
    assert(filterUserRes.body.feedbacks.every(f => f.userId !== null), 'Filter=user returns only user-linked feedbacks');

    // Sort test: oldest first
    const sortOldestRes = await request(app)
      .get('/api/feedback/admin?sort=oldest')
      .set('Authorization', `Bearer ${adminToken}`);
    assert(sortOldestRes.body.feedbacks[0]._id === aliceFeedbackId, 'Sort=oldest puts Alice\'s earlier feedback first');

    // -----------------------------------------------------------------
    // TEST 13: Admin can delete feedback
    // -----------------------------------------------------------------
    console.log('\nTEST 13: Admin Delete Feedback');
    const deleteRes = await request(app)
      .delete(`/api/feedback/admin/${bobFeedbackId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert(deleteRes.status === 200, 'Admin successfully deletes feedback');

    // Verify Bob's feedback is now deleted
    const recheckAll = await request(app)
      .get('/api/feedback/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    assert(!recheckAll.body.feedbacks.some(f => f._id === bobFeedbackId), 'Deleted feedback no longer exists in database');

    // Deleting non-existent ID returns 404
    const deleteNotFound = await request(app)
      .delete(`/api/feedback/admin/${bobFeedbackId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert(deleteNotFound.status === 404, 'Deleting non-existent feedback returns 404');

    // -----------------------------------------------------------------
    // TEST 14: Unauthorized requests are rejected (401)
    // -----------------------------------------------------------------
    console.log('\nTEST 14: Unauthorized Requests Rejection (401)');
    const unauthNoToken = await request(app).get('/api/feedback/user');
    assert(unauthNoToken.status === 401, 'Request without token returns 401 Unauthorized');

    const unauthBadToken = await request(app)
      .get('/api/feedback/user')
      .set('Authorization', 'Bearer invalid-token-string');
    assert(unauthBadToken.status === 401, 'Request with forged/invalid token returns 401 Unauthorized');

    const unauthAdmin = await request(app).get('/api/feedback/admin');
    assert(unauthAdmin.status === 401, 'Admin request without token returns 401 Unauthorized');

    // -----------------------------------------------------------------
    // TEST 15: Invalid form/API input is handled correctly
    // -----------------------------------------------------------------
    console.log('\nTEST 15: Input Validation and Error Handling');
    const shortPassRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Short', email: 'short@example.com', password: '123' });
    assert(shortPassRes.status === 400, 'Registration with password < 6 chars returns 400');

    const invalidEmailRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Valid Name', email: 'not-an-email', password: 'Password123' });
    assert(invalidEmailRes.status === 400, 'Registration with invalid email format returns 400');

    const emptyFbRes = await request(app)
      .post('/api/feedback')
      .send({ name: 'Guest', email: 'guest@example.com', feedback: '' });
    assert(emptyFbRes.status === 400, 'Feedback submission with empty text returns 400');

    const invalidIdDelete = await request(app)
      .delete('/api/feedback/admin/not-a-valid-id')
      .set('Authorization', `Bearer ${adminToken}`);
    assert(invalidIdDelete.status === 400, 'Invalid MongoDB ObjectId returns 400 Bad Request');

    // -----------------------------------------------------------------
    // TEST 16: Existing feedback submission functionality still works (guest)
    // -----------------------------------------------------------------
    console.log('\nTEST 16: Existing Feedback Submission (Guest / Backward Compatibility)');
    const guestRes = await request(app)
      .post('/feedback') // legacy path
      .send({
        name: 'Anonymous Guest',
        email: 'guest@visitor.org',
        feedback: 'Found this via search engine, great tool!'
      });

    assert(guestRes.status === 201, 'Guest feedback submission to legacy /feedback returns 201');
    assert(guestRes.body.feedback.userId === null, 'Guest submission has null userId');
    guestFeedbackId = guestRes.body.feedback._id;

    // Verify guest submission appears in admin view as guest
    const guestCheckAdmin = await request(app)
      .get('/api/feedback/admin?filter=guest')
      .set('Authorization', `Bearer ${adminToken}`);
    assert(guestCheckAdmin.body.feedbacks.some(f => f._id === guestFeedbackId), 'Guest submission visible in Admin filter=guest');
    assert(guestCheckAdmin.body.guestCount >= 1, 'Guest counter includes new guest submission');

    console.log('\n====================================================');
    console.log(`Test Suite Finished: ${passed} PASSED, ${failed} FAILED`);
    console.log('====================================================\n');

    await mongoose.disconnect();
    await mongoServer.stop();

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Fatal error during test run:', err);
    if (mongoServer) await mongoServer.stop();
    process.exit(1);
  }
}

runAllTests();
