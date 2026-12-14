const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { loadLocalEnv } = require('./whatsapp');

loadLocalEnv();

const REPO_DB_PATH = path.join(__dirname, '..', 'data', 'database.json');
const TMP_DB_PATH = path.join(os.tmpdir(), 'sademy-database.json');

let memoryDbCache = null;

function getSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  return crypto.createHash('sha256').update(`sademy-hmac-${process.cwd()}-v1`).digest('hex');
}

function cloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function hashPassword(password) {
  const raw = String(password || '');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function safeEqualStrings(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPassword(password, storedHash) {
  if (!password || !storedHash) return false;
  const rawPass = String(password);
  const rawStored = String(storedHash);

  if (rawStored.startsWith('scrypt$')) {
    const parts = rawStored.split('$');
    if (parts.length !== 3) return false;
    const salt = parts[1];
    const hexHash = parts[2];
    const expected = Buffer.from(hexHash, 'hex');
    const actual = crypto.scryptSync(rawPass, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  }

  // Soporte de transicion para hashes heredados en seed antiguo
  return safeEqualStrings(rawPass, rawStored);
}

function isLegacyPlaintextHash(storedHash) {
  return Boolean(storedHash && !String(storedHash).startsWith('scrypt$'));
}

function signToken(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `sdm.${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const clean = token.replace(/^Bearer\s+/i, '').trim();
  const parts = clean.split('.');
  if (parts.length !== 3 || parts[0] !== 'sdm') return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.sub || (payload.exp && Date.now() > payload.exp)) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

function defaultSeedDb() {
  return {
    users: [],
    professionals: [],
    orders: [],
    adminMetrics: { gmv: 1842500, feesCollected: 248900, escrowActive: 115000, proSubsCount: 18 },
    adminTransactions: [],
    pendingMatriculas: [],
    corporateInquiries: [],
    b2bBids: [],
    whatsappLogs: []
  };
}

function normalizeDbStructure(db) {
  const base = db && typeof db === 'object' ? db : defaultSeedDb();
  if (!Array.isArray(base.users)) base.users = [];
  if (!Array.isArray(base.professionals)) base.professionals = [];
  if (!Array.isArray(base.orders)) base.orders = [];
  if (!Array.isArray(base.corporateInquiries)) base.corporateInquiries = [];
  if (!Array.isArray(base.b2bBids)) base.b2bBids = [];
  if (!Array.isArray(base.whatsappLogs)) base.whatsappLogs = [];
  if (!base.adminMetrics) base.adminMetrics = { gmv: 1842500, feesCollected: 248900, escrowActive: 115000, proSubsCount: 18 };
  return base;
}

function readDb() {
  try {
    if (fs.existsSync(TMP_DB_PATH) && fs.statSync(TMP_DB_PATH).mtimeMs > (fs.existsSync(REPO_DB_PATH) ? fs.statSync(REPO_DB_PATH).mtimeMs : 0)) {
      const parsedTmp = JSON.parse(fs.readFileSync(TMP_DB_PATH, 'utf8'));
      memoryDbCache = normalizeDbStructure(parsedTmp);
      return cloneJson(memoryDbCache);
    }
    if (fs.existsSync(REPO_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(REPO_DB_PATH, 'utf8'));
      memoryDbCache = normalizeDbStructure(parsed);
      return cloneJson(memoryDbCache);
    }
  } catch (err) {
    if (memoryDbCache) return cloneJson(memoryDbCache);
  }
  return defaultSeedDb();
}

function writeDb(data) {
  const normalized = normalizeDbStructure(data);
  memoryDbCache = cloneJson(normalized);
  const serialized = JSON.stringify(normalized, null, 2);

  try {
    fs.writeFileSync(REPO_DB_PATH, serialized, 'utf8');
    // Mantener /tmp sincronizado si existia previamente
    if (fs.existsSync(TMP_DB_PATH)) {
      try { fs.writeFileSync(TMP_DB_PATH, serialized, 'utf8'); } catch (_) {}
    }
    return true;
  } catch (err) {
    // Fallback automatico en entornos serverless read-only (ej. Vercel)
    try {
      fs.writeFileSync(TMP_DB_PATH, serialized, 'utf8');
      return true;
    } catch (_) {
      return false;
    }
  }
}

function sanitizeUser(user) {
  if (!user || typeof user !== 'object') return null;
  const copy = { ...user };
  delete copy.passwordHash;
  if (!copy.proPlan) copy.proPlan = 'basic';
  if (!copy.billingCycle) copy.billingCycle = 'monthly';
  if (!Array.isArray(copy.proTeamMembers)) copy.proTeamMembers = [];
  if (typeof copy.proQuotesUsedThisMonth !== 'number') copy.proQuotesUsedThisMonth = 0;
  return copy;
}

module.exports = {
  readDb,
  writeDb,
  hashPassword,
  verifyPassword,
  isLegacyPlaintextHash,
  signToken,
  verifyToken,
  sanitizeUser
};
