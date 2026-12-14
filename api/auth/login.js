const { handleAuthLogin } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleAuthLogin(req, res);
