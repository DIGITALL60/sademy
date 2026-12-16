const crypto = require('crypto');
const { SADEMY_PLANS, getPlanById, computeSubscriptionPrice, calculateOrderSplit } = require('./plans');
const {
  readDb,
  writeDb,
  hashPassword,
  verifyPassword,
  isLegacyPlaintextHash,
  signToken,
  verifyToken,
  sanitizeUser,
  checkRateLimit,
  getPersistenceDriver,
  hydrateDbFromCloudIfConfigured
} = require('./store');
const { getWhatsAppStatus, getWhatsAppConfig, sendWhatsAppMessage } = require('./whatsapp');

function sendJson(res, statusCode, payload) {
  if (typeof res.status === 'function' && typeof res.json === 'function' && !res.writeHead) {
    return res.status(statusCode).json(payload);
  }
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, must-revalidate'
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return Promise.resolve(JSON.parse(req.body));
    } catch (_) {
      return Promise.resolve({});
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk.toString();
      if (raw.length > 2 * 1024 * 1024) raw = raw.slice(0, 2 * 1024 * 1024);
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_) {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function getRequestUrl(req) {
  return new URL(req.url || '/', 'http://localhost');
}

function resolveUserFromRequest(req, db, body = {}) {
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  const tokenPayload = verifyToken(authHeader);
  if (tokenPayload) {
    const foundBySub = db.users.find(u => u.id === tokenPayload.sub || u.email.toLowerCase() === String(tokenPayload.email || '').toLowerCase());
    if (foundBySub) return { user: foundBySub, tokenVerified: true };
  }
  if (body.userId) {
    const foundById = db.users.find(u => u.id === body.userId);
    if (foundById) return { user: foundById, tokenVerified: false };
  }
  if (body.email) {
    const cleanEmail = String(body.email).trim().toLowerCase();
    const foundByEmail = db.users.find(u => u.email.toLowerCase() === cleanEmail);
    if (foundByEmail) return { user: foundByEmail, tokenVerified: false };
  }
  return { user: null, tokenVerified: false };
}

function syncProRecordInDb(db, user) {
  if (!user || !Array.isArray(db.professionals)) return;
  const plan = getPlanById(user.proPlan);
  const match = db.professionals.find(p =>
    p.userId === user.id ||
    (p.email && user.email && p.email.toLowerCase() === user.email.toLowerCase()) ||
    (user.name && p.name && p.name.toLowerCase() === user.name.toLowerCase())
  );
  if (match) {
    match.proPlan = plan.id;
    match.badge = plan.badgeLabel;
    if (user.name) match.name = user.name;
    if (user.trade) match.trade = user.trade;
    if (user.zone) match.zone = user.zone;
    if (user.bio !== undefined) match.bio = user.bio;
    if (user.hours) match.hours = user.hours;
    if (user.warrantyMonths !== undefined) match.warrantyMonths = Number(user.warrantyMonths);
    if (user.warrantyTerms !== undefined) match.warrantyTerms = user.warrantyTerms;
    if (Array.isArray(user.skills)) match.skills = user.skills;
    if (typeof user.guardiaAvailable === 'boolean') match.guardiaAvailable = user.guardiaAvailable;
    if (typeof user.insuranceVerified === 'boolean') match.insuranceVerified = user.insuranceVerified;
    if (Array.isArray(user.proTeamMembers)) match.teamMembersCount = user.proTeamMembers.length;
  }
}

async function handleConfig(req, res) {
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Método no permitido' });
  let waStatus = { connected: false, configured: false };
  try {
    waStatus = await getWhatsAppStatus();
  } catch (_) {}

  return sendJson(res, 200, {
    status: 'production_ready',
    platformName: 'Sademy Oficial',
    currency: 'ARS',
    legalVersion: '2026.10.01',
    baseCommissionPercent: SADEMY_PLANS.basic.commissionPercent,
    proGoldCommissionPercent: SADEMY_PLANS.gold.commissionPercent,
    platinumCommissionPercent: SADEMY_PLANS.platinum.commissionPercent,
    insuranceCoverageMax: SADEMY_PLANS.platinum.toolInsuranceArs,
    plans: SADEMY_PLANS,
    mercadopagoConfig: {
      configured: Boolean(process.env.MP_ACCESS_TOKEN),
      mode: process.env.MP_ACCESS_TOKEN ? 'live' : 'sandbox_demo',
      publicKey: process.env.MP_PUBLIC_KEY || 'APP_USR-7892014-PROD-ARGENTINA',
      splitEnabled: true,
      escrowHoldHours: 48
    },
    whatsappConfig: {
      configured: Boolean(waStatus.configured),
      connected: Boolean(waStatus.connected),
      displayPhone: waStatus.displayPhoneNumber || ''
    }
  });
}

async function handleAuthLogin(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });
  await hydrateDbFromCloudIfConfigured();
  const body = await parseBody(req);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!email || !password) {
    return sendJson(res, 400, { error: 'Ingresá tu correo electrónico y contraseña.' });
  }

  const rl = checkRateLimit(`login:${email}`, 25, 60000);
  if (!rl.allowed) {
    return sendJson(res, 429, { error: `Demasiados intentos. Reintentá en ${rl.retryAfterSec} segundos.` });
  }

  const db = readDb();
  const userIndex = db.users.findIndex(u => String(u.email || '').toLowerCase() === email);
  if (userIndex === -1) {
    return sendJson(res, 401, { error: 'No existe una cuenta registrada con este correo.' });
  }

  const user = db.users[userIndex];
  const valid = verifyPassword(password, user.passwordHash);
  if (!valid) {
    return sendJson(res, 401, { error: 'Contraseña incorrecta. Verificá tus credenciales.' });
  }

  if (body.requireAdmin && user.role !== 'admin') {
    return sendJson(res, 403, { error: 'Esta cuenta no posee privilegios administrativos HQ.' });
  }

  if (isLegacyPlaintextHash(user.passwordHash)) {
    db.users[userIndex].passwordHash = hashPassword(password);
    writeDb(db);
  }

  const token = signToken(user);
  return sendJson(res, 200, {
    success: true,
    token,
    user: sanitizeUser(user)
  });
}

function buildProDirectoryEntry(user) {
  const lowerTrade = String(user.trade || '').toLowerCase();
  const inferredCat = lowerTrade.includes('plom') ? 'plomeria'
    : lowerTrade.includes('gas') ? 'gas'
    : lowerTrade.includes('pint') ? 'pintura'
    : lowerTrade.includes('cerraj') ? 'cerrajeria'
    : lowerTrade.includes('clima') || lowerTrade.includes('aire') ? 'aire'
    : lowerTrade.includes('alba') ? 'albanileria'
    : 'electricidad';

  return {
    id: `pro-${Date.now().toString(36)}`,
    userId: user.id,
    email: user.email,
    name: user.name,
    trade: user.trade || 'Electricista Matriculado',
    category: inferredCat,
    avatar: user.avatar || 'assets/marcos.jpg',
    badge: 'Verificado',
    verified: true,
    certified: Boolean(user.matricula),
    matricula: user.matricula || 'MAT-VERIFICADA',
    rating: 5.0,
    reviewsCount: 0,
    zone: user.zone || 'Villa María y alrededores',
    city: user.zone || 'Villa María y alrededores',
    lat: -32.4115 + (Math.random() - 0.5) * 0.01,
    lng: -63.2415 + (Math.random() - 0.5) * 0.01,
    priceHint: '$18.000',
    proPlan: user.proPlan || 'basic',
    guardiaAvailable: true,
    completedJobs: 0,
    responseTime: '< 20 min'
  };
}

async function handleAuthRegister(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });
  const body = await parseBody(req);
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const phone = String(body.phone || '').trim();

  if (!name || !email) {
    return sendJson(res, 400, { error: 'Nombre y correo electrónico son requeridos.' });
  }
  if (password.length < 6) {
    return sendJson(res, 400, { error: 'La contraseña debe tener al menos 6 caracteres.' });
  }
  if (body.termsAccepted === false) {
    return sendJson(res, 400, { error: 'Debés aceptar los Términos y la Política de Privacidad para registrarte.' });
  }

  const db = readDb();
  const existing = db.users.find(u => String(u.email || '').toLowerCase() === email);
  if (existing) {
    return sendJson(res, 409, { error: 'Ya existe una cuenta registrada con este correo electrónico.' });
  }

  const isPro = body.role === 'pro';
  const nowIso = new Date().toISOString();
  const newUser = {
    id: `usr-${isPro ? 'pro' : 'client'}-${Date.now().toString(36)}`,
    name,
    email,
    passwordHash: hashPassword(password),
    phone,
    role: isPro ? 'pro' : 'client',
    roleLabel: isPro ? 'Profesional Verificado Pro' : 'Cliente Verificado',
    roleTag: isPro ? 'Pro Verificado' : 'Cliente',
    avatar: isPro ? 'assets/marcos.jpg' : 'assets/mascot.jpg',
    verified: true,
    proPlan: 'basic',
    billingCycle: 'monthly',
    proQuotesUsedThisMonth: 0,
    proTeamMembers: [],
    priorityWhatsAppAlerts: false,
    privacyConsent: {
      termsAccepted: true,
      privacyAccepted: true,
      termsVersion: '2026.10.01',
      acceptedAt: nowIso,
      marketingOptIn: Boolean(body.marketingOptIn),
      whatsappAlertsOptIn: true,
      cookiePreference: body.cookiePreference || 'essential'
    },
    createdAt: nowIso
  };

  if (isPro) {
    newUser.trade = String(body.trade || 'Electricista Matriculado').trim();
    newUser.dni = String(body.dni || '').trim();
    newUser.matricula = String(body.matricula || '').trim();
    newUser.zone = String(body.zone || 'Villa María y alrededores').trim();
    newUser.guardiaAvailable = true;
    newUser.insuranceVerified = false;
    db.professionals.unshift(buildProDirectoryEntry(newUser));
  }

  db.users.push(newUser);
  writeDb(db);

  const token = signToken(newUser);
  return sendJson(res, 201, {
    success: true,
    token,
    user: sanitizeUser(newUser)
  });
}

async function handleAuthGoogle(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });
  await hydrateDbFromCloudIfConfigured();
  const body = await parseBody(req);
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.name || '').trim() || email.split('@')[0];

  if (!email || !email.includes('@')) {
    return sendJson(res, 400, { error: 'Correo de Google inválido.' });
  }

  const db = readDb();
  const nowIso = new Date().toISOString();
  const requestedRole = body.role === 'pro' ? 'pro' : (body.role === 'client' ? 'client' : null);
  let userIndex = db.users.findIndex(u => String(u.email || '').toLowerCase() === email);
  let isNewUser = false;
  let user;

  if (userIndex >= 0) {
    user = db.users[userIndex];
    user.googleAuth = true;
    user.authMethod = 'Google OAuth';
    if (body.avatar && !user.faceIdVerified) user.avatar = body.avatar;
    if (requestedRole && user.role !== 'admin') {
      user.role = requestedRole;
      user.roleLabel = requestedRole === 'pro' ? 'Profesional Verificado Pro' : 'Cliente Verificado';
      user.roleTag = requestedRole === 'pro' ? 'Pro Verificado' : 'Cliente Verificado';
    }
    if (user.role === 'pro') {
      if (body.trade) user.trade = String(body.trade).trim();
      if (body.dni) user.dni = String(body.dni).trim();
      if (body.phone) user.phone = String(body.phone).trim();
      if (body.matricula) user.matricula = String(body.matricula).trim();
      if (body.zone) user.zone = String(body.zone).trim();
      const hasProRow = db.professionals.some(p => p.userId === user.id || String(p.email || '').toLowerCase() === email);
      if (!hasProRow) {
        db.professionals.unshift(buildProDirectoryEntry(user));
      }
    }
    user.lastLoginAt = nowIso;
    db.users[userIndex] = user;
  } else {
    isNewUser = true;
    const finalRole = requestedRole || 'client';
    const isPro = finalRole === 'pro';
    user = {
      id: body.googleId ? `usr-g-${String(body.googleId).slice(-10)}` : `usr-google-${Date.now().toString(36)}`,
      name,
      email,
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
      phone: String(body.phone || '').trim(),
      role: finalRole,
      roleLabel: isPro ? 'Profesional Verificado Pro' : 'Cliente Verificado',
      roleTag: isPro ? 'Pro Verificado' : 'Cliente Verificado',
      avatar: body.avatar || (isPro ? 'assets/marcos.jpg' : 'assets/mascot.jpg'),
      verified: true,
      googleAuth: true,
      authMethod: body.verifiedBy || 'Google OAuth',
      proPlan: 'basic',
      billingCycle: 'monthly',
      proQuotesUsedThisMonth: 0,
      proTeamMembers: [],
      priorityWhatsAppAlerts: false,
      privacyConsent: {
        termsAccepted: true,
        privacyAccepted: true,
        termsVersion: '2026.10.01',
        acceptedAt: nowIso,
        marketingOptIn: false,
        whatsappAlertsOptIn: true,
        cookiePreference: 'essential'
      },
      createdAt: nowIso
    };
    if (isPro) {
      user.trade = String(body.trade || 'Electricista Matriculado').trim();
      user.dni = String(body.dni || '').trim();
      user.matricula = String(body.matricula || '').trim();
      user.zone = String(body.zone || 'Villa María y alrededores').trim();
      user.guardiaAvailable = true;
      user.insuranceVerified = false;
      db.professionals.unshift(buildProDirectoryEntry(user));
    }
    db.users.push(user);
  }

  writeDb(db);
  const token = signToken(user);
  return sendJson(res, isNewUser ? 201 : 200, {
    success: true,
    isNewUser,
    token,
    user: sanitizeUser(user)
  });
}

async function handleAuthPrivacy(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });
  const body = await parseBody(req);
  const db = readDb();
  const { user, tokenVerified } = resolveUserFromRequest(req, db, body);

  if (!user && body.action !== 'save-guest-consent') {
    return sendJson(res, 401, { error: 'Iniciá sesión para gestionar tus derechos de privacidad (Ley 25.326).' });
  }

  const action = body.action || 'export';
  const nowIso = new Date().toISOString();

  if (action === 'save-guest-consent') {
    return sendJson(res, 200, {
      success: true,
      consent: {
        cookiePreference: body.cookiePreference || 'essential',
        savedAt: nowIso
      }
    });
  }

  if (!tokenVerified && body.confirmEmail && user.email.toLowerCase() !== String(body.confirmEmail).toLowerCase()) {
    return sendJson(res, 403, { error: 'Autenticación inválida para esta operación ARCO.' });
  }

  if (action === 'export') {
    const userOrders = db.orders.filter(o => o.clientId === user.id || o.clientName === user.name);
    return sendJson(res, 200, {
      success: true,
      exportedAt: nowIso,
      lawReference: 'Ley N° 25.326 de Protección de los Datos Personales (Argentina)',
      personalData: sanitizeUser(user),
      relatedOrdersCount: userOrders.length,
      relatedOrders: userOrders
    });
  }

  if (action === 'update-consent') {
    user.privacyConsent = {
      ...(user.privacyConsent || {}),
      termsAccepted: true,
      privacyAccepted: true,
      termsVersion: '2026.10.01',
      updatedAt: nowIso,
      marketingOptIn: Boolean(body.marketingOptIn),
      whatsappAlertsOptIn: body.whatsappAlertsOptIn !== false,
      cookiePreference: body.cookiePreference || 'essential'
    };
    writeDb(db);
    return sendJson(res, 200, { success: true, user: sanitizeUser(user) });
  }

  if (action === 'update-account-data') {
    if (Array.isArray(body.addresses)) {
      user.addresses = body.addresses.slice(0, 12);
    }
    if (Array.isArray(body.paymentMethods)) {
      user.paymentMethods = body.paymentMethods.slice(0, 10);
    }
    if (body.phone !== undefined) {
      user.phone = String(body.phone || '').trim().slice(0, 32);
    }
    if (Array.isArray(body.notifications)) {
      user.notifications = body.notifications.slice(0, 30);
    }
    writeDb(db);
    return sendJson(res, 200, { success: true, user: sanitizeUser(user) });
  }

  if (action === 'delete') {
    if (user.role === 'admin') {
      return sendJson(res, 400, { error: 'Las cuentas directivas HQ no pueden eliminarse desde el portal público.' });
    }
    const idx = db.users.findIndex(u => u.id === user.id);
    if (idx !== -1) {
      db.users[idx] = {
        ...db.users[idx],
        name: 'Usuario Eliminado (ARCO)',
        email: `deleted_${Date.now()}@anonymized.sademy.local`,
        phone: '',
        dni: '',
        matricula: '',
        passwordHash: hashPassword(String(Date.now()) + Math.random()),
        anonymizedAt: nowIso,
        verified: false
      };
      writeDb(db);
    }
    return sendJson(res, 200, {
      success: true,
      message: 'Tus datos personales identificables fueron anonimizados y eliminados según Ley 25.326.'
    });
  }

  return sendJson(res, 400, { error: 'Acción ARCO no reconocida.' });
}

async function handleOrders(req, res) {
  await hydrateDbFromCloudIfConfigured();
  const db = readDb();
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  const caller = verifyToken(authHeader);

  if (req.method === 'GET') {
    const url = getRequestUrl(req);
    const reqClientId = url.searchParams.get('clientId');
    const safeOrders = (db.orders || []).map(o => {
      const copy = { ...o };
      const isOwner = Boolean(
        (caller && caller.role === 'admin') ||
        (caller && caller.sub === o.clientId) ||
        (reqClientId && reqClientId === o.clientId)
      );
      if (!isOwner) {
        delete copy.conformityPin;
        delete copy.pin;
      }
      return copy;
    });
    return sendJson(res, 200, { success: true, orders: safeOrders });
  }

  if (req.method === 'POST') {
    const body = await parseBody(req);
    const orderId = body.id || `ORD-2026-${String(Math.floor(Math.random() * 900) + 100)}`;
    const conformityPin = String(body.pin || body.conformityPin || Math.floor(1000 + Math.random() * 9000));
    const totalEscrow = Number(body.amount || body.totalEscrow || body.hiredPro?.price || 0);
    const isPaid = Boolean(body.paid);
    const newOrder = {
      id: orderId,
      clientId: body.clientId || (caller && caller.sub) || 'usr-client-001',
      clientName: body.clientName || 'Cliente Sademy',
      proId: body.proId || null,
      title: body.title || 'Solicitud de servicio',
      category: body.category || 'general',
      categoryName: body.categoryName || 'Servicio Técnico',
      description: body.description || '',
      address: body.address || 'Villa María, Córdoba',
      mode: body.mode || 'programado',
      scheduledDay: body.scheduledDay || '',
      scheduledSlot: body.scheduledSlot || '',
      photos: Array.isArray(body.photos) ? body.photos.slice(0, 6) : [],
      warrantyMonths: Number(body.warrantyMonths || 6),
      warrantyTerms: body.warrantyTerms || 'Garantía escrita del profesional sobre mano de obra.',
      status: body.status || 'Presupuestos recibidos',
      statusBadgeClass: body.statusBadgeClass || 'badge-new',
      date: body.date || ('Hoy, ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) + ' hs'),
      paid: isPaid,
      completed: false,
      escrowCode: isPaid ? (body.escrowCode && String(body.escrowCode).startsWith('ESCROW') ? body.escrowCode : `ESCROW-2026-${Math.floor(1000 + Math.random() * 9000)}`) : null,
      conformityPin,
      totalEscrow,
      hiredPro: body.hiredPro || null,
      quotes: Array.isArray(body.quotes) ? body.quotes : []
    };
    db.orders.unshift(newOrder);
    if (isPaid && totalEscrow > 0 && db.adminMetrics) {
      db.adminMetrics.gmv = (db.adminMetrics.gmv || 0) + totalEscrow;
      db.adminMetrics.escrowActive = (db.adminMetrics.escrowActive || 0) + totalEscrow;
    }
    writeDb(db);
    return sendJson(res, 201, { success: true, order: newOrder });
  }

  if (req.method === 'PATCH' || req.method === 'PUT') {
    const body = await parseBody(req);
    const action = body.action || 'update-status';
    const orderId = body.orderId || body.id;
    let order = db.orders.find(o => o.id === orderId);

    if (action === 'add-quote') {
      const { user } = resolveUserFromRequest(req, db, body);
      const activePlanId = (user && user.proPlan) || body.proPlan || 'basic';
      const plan = getPlanById(activePlanId);
      const usedCount = user ? (user.proQuotesUsedThisMonth || 0) : Number(body.quotesUsed || 0);

      if (plan.maxQuotesPerMonth !== null && usedCount >= plan.maxQuotesPerMonth) {
        return sendJson(res, 403, {
          success: false,
          quotaExceeded: true,
          maxQuotes: plan.maxQuotesPerMonth,
          planId: plan.id,
          error: `Alcanzaste el límite de ${plan.maxQuotesPerMonth} presupuestos/mes del ${plan.name}. Pasate a PRO Destacado para cotizar sin límites.`
        });
      }

      if (!order && db.orders.length > 0) order = db.orders[0];
      if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });

      if (!Array.isArray(order.quotes)) order.quotes = [];
      const incomingQuote = body.quote || {};
      order.quotes.push({
        id: incomingQuote.id || `quote-${Date.now()}`,
        proId: incomingQuote.proId || body.proId || (user && user.id) || null,
        proName: incomingQuote.proName || body.proName || (user && user.name) || 'Profesional Verificado',
        trade: incomingQuote.trade || (user && user.trade) || order.categoryName || 'Profesional Matriculado',
        matricula: incomingQuote.matricula || (user && user.matricula) || 'Verificada',
        rating: Number(incomingQuote.rating || 4.9),
        reviewsCount: Number(incomingQuote.reviewsCount || 38),
        laborPrice: Number(incomingQuote.laborPrice || 0),
        materialsPrice: Number(incomingQuote.materialsPrice || 0),
        totalPrice: Number(incomingQuote.totalPrice || body.totalPrice || 20000),
        warrantyMonths: Number(incomingQuote.warrantyMonths || body.warrantyMonths || 6),
        warrantyTerms: String(incomingQuote.warrantyTerms || body.warrantyTerms || 'Cobertura escrita sobre mano de obra.').slice(0, 300),
        scheduleSlot: incomingQuote.scheduleSlot || body.scheduleSlot || 'A coordinar',
        note: String(incomingQuote.note || body.note || '').slice(0, 400),
        createdAt: new Date().toISOString()
      });
      order.status = 'Presupuestos recibidos';
      if (user) {
        user.proQuotesUsedThisMonth = usedCount + 1;
      }
      writeDb(db);
      return sendJson(res, 200, {
        success: true,
        order,
        quotesUsed: user ? user.proQuotesUsedThisMonth : usedCount + 1,
        maxQuotes: plan.maxQuotesPerMonth
      });
    }

    if (action === 'accept-quote') {
      if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });
      const quote = Array.isArray(order.quotes)
        ? (order.quotes.find(q => q.id === body.quoteId || q.proName === body.proName) || order.quotes[0])
        : null;
      const amount = Number(body.amount || (quote && quote.totalPrice) || order.totalEscrow || 22800);
      const wasPaid = Boolean(order.paid);
      const isPaidNow = body.paid !== false;
      order.hiredPro = {
        id: (quote && quote.proId) || body.proId || order.proId || 'pro-1',
        name: (quote && quote.proName) || body.proName || 'Profesional',
        trade: (quote && quote.trade) || body.trade || order.categoryName,
        price: amount
      };
      if (order.hiredPro.id) order.proId = order.hiredPro.id;
      order.totalEscrow = amount;
      order.warrantyMonths = Number(body.warrantyMonths || (quote && quote.warrantyMonths) || order.warrantyMonths || 6);
      order.warrantyTerms = body.warrantyTerms || (quote && quote.warrantyTerms) || order.warrantyTerms;
      if (body.scheduledDay) order.scheduledDay = body.scheduledDay;
      if (body.scheduledSlot) order.scheduledSlot = body.scheduledSlot;
      order.paid = isPaidNow;
      if (isPaidNow && !order.escrowCode) {
        order.escrowCode = `ESCROW-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      order.status = body.status || (order.mode === 'urgente' ? 'En camino' : 'Turno confirmado');
      order.statusBadgeClass = 'badge-progress';
      if (isPaidNow && !wasPaid && amount > 0 && db.adminMetrics) {
        db.adminMetrics.gmv = (db.adminMetrics.gmv || 0) + amount;
        db.adminMetrics.escrowActive = (db.adminMetrics.escrowActive || 0) + amount;
      }
      writeDb(db);
      return sendJson(res, 200, { success: true, order });
    }

    if (action === 'accept-request' || action === 'reject-request') {
      if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });
      if (action === 'accept-request') {
        order.status = order.mode === 'urgente' ? 'En camino' : 'Confirmado por profesional';
        order.statusBadgeClass = 'badge-progress';
        order.proAcceptedAt = new Date().toISOString();
        if (body.proName || body.proId) {
          order.hiredPro = { ...(order.hiredPro || {}), id: body.proId || order.proId, name: body.proName || (order.hiredPro && order.hiredPro.name) || 'Profesional', price: Number(body.price || order.totalEscrow || 24500) };
        }
      } else {
        order.status = 'Solicitud rechazada · Buscando otro pro';
        order.statusBadgeClass = 'badge-warn';
        order.proRejectedReason = String(body.reason || 'Fuera de zona / ocupado').slice(0, 200);
      }
      writeDb(db);
      return sendJson(res, 200, { success: true, order });
    }

    if (action === 'reschedule' || action === 'cancel') {
      if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });
      if (action === 'cancel') {
        order.cancelled = true;
        order.status = 'Cancelado · Fondos liberados al cliente';
        order.statusBadgeClass = 'badge-warn';
      } else {
        if (body.scheduledDay) order.scheduledDay = String(body.scheduledDay);
        if (body.scheduledSlot) order.scheduledSlot = String(body.scheduledSlot);
        order.status = `Reprogramado · ${order.scheduledDay || 'Nueva fecha'} ${order.scheduledSlot || ''}`.trim();
      }
      writeDb(db);
      return sendJson(res, 200, { success: true, order });
    }

    if (action === 'release-escrow') {
      if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });
      const submittedPin = String(body.pin || '').trim();
      const expectedPin = String(order.conformityPin || order.pin || '').trim();
      if (!expectedPin || submittedPin !== expectedPin) {
        return sendJson(res, 400, {
          success: false,
          error: 'PIN de conformidad incorrecto. Verificá el código de 4 dígitos entregado en tu comprobante de pago.'
        });
      }
      const amount = Number(body.amount || order.totalEscrow || order.hiredPro?.price || 24500);
      const targetPro = Array.isArray(db.professionals)
        ? db.professionals.find(p =>
            p.id === (body.proId || order.proId) ||
            (order.hiredPro?.name && p.name && p.name.toLowerCase() === order.hiredPro.name.toLowerCase())
          )
        : null;
      const effectivePlanId = (targetPro && targetPro.proPlan) || body.proPlan || 'basic';
      const split = calculateOrderSplit(amount, effectivePlanId);

      order.completed = true;
      order.status = 'Finalizado con éxito · Fondos Liberados';
      order.statusBadgeClass = 'badge-completed';
      order.releasedAt = new Date().toISOString();
      order.financialSplit = split;

      if (body.rating) {
        const stars = Math.min(5, Math.max(1, Number(body.rating) || 5));
        order.review = {
          stars,
          comment: String(body.comment || 'Trabajo verificado por PIN.').slice(0, 400),
          tags: Array.isArray(body.tags) ? body.tags.slice(0, 6) : [],
          recommended: body.recommended !== false,
          createdAt: order.releasedAt
        };
        if (targetPro) {
          const nextCount = (Number(targetPro.reviewsCount) || 10) + 1;
          targetPro.rating = Number((((Number(targetPro.rating) || 4.8) * (nextCount - 1) + stars) / nextCount).toFixed(2));
          targetPro.reviewsCount = nextCount;
          targetPro.completedJobs = (Number(targetPro.completedJobs) || 10) + 1;
          if (!Array.isArray(targetPro.reviewsList)) targetPro.reviewsList = [];
          targetPro.reviewsList.unshift({
            author: order.clientName || 'Cliente Sademy',
            rating: stars,
            text: order.review.comment,
            date: 'Hoy'
          });
        }
      }

      if (db.adminMetrics) {
        db.adminMetrics.feesCollected = (db.adminMetrics.feesCollected || 0) + split.platformFee;
        db.adminMetrics.escrowActive = Math.max(0, (db.adminMetrics.escrowActive || 0) - amount);
      }
      if (!Array.isArray(db.adminTransactions)) db.adminTransactions = [];
      db.adminTransactions.unshift({
        id: order.id,
        client: order.clientName || 'Cliente Sademy',
        pro: (order.hiredPro && order.hiredPro.name) || (targetPro && targetPro.name) || 'Profesional',
        trade: order.categoryName || 'Oficio',
        amount,
        fee: split.platformFee,
        status: 'Liberado con PIN',
        date: 'Hoy, ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
      });

      writeDb(db);
      return sendJson(res, 200, { success: true, order, financialSplit: split, updatedPro: targetPro || null });
    }

    if (action === 'open-dispute') {
      if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });
      order.status = 'En mediación · Fondos retenidos';
      order.statusBadgeClass = 'badge-warn';
      order.dispute = {
        id: `REC-${Math.floor(100 + Math.random() * 900)}`,
        reason: String(body.reason || 'Revisión técnica solicitada por el cliente.').slice(0, 500),
        detail: String(body.detail || '').slice(0, 800),
        preference: body.preference || 'fix',
        status: 'Esperando respuesta del profesional',
        proProposal: null,
        openedAt: new Date().toISOString()
      };
      writeDb(db);
      return sendJson(res, 200, { success: true, order });
    }

    if (action === 'propose-claim-solution') {
      if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });
      order.dispute = {
        ...(order.dispute || { id: `REC-${Math.floor(100 + Math.random() * 900)}` }),
        status: 'El profesional propuso una solución',
        proProposal: String(body.proposal || 'Paso a revisarlo y dejarlo resuelto sin costo adicional dentro de la garantía del profesional.').slice(0, 600),
        proposedAt: new Date().toISOString()
      };
      order.status = 'Reclamo con propuesta · Pendiente tu confirmación';
      writeDb(db);
      return sendJson(res, 200, { success: true, order });
    }

    if (action === 'resolve-dispute') {
      if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });
      const resolvedAt = new Date().toISOString();
      order.dispute = {
        ...(order.dispute || {}),
        status: body.resolution === 'escalate' ? 'En mediación prioritaria Sademy' : 'Resuelto con conformidad',
        resolvedAt
      };
      if (body.resolution !== 'escalate') {
        order.status = 'Reclamo resuelto · Trabajo finalizado';
        order.statusBadgeClass = 'badge-completed';
        order.completed = true;
        if (order.paid && db.adminMetrics && !order.releasedAt) {
          const amount = Number(order.totalEscrow || order.hiredPro?.price || 24500);
          db.adminMetrics.escrowActive = Math.max(0, (db.adminMetrics.escrowActive || 0) - amount);
          order.releasedAt = resolvedAt;
        }
      } else {
        order.status = 'Mediación Sademy · Fondos protegidos';
      }
      writeDb(db);
      return sendJson(res, 200, { success: true, order });
    }

    if (!order) return sendJson(res, 404, { error: 'Orden no encontrada.' });
    Object.assign(order, body.patch || {});
    writeDb(db);
    return sendJson(res, 200, { success: true, order });
  }

  return sendJson(res, 405, { error: 'Método no permitido' });
}

async function handleSubscriptions(req, res) {
  const db = readDb();

  if (req.method === 'GET') {
    const url = getRequestUrl(req);
    const userId = url.searchParams.get('userId');
    const email = url.searchParams.get('email');
    const { user } = resolveUserFromRequest(req, db, { userId, email });
    const planId = (user && user.proPlan) || 'basic';
    return sendJson(res, 200, {
      success: true,
      currentPlan: getPlanById(planId),
      billingCycle: (user && user.billingCycle) || 'monthly',
      quotesUsedThisMonth: (user && user.proQuotesUsedThisMonth) || 0,
      teamMembers: (user && user.proTeamMembers) || [],
      plans: SADEMY_PLANS
    });
  }

  if (req.method === 'POST') {
    const body = await parseBody(req);
    const plan = getPlanById(body.planId);
    const cycle = body.billingCycle === 'annual' ? 'annual' : 'monthly';
    const pricing = computeSubscriptionPrice(plan.id, cycle);

    const { user } = resolveUserFromRequest(req, db, body);
    const nowIso = new Date().toISOString();
    let updatedUser = null;

    if (user) {
      user.proPlan = plan.id;
      user.billingCycle = cycle;
      user.proPlanUpdatedAt = nowIso;
      if (plan.priorityWhatsApp) {
        user.priorityWhatsAppAlerts = true;
      }
      if (!Array.isArray(user.proTeamMembers)) {
        user.proTeamMembers = [];
      }
      syncProRecordInDb(db, user);
      updatedUser = sanitizeUser(user);
    }

    if (!Array.isArray(db.adminTransactions)) db.adminTransactions = [];
    db.adminTransactions.unshift({
      id: `SUB-${Date.now().toString(36).toUpperCase()}`,
      client: (user && user.name) || body.userName || 'Profesional Sademy',
      pro: 'Sademy Membresías',
      trade: `${plan.name} (${cycle === 'annual' ? 'Anual 20% OFF' : 'Mensual'})`,
      amount: pricing.chargeAmount,
      fee: pricing.chargeAmount,
      status: pricing.chargeAmount === 0 ? 'Plan Inicial Activo' : 'Suscripción Activada',
      date: 'Hoy, ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
    });

    if (plan.id !== 'basic' && db.adminMetrics) {
      db.adminMetrics.proSubsCount = (db.adminMetrics.proSubsCount || 18) + 1;
    }
    writeDb(db);

    return sendJson(res, 200, {
      success: true,
      plan,
      billingCycle: cycle,
      pricing,
      user: updatedUser
    });
  }

  return sendJson(res, 405, { error: 'Método no permitido' });
}

async function handleProfessionals(req, res) {
  const db = readDb();

  if (req.method === 'GET') {
    const pros = [...(db.professionals || [])].sort((a, b) => {
      const rankA = getPlanById(a.proPlan).searchBoostRank;
      const rankB = getPlanById(b.proPlan).searchBoostRank;
      if (rankB !== rankA) return rankB - rankA;
      return (Number(b.rating) || 0) - (Number(a.rating) || 0);
    });
    return sendJson(res, 200, { success: true, professionals: pros });
  }

  if (req.method === 'POST' || req.method === 'PATCH') {
    const body = await parseBody(req);
    const action = body.action || 'update-profile';
    const { user } = resolveUserFromRequest(req, db, body);

    if (action === 'withdraw') {
      const amount = Math.max(0, Number(body.amount) || 0);
      if (!amount) return sendJson(res, 400, { error: 'No hay saldo disponible para retirar.' });
      const activePlan = getPlanById((user && user.proPlan) || body.proPlan || 'basic');
      const split = calculateOrderSplit(amount, activePlan.id);
      const payoutAlias = String(body.payoutAlias || (user && user.payoutAlias) || 'alias.sademy.mp').trim();
      const record = {
        id: `WDR-${Date.now().toString(36).toUpperCase()}`,
        userId: user ? user.id : null,
        proName: (user && user.name) || body.proName || 'Profesional',
        payoutAlias,
        grossAmount: split.grossAmount,
        feeAmount: split.platformFee,
        netAmount: split.workerNet,
        feePercent: split.feePercent,
        slaLabel: activePlan.payoutSlaLabel,
        status: 'Transferencia programada',
        createdAt: new Date().toISOString()
      };
      if (user) {
        user.payoutAlias = payoutAlias;
        if (!Array.isArray(user.proWithdrawals)) user.proWithdrawals = [];
        user.proWithdrawals.unshift(record);
      }
      if (!Array.isArray(db.withdrawals)) db.withdrawals = [];
      db.withdrawals.unshift(record);
      writeDb(db);
      return sendJson(res, 200, { success: true, withdrawal: record });
    }

    if (action === 'team-add') {
      const activePlanId = (user && user.proPlan) || body.proPlan || 'basic';
      const plan = getPlanById(activePlanId);
      if (!plan || plan.id !== 'platinum') {
        return sendJson(res, 403, { error: 'La gestión de cuadrilla requiere el Plan Cuadrilla & Empresas ($28.900/mes).' });
      }
      const team = (user && Array.isArray(user.proTeamMembers)) ? user.proTeamMembers : [];
      if (team.length >= plan.teamLimit) {
        return sendJson(res, 400, { error: `Alcanzaste el máximo de ${plan.teamLimit} operarios matriculados para tu cuadrilla.` });
      }
      const member = body.member || {};
      if (!member.name || !member.dni) {
        return sendJson(res, 400, { error: 'Nombre y DNI del operario son obligatorios.' });
      }
      const created = {
        id: `op-${Date.now().toString(36)}`,
        name: String(member.name).trim(),
        dni: String(member.dni).trim(),
        matricula: String(member.matricula || 'En trámite').trim(),
        specialty: String(member.specialty || 'Auxiliar Técnico').trim(),
        phone: String(member.phone || '').trim(),
        verified: true,
        addedAt: new Date().toISOString()
      };
      if (user) {
        user.proTeamMembers = [...team, created];
        syncProRecordInDb(db, user);
        writeDb(db);
      }
      return sendJson(res, 201, {
        success: true,
        member: created,
        teamMembers: user ? user.proTeamMembers : [created]
      });
    }

    if (action === 'team-remove') {
      if (!user || !Array.isArray(user.proTeamMembers)) {
        return sendJson(res, 404, { error: 'Cuadrilla no encontrada.' });
      }
      user.proTeamMembers = user.proTeamMembers.filter(m => m.id !== body.memberId);
      syncProRecordInDb(db, user);
      writeDb(db);
      return sendJson(res, 200, { success: true, teamMembers: user.proTeamMembers });
    }

    if (action === 'crm-save-client' && user) {
      if (!Array.isArray(user.proCrmClients)) user.proCrmClients = [];
      const client = body.client || {};
      const existingIdx = user.proCrmClients.findIndex(c => c.id === client.id);
      if (existingIdx !== -1) {
        user.proCrmClients[existingIdx] = { ...user.proCrmClients[existingIdx], ...client };
      } else {
        user.proCrmClients.unshift({ ...client, id: client.id || `cli-${Date.now().toString(36)}` });
      }
      writeDb(db);
      return sendJson(res, 200, { success: true, proCrmClients: user.proCrmClients });
    }

    if (action === 'crm-save-expense' && user) {
      if (!Array.isArray(user.proExpenses)) user.proExpenses = [];
      const expense = body.expense || {};
      user.proExpenses.unshift({
        id: expense.id || `exp-${Date.now()}`,
        date: expense.date || new Date().toLocaleDateString('es-AR'),
        concept: String(expense.concept || 'Materiales').slice(0, 140),
        amount: Math.max(0, Number(expense.amount) || 0),
        category: String(expense.category || 'Materiales y Repuestos'),
        vendor: String(expense.vendor || 'Comercio local').slice(0, 100)
      });
      writeDb(db);
      return sendJson(res, 200, { success: true, proExpenses: user.proExpenses });
    }

    if (action === 'crm-delete-expense' && user) {
      user.proExpenses = (user.proExpenses || []).filter(e => e.id !== body.expenseId);
      writeDb(db);
      return sendJson(res, 200, { success: true, proExpenses: user.proExpenses });
    }

    if (user) {
      if (body.name) user.name = String(body.name).trim();
      if (body.trade) user.trade = String(body.trade).trim();
      if (body.bio !== undefined) user.bio = String(body.bio).trim();
      if (body.zone) user.zone = String(body.zone).trim();
      if (body.hours) user.hours = String(body.hours).trim();
      if (body.warrantyMonths !== undefined) user.warrantyMonths = Number(body.warrantyMonths) || 6;
      if (body.warrantyTerms !== undefined) user.warrantyTerms = String(body.warrantyTerms).trim().slice(0, 300);
      if (Array.isArray(body.skills)) user.skills = body.skills.slice(0, 12);
      if (typeof body.guardiaAvailable === 'boolean') user.guardiaAvailable = body.guardiaAvailable;
      if (typeof body.insuranceVerified === 'boolean') user.insuranceVerified = body.insuranceVerified;
      if (typeof body.priorityWhatsAppAlerts === 'boolean') {
        const plan = getPlanById(user.proPlan);
        if (body.priorityWhatsAppAlerts && !plan.priorityWhatsApp) {
          return sendJson(res, 403, { error: 'Las alertas prioritarias por WhatsApp se activan desde PRO Destacado.' });
        }
        user.priorityWhatsAppAlerts = body.priorityWhatsAppAlerts;
      }
      syncProRecordInDb(db, user);
      writeDb(db);
      return sendJson(res, 200, { success: true, user: sanitizeUser(user) });
    }

    return sendJson(res, 200, { success: true });
  }

  return sendJson(res, 405, { error: 'Método no permitido' });
}

async function handleCreatePreference(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });
  const data = await parseBody(req);
  const amount = Math.max(100, Number(data.amount) || 24500);
  const proPlan = data.proPlan || 'basic';
  const split = calculateOrderSplit(amount, proPlan);
  const mpToken = process.env.MP_ACCESS_TOKEN;

  if (mpToken && typeof fetch === 'function') {
    try {
      const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${mpToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          items: [
            {
              title: data.title || 'Servicio Sademy Custodia Escrow',
              quantity: 1,
              currency_id: 'ARS',
              unit_price: split.grossAmount
            }
          ],
          external_reference: data.orderId || `ORD-${Date.now()}`,
          statement_descriptor: 'SADEMY ARGENTINA'
        })
      });
      const mpJson = await mpRes.json();
      if (mpRes.ok && mpJson.id) {
        return sendJson(res, 200, {
          success: true,
          live: true,
          preferenceId: mpJson.id,
          checkoutUrl: mpJson.init_point || mpJson.sandbox_init_point,
          financialSplit: split
        });
      }
    } catch (_) {}
  }

  const preferenceId = `DEMO-PREF-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
  return sendJson(res, 200, {
    success: true,
    live: false,
    simulatedCheckout: true,
    preferenceId,
    checkoutUrl: `#checkout-simulado-${preferenceId}`,
    financialSplit: split
  });
}

async function handleMercadoPagoWebhook(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });
  const body = await parseBody(req);
  return sendJson(res, 200, {
    received: true,
    type: body.type || 'payment',
    status: 'payment_in_escrow_approved'
  });
}

async function handleEnterpriseInquiries(req, res) {
  const db = readDb();

  if (req.method === 'GET') {
    return sendJson(res, 200, {
      success: true,
      inquiries: db.corporateInquiries || [],
      b2bBids: db.b2bBids || []
    });
  }

  if (req.method === 'POST') {
    const body = await parseBody(req);

    if (body.action === 'submit-bid') {
      const { user } = resolveUserFromRequest(req, db, body);
      const activePlan = getPlanById((user && user.proPlan) || body.proPlan || 'basic');
      if (!activePlan.b2bTenders) {
        return sendJson(res, 403, { error: 'Postularse a licitaciones B2B requiere Plan Cuadrilla & Empresas.' });
      }
      const bid = {
        id: `BID-${Date.now().toString(36).toUpperCase()}`,
        tenderId: body.tenderId || 'LIC-2026-01',
        tenderTitle: body.tenderTitle || 'Abono mantenimiento edificio',
        proName: (user && user.name) || body.proName || 'Cuadrilla Sademy',
        budget: Number(body.budget) || 145000,
        notes: String(body.notes || '').trim(),
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(db.b2bBids)) db.b2bBids = [];
      db.b2bBids.unshift(bid);
      writeDb(db);
      return sendJson(res, 201, { success: true, bid });
    }

    const newInquiry = {
      id: `CORP-${Date.now().toString(36).toUpperCase()}`,
      company: body.company || 'Administración de Consorcios',
      buildings: body.buildings || '6-15 edificios',
      city: body.city || 'Villa María',
      phone: body.phone || '',
      status: 'Pendiente Contacto',
      createdAt: new Date().toISOString()
    };
    db.corporateInquiries.unshift(newInquiry);
    writeDb(db);
    return sendJson(res, 201, { success: true, inquiry: newInquiry });
  }

  return sendJson(res, 405, { error: 'Método no permitido' });
}

async function handleWhatsAppLogs(req, res) {
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Método no permitido' });
  const db = readDb();
  return sendJson(res, 200, { success: true, logs: db.whatsappLogs || [] });
}

async function handleWhatsAppSend(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });
  try {
    const body = await parseBody(req);
    const result = await sendWhatsAppMessage({
      to: body.to,
      message: body.message || body.text,
      templateName: body.templateName,
      templateLang: body.templateLang,
      components: body.components
    });
    const db = readDb();
    db.whatsappLogs.unshift({
      id: result.messageId || `wa_${Date.now()}`,
      direction: 'outbound',
      to: result.to || body.to || '',
      type: result.type || (body.templateName ? 'template' : 'text'),
      event: body.event || 'manual',
      orderId: body.orderId || null,
      preview: body.templateName ? `[Plantilla: ${body.templateName}]` : String(body.message || body.text || '').slice(0, 140),
      success: result.success,
      error: result.error || null,
      createdAt: new Date().toISOString()
    });
    db.whatsappLogs = db.whatsappLogs.slice(0, 100);
    writeDb(db);
    return sendJson(res, result.statusCode || (result.success ? 200 : 400), result);
  } catch (err) {
    return sendJson(res, 500, { success: false, error: err.message });
  }
}

async function handleWhatsAppWebhook(req, res) {
  const cfg = getWhatsAppConfig();
  if (req.method === 'GET') {
    const urlObj = getRequestUrl(req);
    const mode = urlObj.searchParams.get('hub.mode');
    const token = urlObj.searchParams.get('hub.verify_token');
    const challenge = urlObj.searchParams.get('hub.challenge');
    if (mode === 'subscribe' && token === cfg.verifyToken) {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end(challenge || '');
    }
    return sendJson(res, 403, { error: 'Verify token mismatch' });
  }
  if (req.method === 'POST') {
    const body = await parseBody(req);
    const db = readDb();
    const entries = body.entry || [];
    for (const entry of entries) {
      for (const change of (entry.changes || [])) {
        const val = change.value || {};
        for (const msg of (val.messages || [])) {
          db.whatsappLogs.unshift({
            id: msg.id || `wa_in_${Date.now()}`,
            direction: 'inbound',
            from: msg.from,
            type: msg.type,
            preview: msg.text?.body || `[${msg.type}]`,
            success: true,
            createdAt: new Date().toISOString()
          });
        }
        for (const st of (val.statuses || [])) {
          db.whatsappLogs.unshift({
            id: st.id || `wa_st_${Date.now()}`,
            direction: 'status',
            to: st.recipient_id,
            type: 'status',
            preview: `Estado: ${st.status}`,
            success: st.status !== 'failed',
            createdAt: new Date().toISOString()
          });
        }
      }
    }
    db.whatsappLogs = db.whatsappLogs.slice(0, 100);
    writeDb(db);
    return sendJson(res, 200, { received: true });
  }
  return sendJson(res, 405, { error: 'Método no permitido' });
}

async function handleAuthForgotPassword(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });
  const body = await parseBody(req);
  const email = String(body.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return sendJson(res, 400, { error: 'Ingresá un correo electrónico válido.' });
  }
  const rl = checkRateLimit(`forgot:${email}`, 5, 60000);
  if (!rl.allowed) {
    return sendJson(res, 429, { error: `Esperá ${rl.retryAfterSec}s antes de pedir otro enlace.` });
  }
  const db = readDb();
  const user = db.users.find(u => String(u.email || '').toLowerCase() === email);
  if (user) {
    db.passwordResets.unshift({
      id: `rst_${Date.now().toString(36)}`,
      userId: user.id,
      email: user.email,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString()
    });
    db.passwordResets = db.passwordResets.slice(0, 50);
    writeDb(db);
  }
  return sendJson(res, 200, {
    success: true,
    message: `Si ${email} está registrado, enviamos las instrucciones de recuperación.`
  });
}

async function handleHealth(req, res) {
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Método no permitido' });
  await hydrateDbFromCloudIfConfigured();
  const db = readDb();
  const pros = db.users.filter(u => u.role === 'pro');
  const planDist = {
    basic: pros.filter(p => (p.proPlan || 'basic') === 'basic').length,
    gold: pros.filter(p => p.proPlan === 'gold').length,
    platinum: pros.filter(p => p.proPlan === 'platinum').length
  };
  return sendJson(res, 200, {
    ok: true,
    service: 'sademy-marketplace',
    persistenceDriver: getPersistenceDriver(),
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    stats: {
      usersCount: db.users.length,
      professionalsCount: db.professionals.length,
      ordersCount: db.orders.length,
      completedOrdersCount: db.orders.filter(o => o.completed).length,
      gmvTotalArs: db.adminMetrics?.gmv || 0,
      feesTotalArs: db.adminMetrics?.feesCollected || 0,
      escrowActiveArs: db.adminMetrics?.escrowActive || 0,
      planDistribution: planDist
    }
  });
}

async function handleAdmin(req, res) {
  await hydrateDbFromCloudIfConfigured();
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  const caller = verifyToken(authHeader);
  if (!caller || caller.role !== 'admin') {
    return sendJson(res, 403, { error: 'Se requiere sesión administrativa HQ válida.' });
  }

  const db = readDb();

  if (req.method === 'GET') {
    const pros = db.users.filter(u => u.role === 'pro');
    const goldCount = pros.filter(p => p.proPlan === 'gold').length;
    const platCount = pros.filter(p => p.proPlan === 'platinum').length;
    const mrrArs = (goldCount * SADEMY_PLANS.gold.monthlyPrice) + (platCount * SADEMY_PLANS.platinum.monthlyPrice);
    const gmv = db.adminMetrics?.gmv || 0;
    const fees = db.adminMetrics?.feesCollected || 0;
    const takeRatePercent = gmv > 0 ? Number(((fees / gmv) * 100).toFixed(2)) : 0;

    return sendJson(res, 200, {
      success: true,
      persistenceDriver: getPersistenceDriver(),
      unitEconomics: {
        gmv,
        feesCollected: fees,
        escrowActive: db.adminMetrics?.escrowActive || 0,
        takeRatePercent,
        mrrArs,
        arrArs: mrrArs * 12,
        totalUsers: db.users.length,
        totalPros: pros.length,
        paidProsCount: goldCount + platCount,
        completedOrders: db.orders.filter(o => o.completed).length
      },
      pendingMatriculas: db.pendingMatriculas || [],
      corporateInquiries: db.corporateInquiries || [],
      transactions: (db.adminTransactions || []).slice(0, 30),
      users: db.users.map(sanitizeUser)
    });
  }

  if (req.method === 'POST') {
    const body = await parseBody(req);
    if (body.action === 'approve-matricula' && body.id) {
      const idx = (db.pendingMatriculas || []).findIndex(m => m.id === body.id);
      if (idx === -1) return sendJson(res, 404, { error: 'Solicitud de matrícula no encontrada.' });
      const item = db.pendingMatriculas.splice(idx, 1)[0];
      db.professionals.unshift({
        id: item.id,
        name: item.name,
        trade: item.trade,
        category: String(item.trade || '').toLowerCase().includes('gas') ? 'gas' : 'electricidad',
        avatar: 'assets/marcos.jpg',
        badge: 'Verificado',
        verified: true,
        certified: true,
        matricula: item.matricula,
        rating: 5.0,
        reviewsCount: 1,
        zone: item.zone,
        city: item.zone,
        proPlan: 'basic',
        completedJobs: 1,
        responseTime: '< 20 min'
      });
      writeDb(db);
      return sendJson(res, 200, { success: true, approved: item });
    }
    if (body.action === 'approve-consorcio' && body.id) {
      const inq = (db.corporateInquiries || []).find(i => i.id === body.id);
      if (!inq) return sendJson(res, 404, { error: 'Consulta corporativa no encontrada.' });
      inq.status = 'Cuenta Corriente Activa';
      writeDb(db);
      return sendJson(res, 200, { success: true, inquiry: inq });
    }
    return sendJson(res, 400, { error: 'Acción administrativa no reconocida.' });
  }

  return sendJson(res, 405, { error: 'Método no permitido' });
}

function maskContactInfoIfUnpaid(text, hasPaidCustody = false) {
  const raw = String(text || '');
  if (hasPaidCustody) return { text: raw, masked: false };
  let masked = false;
  let out = raw;
  const phonePattern = /(\+?\d[\d\s\-().]{6,}\d)/g;
  const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
  const linkPattern = /(https?:\/\/|wa\.me|whatsapp\.com|instagram\.com|t\.me)/gi;

  if (phonePattern.test(out)) {
    masked = true;
    out = out.replace(phonePattern, '[Teléfono protegido hasta confirmar Custodia]');
  }
  if (emailPattern.test(out)) {
    masked = true;
    out = out.replace(emailPattern, '[Correo protegido hasta confirmar Custodia]');
  }
  if (linkPattern.test(out)) {
    masked = true;
    out = out.replace(linkPattern, '[Enlace protegido]');
  }
  return { text: out, masked };
}

async function handleChat(req, res) {
  await hydrateDbFromCloudIfConfigured();
  const db = readDb();
  if (!db.chatThreads || typeof db.chatThreads !== 'object') db.chatThreads = {};

  if (req.method === 'GET') {
    const url = getRequestUrl(req);
    const thread = String(url.searchParams.get('thread') || 'Matías Rojas').trim();
    return sendJson(res, 200, { success: true, thread, messages: db.chatThreads[thread] || [] });
  }

  if (req.method === 'POST') {
    const body = await parseBody(req);
    const thread = String(body.thread || 'Matías Rojas').trim();
    const sender = body.sender === 'worker' ? 'worker' : 'client';
    if (!Array.isArray(db.chatThreads[thread])) db.chatThreads[thread] = [];

    if (body.action === 'accept-quote-msg' && body.quoteId) {
      db.chatThreads[thread] = db.chatThreads[thread].map(m =>
        m.quote && m.quote.quoteId === body.quoteId
          ? { ...m, quote: { ...m.quote, status: 'accepted' } }
          : m
      );
      writeDb(db);
      return sendJson(res, 200, { success: true, messages: db.chatThreads[thread] });
    }

    const hasPaidCustody = Boolean(
      body.hasPaidCustody ||
      (db.orders || []).some(o => o.paid && !o.completed && (o.hiredPro?.name === thread || o.clientName === body.clientName))
    );
    const check = maskContactInfoIfUnpaid(body.text || '', hasPaidCustody);
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const msgObj = {
      sender,
      text: check.text,
      time: timeStr,
      masked: check.masked,
      ...(body.quote ? { quote: body.quote } : {}),
      ...(body.attachment ? { attachment: body.attachment } : {})
    };
    db.chatThreads[thread].push(msgObj);
    if (check.masked) {
      db.chatThreads[thread].push({
        sender: 'system',
        text: 'Por seguridad antifraude y para cuidar la garantía del profesional y tu pago protegido, los teléfonos y correos se habilitan al abonar en Custodia Escrow.',
        time: timeStr
      });
    }
    db.chatThreads[thread] = db.chatThreads[thread].slice(-80);
    writeDb(db);
    return sendJson(res, 201, { success: true, message: msgObj, masked: check.masked, messages: db.chatThreads[thread] });
  }

  return sendJson(res, 405, { error: 'Método no permitido' });
}

module.exports = {
  sendJson,
  parseBody,
  maskContactInfoIfUnpaid,
  handleConfig,
  handleHealth,
  handleAdmin,
  handleChat,
  handleAuthLogin,
  handleAuthRegister,
  handleAuthGoogle,
  handleAuthForgotPassword,
  handleAuthPrivacy,
  handleOrders,
  handleSubscriptions,
  handleProfessionals,
  handleCreatePreference,
  handleMercadoPagoWebhook,
  handleEnterpriseInquiries,
  handleWhatsAppLogs,
  handleWhatsAppSend,
  handleWhatsAppWebhook
};
