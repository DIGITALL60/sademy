const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadLocalEnv, getWhatsAppStatus } = require('./lib/whatsapp');
const api = require('./lib/api-handlers');

loadLocalEnv();

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = path.resolve(__dirname);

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

const BLOCKED_STATIC_PREFIXES = ['/data/', '/lib/', '/api/', '/supabase/', '/.env', '/serve.js', '/package'];

const API_ROUTES = {
  '/api/config': api.handleConfig,
  '/api/health': api.handleHealth,
  '/api/admin': api.handleAdmin,
  '/api/auth/login': api.handleAuthLogin,
  '/api/auth/register': api.handleAuthRegister,
  '/api/auth/google': api.handleAuthGoogle,
  '/api/auth/forgot-password': api.handleAuthForgotPassword,
  '/api/auth/privacy': api.handleAuthPrivacy,
  '/api/orders': api.handleOrders,
  '/api/chat': api.handleChat,
  '/api/subscriptions': api.handleSubscriptions,
  '/api/professionals': api.handleProfessionals,
  '/api/mercadopago/create-preference': api.handleCreatePreference,
  '/api/mercadopago/webhook': api.handleMercadoPagoWebhook,
  '/api/enterprise/inquiries': api.handleEnterpriseInquiries,
  '/api/whatsapp/logs': api.handleWhatsAppLogs,
  '/api/whatsapp/send': api.handleWhatsAppSend,
  '/api/whatsapp/webhook': api.handleWhatsAppWebhook,
  '/api/whatsapp/status': async (req, res) => {
    try {
      const status = await getWhatsAppStatus();
      return api.sendJson(res, status.connected ? 200 : 502, status);
    } catch (err) {
      return api.sendJson(res, 500, { connected: false, error: err.message });
    }
  }
};

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  let cleanUrl = (req.url || '/').split('?')[0];
  if (cleanUrl.length > 1 && cleanUrl.endsWith('/')) {
    cleanUrl = cleanUrl.slice(0, -1);
  }

  if (API_ROUTES[cleanUrl]) {
    return API_ROUTES[cleanUrl](req, res);
  }

  if (cleanUrl === '/') cleanUrl = '/index.html';

  const lowerUrl = cleanUrl.toLowerCase();
  if (BLOCKED_STATIC_PREFIXES.some(prefix => lowerUrl.startsWith(prefix)) || lowerUrl.includes('..')) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden');
  }

  const resolvedPath = path.resolve(ROOT_DIR, '.' + cleanUrl);
  if (!resolvedPath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden');
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.stat(resolvedPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(err && err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(err && err.code === 'ENOENT' ? '404 Not Found' : '500 Server Error');
    }

    const total = stat.size;
    const range = req.headers.range;
    const baseHeaders = {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'X-Content-Type-Options': 'nosniff'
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
      fs.createReadStream(resolvedPath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        ...baseHeaders,
        'Content-Length': total
      });
      fs.createReadStream(resolvedPath).pipe(res);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Sademy Production Server running at http://localhost:${PORT}/`);
});
