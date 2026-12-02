const { sendWhatsAppMessage } = require('../../lib/whatsapp');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const result = await sendWhatsAppMessage(payload);
    return res.status(result.statusCode || (result.success ? 200 : 400)).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
