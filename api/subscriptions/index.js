const { handleSubscriptions } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleSubscriptions(req, res);
