const jwt = require('jsonwebtoken');

/**
 * Middleware to authenticate requests via JWT Bearer token
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const secret = process.env.JWT_SECRET || 'feedback-vault-fallback-secret-for-dev';

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

/**
 * Middleware to restrict route access strictly to admin role
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access forbidden. Administrator privileges required.' });
  }
  next();
}

/**
 * Middleware that extracts user if token exists, but doesn't block unauthenticated requests
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return next();
  }

  const secret = process.env.JWT_SECRET || 'feedback-vault-fallback-secret-for-dev';

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
  } catch (err) {
    // Ignore invalid token for optional auth
  }
  next();
}

module.exports = {
  authenticateToken,
  requireAdmin,
  optionalAuth
};
