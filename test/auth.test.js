import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { auth } from '../middleware/index.js';

process.env.JWT_SECRET = 'test-secret';
const run = (authorization) => {
  const req = { headers: { authorization } };
  const out = { status: 200, passed: false };
  const res = { status(code) { out.status = code; return this; }, json() {} };
  auth(req, res, () => { out.passed = true; });
  return { ...out, userId: req.userId };
};

test('rejects a request without a token', () => assert.equal(run().status, 401));
test('rejects a token signed with another secret', () => assert.equal(run(`Bearer ${jwt.sign({ id: 'a' }, 'wrong')}`).status, 401));
test('accepts a valid token', () => assert.equal(run(`Bearer ${jwt.sign({ id: 'a' }, 'test-secret')}`).userId, 'a'));
