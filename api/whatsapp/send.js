const { handleWhatsAppSend } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleWhatsAppSend(req, res);
