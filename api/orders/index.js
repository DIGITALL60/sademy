const { handleOrders } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleOrders(req, res);
