// Vercel Serverless Function entrypoint for PetShopAP
const { URL } = require('url');
const handler = require('../server');

module.exports = (req, res) => {
  try {
    const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    // Vercel rewrites /api/(.*) -> /api/index.js?__path=/api/$1
    if (parsed.searchParams.has('__path')) {
      const targetPath = parsed.searchParams.get('__path') || '/';
      parsed.searchParams.delete('__path');
      const qs = parsed.searchParams.toString();
      req.url = targetPath + (qs ? `?${qs}` : '');
    } else if (parsed.pathname === '/api/index.js') {
      const orig = req.headers['x-forwarded-uri'] || req.headers['x-original-url'];
      if (orig && typeof orig === 'string' && orig.startsWith('/api/')) {
        req.url = orig;
      }
    }
  } catch {
    // keep original req.url if URL parsing fails
  }
  return handler(req, res);
};
