const api = require('../lib/api-handlers');
const { getWhatsAppStatus } = require('../lib/whatsapp');

const ROUTES = {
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

function resolveCleanRoute(req) {
  const rawUrl = String(req.url || '/');
  const parsed = new URL(rawUrl, 'http://localhost');
  const qPath = (req.query && req.query.__path) || parsed.searchParams.get('__path');
  if (qPath) {
    const joined = Array.isArray(qPath) ? qPath.join('/') : String(qPath);
    const cleaned = '/api/' + joined.replace(/^\/+|\/+$/g, '');
    return cleaned === '/api/' ? '/api' : cleaned;
  }
  let clean = parsed.pathname;
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1);
  return clean;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const route = resolveCleanRoute(req);
  const handler = ROUTES[route];
  if (!handler) {
    return api.sendJson(res, 404, { error: `Ruta API no encontrada: ${route}` });
  }
  return handler(req, res);
};
