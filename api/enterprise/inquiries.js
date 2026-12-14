const { handleEnterpriseInquiries } = require('../../lib/api-handlers');

module.exports = async (req, res) => handleEnterpriseInquiries(req, res);
