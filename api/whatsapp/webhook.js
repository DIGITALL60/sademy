const { handleWhatsAppWebhook } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleWhatsAppWebhook(req, res);
