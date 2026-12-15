const { handleHealth } = require('../lib/api-handlers');

module.exports = async (req, res) => handleHealth(req, res);
