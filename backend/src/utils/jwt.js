const crypto = require('crypto');
const jwt = require('jsonwebtoken');

function signAccessToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
}

// Every refresh issues a new token, so people stay signed in unless they are away this long.
// Not an env variable: the JWT and the stored row (routes/auth.js) must expire together.
const REFRESH_TOKEN_DAYS = 90;

function signRefreshToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, {
    jwtid: crypto.randomUUID(), // two sign-ins in the same second must not share a token
    expiresIn: `${REFRESH_TOKEN_DAYS}d`,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

module.exports = { REFRESH_TOKEN_DAYS, signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken };
