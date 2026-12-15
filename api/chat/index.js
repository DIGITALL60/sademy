const { handleChat } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleChat(req, res);
