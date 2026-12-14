const { handleMercadoPagoWebhook } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleMercadoPagoWebhook(req, res);
