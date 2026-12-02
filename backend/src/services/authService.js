'use strict';

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const config = require('../config');
const { Users } = require('../models');
const { AppError } = require('../middleware/error');

const BCRYPT_ROUNDS = 12;

async function login(email, password) {
  const user = await Users.findByEmail(email);
  if (!user) throw new AppError('Invalid email or password', 401);

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) throw new AppError('Invalid email or password', 401);

  await Users.updateLastLogin(user.id);

  const payload = {
    userId: user.id,
    orgId:  user.org_id,
    email:  user.email,
    role:   user.role,
    authAt: Math.floor(Date.now() / 1000), // original login time, kept across refreshes
  };

  const token = jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiry });

  return {
    token,
    user: {
      id:    user.id,
      email: user.email,
      name:  user.name,
      role:  user.role,
    },
  };
}

async function hashPassword(plaintext) {
  return bcrypt.hash(plaintext, BCRYPT_ROUNDS);
}

async function createUser({ orgId, email, password, name, role }) {
  const passwordHash = await hashPassword(password);
  return Users.create({ orgId, email, passwordHash, name, role });
}

module.exports = { login, hashPassword, createUser };
