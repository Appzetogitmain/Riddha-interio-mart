const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const ACCESS_SECRET = process.env.ACCESS_TOKEN_SECRET || 'your_fallback_access_token_secret_value_here';
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET || 'your_fallback_refresh_token_secret_value_here';
const ACCESS_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || '90d';
const REFRESH_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY || '365d';

const getCookieRoleKey = (role) => {
  const normalized = String(role || 'user').toLowerCase();
  if (normalized === 'admin' || normalized === 'superadmin') return 'admin';
  if (normalized === 'seller') return 'seller';
  if (normalized === 'delivery') return 'delivery';
  return 'user';
};

/**
 * Generates a SHA-256 hash of a token for secure DB storage.
 */
const hashToken = (token) => {
  if (!token) return '';
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Generates a short-lived access token
 */
const generateAccessToken = (userId, role) => {
  return jwt.sign({ id: userId, role }, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRY });
};

/**
 * Generates a long-lived refresh token
 */
const generateRefreshToken = (userId, role) => {
  return jwt.sign({ id: userId, role }, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRY });
};

/**
 * Verifies an access token
 */
const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, ACCESS_SECRET);
  } catch (err) {
    return null;
  }
};

/**
 * Verifies a refresh token
 */
const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, REFRESH_SECRET);
  } catch (err) {
    return null;
  }
};

/**
 * Configures and sets httpOnly cookies in the response
 */
const setAuthCookies = (res, accessToken, refreshToken, role = 'user') => {
  const roleKey = getCookieRoleKey(role);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    path: '/'
  };

  // Role-isolated Access Token Cookie: 90 days
  res.cookie(`access_token_${roleKey}`, accessToken, {
    ...cookieOptions,
    maxAge: 90 * 24 * 60 * 60 * 1000
  });

  // Role-isolated Refresh Token Cookie: 365 days
  res.cookie(`refresh_token_${roleKey}`, refreshToken, {
    ...cookieOptions,
    maxAge: 365 * 24 * 60 * 60 * 1000
  });
};

/**
 * Clears httpOnly authentication cookies for a specific role (or legacy cookies if no role specified)
 */
const clearAuthCookies = (res, role = null) => {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    path: '/'
  };

  if (role) {
    const roleKey = getCookieRoleKey(role);
    res.clearCookie(`access_token_${roleKey}`, cookieOptions);
    res.clearCookie(`refresh_token_${roleKey}`, cookieOptions);
  } else {
    res.clearCookie('access_token', cookieOptions);
    res.clearCookie('refresh_token', cookieOptions);
    ['user', 'seller', 'delivery', 'admin'].forEach((r) => {
      res.clearCookie(`access_token_${r}`, cookieOptions);
      res.clearCookie(`refresh_token_${r}`, cookieOptions);
    });
  }
};

module.exports = {
  hashToken,
  getCookieRoleKey,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  setAuthCookies,
  clearAuthCookies
};
