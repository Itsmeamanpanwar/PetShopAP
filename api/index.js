// Vercel Serverless Function entrypoint for PetShopAP
const handler = require('../server');

module.exports = (req, res) => {
  return handler(req, res);
};
