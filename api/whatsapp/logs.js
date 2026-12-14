const { handleWhatsAppLogs } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleWhatsAppLogs(req, res);
