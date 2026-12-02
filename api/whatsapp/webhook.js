const { getWhatsAppConfig } = require('../../lib/whatsapp');

module.exports = async (req, res) => {
  const cfg = getWhatsAppConfig();

  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === cfg.verifyToken) {
      return res.status(200).send(challenge || '');
    }
    return res.status(403).json({ error: 'Verify token mismatch' });
  }

  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    console.log('[WhatsApp Webhook]', JSON.stringify(body));
    return res.status(200).json({ received: true });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
};
