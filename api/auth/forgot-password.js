const { handleAuthForgotPassword } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleAuthForgotPassword(req, res);
