const http = require('http');
const fs = require('fs');
const path = require('path');
const {
  loadLocalEnv,
  getWhatsAppConfig,
  getWhatsAppStatus,
  sendWhatsAppMessage
} = require('./lib/whatsapp');

loadLocalEnv();

const PORT = 3000;
const DB_PATH = path.join(__dirname, 'data', 'database.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4'
};

// Helper: Read DB
function readDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      return { users: [], professionals: [], orders: [], adminMetrics: {}, adminTransactions: [], pendingMatriculas: [] };
    }
    const data = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading database:', err);
    return { users: [], professionals: [], orders: [], adminMetrics: {}, adminTransactions: [], pendingMatriculas: [] };
  }
}

// Helper: Write DB
function writeDb(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing database:', err);
    return false;
  }
}

// Helper: Parse JSON Body
function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch (e) {
        resolve({});
      }
    });
  });
}

// Helper: JSON Response
function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  let cleanUrl = req.url.split('?')[0];

  // API Config
  if (cleanUrl === '/api/config') {
    return sendJson(res, 200, {
      status: 'production_ready',
      platformName: 'Sademy Oficial',
      currency: 'ARS',
      baseCommissionPercent: 12,
      proGoldCommissionPercent: 8,
      platinumCommissionPercent: 5,
      insuranceCoverageMax: 500000,
      mercadopagoConfig: {
        publicKey: 'APP_USR-7892014-PROD-ARGENTINA',
        splitEnabled: true,
        escrowHoldHours: 24
      }
    });
  }

  // API Auth: Login
  if (cleanUrl === '/api/auth/login' && req.method === 'POST') {
    const body = await parseBody(req);
    const { email, password } = body;
    const db = readDb();

    if (!email) {
      return sendJson(res, 400, { error: 'El correo electrónico es requerido.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = db.users.find(u => u.email.toLowerCase() === cleanEmail);

    if (!user) {
      return sendJson(res, 401, { error: 'No existe una cuenta registrada con este correo.' });
    }

    // Si viene con password, verificarla
    if (user.passwordHash && password && user.passwordHash !== password) {
      return sendJson(res, 401, { error: 'Contraseña incorrecta. Por favor verifique sus datos.' });
    }

    // Usuario válido: devolver objeto seguro sin exponer hashes sensibles
    const safeUser = { ...user };
    delete safeUser.passwordHash;
    return sendJson(res, 200, {
      success: true,
      token: `tok_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      user: safeUser
    });
  }

  // API Auth: Register
  if (cleanUrl === '/api/auth/register' && req.method === 'POST') {
    const body = await parseBody(req);
    const { name, email, password, phone, role, trade, dni, matricula, zone } = body;
    const db = readDb();

    if (!email || !name) {
      return sendJson(res, 400, { error: 'Nombre y correo electrónico son requeridos.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = db.users.find(u => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return sendJson(res, 409, { error: 'Ya existe una cuenta con este correo electrónico.' });
    }

    const isPro = role === 'pro';
    const newUser = {
      id: `usr-${isPro ? 'pro' : 'client'}-${Date.now().toString(36)}`,
      name: name.trim(),
      email: cleanEmail,
      passwordHash: password || '123456',
      phone: phone || '',
      role: isPro ? 'pro' : 'client',
      roleLabel: isPro ? 'Profesional Verificado Pro' : 'Cliente Verificado',
      roleTag: isPro ? 'Pro Verificado' : 'Cliente',
      avatar: isPro ? 'assets/marcos.jpg' : 'assets/mascot.jpg',
      verified: true,
      createdAt: new Date().toISOString()
    };

    if (isPro) {
      newUser.trade = trade || 'Electricista Matriculado';
      newUser.dni = dni || '';
      newUser.matricula = matricula || '';
      newUser.zone = zone || 'CABA y Alrededores';
      newUser.proPlan = 'basic';
    }

    db.users.push(newUser);
    writeDb(db);

    const safeUser = { ...newUser };
    delete safeUser.passwordHash;

    return sendJson(res, 201, {
      success: true,
      token: `tok_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      user: safeUser
    });
  }

  // API Orders: Get All
  if (cleanUrl === '/api/orders' && req.method === 'GET') {
    const db = readDb();
    return sendJson(res, 200, { success: true, orders: db.orders || [] });
  }

  // API Orders: Create New Order
  if (cleanUrl === '/api/orders' && req.method === 'POST') {
    const body = await parseBody(req);
    const db = readDb();

    const orderId = `ORD-2026-${String(Math.floor(Math.random() * 900) + 100)}`;
    const newOrder = {
      id: orderId,
      clientId: body.clientId || 'usr-client-001',
      clientName: body.clientName || 'Cliente Sademy',
      title: body.title || 'Solicitud de servicio',
      category: body.category || 'general',
      categoryName: body.categoryName || 'Servicio Técnico',
      description: body.description || '',
      address: body.address || 'CABA',
      status: 'Presupuestos recibidos',
      statusBadgeClass: 'badge-new',
      date: 'Hoy, ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' hs',
      paid: false,
      completed: false,
      escrowCode: null,
      quotes: []
    };

    if (!db.orders) db.orders = [];
    db.orders.unshift(newOrder);
    writeDb(db);

    return sendJson(res, 201, { success: true, order: newOrder });
  }

  // API Mercado Pago: Create Preference
  if (cleanUrl === '/api/mercadopago/create-preference' && req.method === 'POST') {
    const data = await parseBody(req);
    const amount = Number(data.amount) || 24500;
    const feePercent = Number(data.feePercent) || 12;
    const platformFee = Math.round(amount * (feePercent / 100));
    const workerNet = amount - platformFee;
    const preferenceId = `PREF-${Date.now()}-${Math.floor(Math.random() * 9000)}`;

    return sendJson(res, 200, {
      success: true,
      preferenceId,
      checkoutUrl: `https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=${preferenceId}`,
      financialSplit: {
        grossAmount: amount,
        platformFee,
        workerNet,
        feePercent,
        currency: 'ARS'
      }
    });
  }

  // API Mercado Pago: Webhook
  if (cleanUrl === '/api/mercadopago/webhook' && req.method === 'POST') {
    const body = await parseBody(req);
    console.log('Mercado Pago Webhook recibido:', body);
    return sendJson(res, 200, { received: true, status: 'payment_in_escrow_approved' });
  }

  // API Enterprise B2B: Inquiries Get
  if (cleanUrl === '/api/enterprise/inquiries' && req.method === 'GET') {
    const db = readDb();
    return sendJson(res, 200, { success: true, inquiries: db.corporateInquiries || [] });
  }

  // API Enterprise B2B: Inquiry Submit
  if (cleanUrl === '/api/enterprise/inquiries' && req.method === 'POST') {
    const body = await parseBody(req);
    const db = readDb();
    if (!db.corporateInquiries) db.corporateInquiries = [];

    const newInquiry = {
      id: `CORP-${Date.now().toString(36).toUpperCase()}`,
      company: body.company || 'Administración de Consorcios',
      buildings: body.buildings || '6-15 edificios',
      city: body.city || 'Córdoba',
      phone: body.phone || '',
      status: 'Pendiente Contacto',
      createdAt: new Date().toISOString()
    };

    db.corporateInquiries.unshift(newInquiry);
    writeDb(db);
    return sendJson(res, 201, { success: true, inquiry: newInquiry });
  }

  // API WhatsApp Cloud: Status
  if (cleanUrl === '/api/whatsapp/status' && req.method === 'GET') {
    try {
      const status = await getWhatsAppStatus();
      return sendJson(res, status.connected ? 200 : 502, status);
    } catch (err) {
      return sendJson(res, 500, { connected: false, error: err.message });
    }
  }

  // API WhatsApp Cloud: Logs
  if (cleanUrl === '/api/whatsapp/logs' && req.method === 'GET') {
    const db = readDb();
    return sendJson(res, 200, { success: true, logs: db.whatsappLogs || [] });
  }

  // API WhatsApp Cloud: Send Message
  if (cleanUrl === '/api/whatsapp/send' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const result = await sendWhatsAppMessage(body);
      const db = readDb();
      if (!db.whatsappLogs) db.whatsappLogs = [];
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

  // API WhatsApp Cloud: Webhook (GET verification + POST events)
  if (cleanUrl === '/api/whatsapp/webhook') {
    const cfg = getWhatsAppConfig();
    if (req.method === 'GET') {
      const urlObj = new URL(req.url, `http://localhost:${PORT}`);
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
      if (!db.whatsappLogs) db.whatsappLogs = [];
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
  }

  // Static File Serving
  if (cleanUrl === '/') cleanUrl = '/index.html';
  
  const filePath = path.join(__dirname, cleanUrl);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      if (err && err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('500 Server Error');
      }
      return;
    }

    const total = stat.size;
    const range = req.headers.range;
    const baseHeaders = {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    };

    if (range) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      const start = match && match[1] ? parseInt(match[1], 10) : 0;
      const end = match && match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        return res.end();
      }
      res.writeHead(206, {
        ...baseHeaders,
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Content-Length': end - start + 1
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        ...baseHeaders,
        'Content-Length': total
      });
      fs.createReadStream(filePath).pipe(res);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Sademy Production Server running at http://localhost:${PORT}/`);
});
