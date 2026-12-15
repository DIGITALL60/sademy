const assert = require('assert');
const fs = require('fs');
const path = require('path');

const { SADEMY_PLANS, computeSubscriptionPrice, calculateOrderSplit } = require('../lib/plans');
const { hashPassword, verifyPassword, signToken, verifyToken, checkRateLimit, sanitizeUser } = require('../lib/store');
const { maskContactInfoIfUnpaid } = require('../lib/api-handlers');

console.log('Running Sademy Automated Core & Security Tests...');

// 1. Plan & Financial Split Math
assert.strictEqual(SADEMY_PLANS.basic.commissionRate, 0.15);
assert.strictEqual(SADEMY_PLANS.gold.commissionRate, 0.08);
assert.strictEqual(SADEMY_PLANS.platinum.commissionRate, 0.05);
assert.strictEqual(SADEMY_PLANS.basic.maxQuotesPerMonth, 3);
assert.strictEqual(SADEMY_PLANS.gold.maxQuotesPerMonth, null);
assert.strictEqual(SADEMY_PLANS.platinum.teamLimit, 5);
assert.strictEqual(SADEMY_PLANS.platinum.arcaInvoicing, true);

const splitBasic = calculateOrderSplit(100000, 'basic');
assert.strictEqual(splitBasic.platformFee, 15000);
assert.strictEqual(splitBasic.workerNet, 85000);

const splitGold = calculateOrderSplit(100000, 'gold');
assert.strictEqual(splitGold.platformFee, 8000);
assert.strictEqual(splitGold.workerNet, 92000);

const splitPlat = calculateOrderSplit(100000, 'platinum');
assert.strictEqual(splitPlat.platformFee, 5000);
assert.strictEqual(splitPlat.workerNet, 95000);

const annualGold = computeSubscriptionPrice('gold', 'annual');
assert.strictEqual(annualGold.monthlyEquivalent, 11600);
assert.strictEqual(annualGold.chargeAmount, 139200);

// 2. Scrypt Hashing & HMAC Tokens
const hash = hashPassword('ClaveSegura2026!');
assert.ok(hash.startsWith('scrypt$'), 'Password must use scrypt hash');
assert.strictEqual(verifyPassword('ClaveSegura2026!', hash), true);
assert.strictEqual(verifyPassword('WrongPass', hash), false);

const token = signToken({ id: 'usr-1', email: 'test@sademy.com.ar', role: 'pro' });
const decoded = verifyToken(token);
assert.ok(decoded && decoded.sub === 'usr-1' && decoded.role === 'pro');
assert.strictEqual(verifyToken(token + 'tampered'), null);

const sanitized = sanitizeUser({ id: 'u1', email: 'a@b.com', passwordHash: 'secret' });
assert.strictEqual('passwordHash' in sanitized, false);

// 3. Rate Limiter
const rlKey = `test-rl-${Date.now()}`;
assert.strictEqual(checkRateLimit(rlKey, 2, 10000).allowed, true);
assert.strictEqual(checkRateLimit(rlKey, 2, 10000).allowed, true);
assert.strictEqual(checkRateLimit(rlKey, 2, 10000).allowed, false);

// 4. Anti-Disintermediation Chat Masking
const masked = maskContactInfoIfUnpaid('Escribime al 3534198800 o a mi@gmail.com', false);
assert.ok(masked.masked && !masked.text.includes('3534198800') && !masked.text.includes('mi@gmail.com'));
const unmaskedPaid = maskContactInfoIfUnpaid('Te paso mi teléfono 3534198800 porque ya abonaste', true);
assert.ok(!unmaskedPaid.masked && unmaskedPaid.text.includes('3534198800'));

// 5. Security Static Hygiene (no hardcoded admin secrets in client bundle)
const clientApp = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
assert.ok(!clientApp.includes('Sadmy203024..'), 'Client JS must not contain hardcoded HQ password');
assert.ok(!clientApp.includes("password === 'admin123'"), 'Client JS must not contain hardcoded admin bypass');

const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.ok(!indexHtml.includes('Demo: simular trabajo terminado'), 'Tracking CTA must not show Demo label');

console.log('ALL UNIT & SECURITY ASSERTIONS PASSED (100%)!');
