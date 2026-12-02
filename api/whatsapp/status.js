const { getWhatsAppStatus } = require('../../lib/whatsapp');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const status = await getWhatsAppStatus();
    return res.status(status.connected ? 200 : 502).json(status);
  } catch (err) {
    return res.status(500).json({ connected: false, error: err.message });
  }
};
