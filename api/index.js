// Vercel Serverless Function entrypoint for PetShopAP
const { URL } = require('url');
const handler = require('../server');

function restoreOriginalUrl(req) {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);

  // If req.url already points to a real API route (not /api/index or /api/index.js), keep it
  const isEntryPath = parsed.pathname === '/api/index.js' || parsed.pathname === '/api/index';
  if (!isEntryPath) {
    return;
  }

  // Build query string excluding our internal __path parameter
  const cleanParams = new URLSearchParams(parsed.searchParams);
  const urlPathParam = cleanParams.get('__path');
  cleanParams.delete('__path');

  // 1. Check query string __path from vercel.json rewrite
  let targetPath = urlPathParam;

  // 2. Check Vercel's pre-parsed req.query.__path
  if (!targetPath && req.query && req.query.__path) {
    targetPath = Array.isArray(req.query.__path) ? req.query.__path[0] : String(req.query.__path);
  }

  // 3. Check req.originalUrl or client/proxy original-path headers
  if (!targetPath) {
    const headerCandidates = [
      req.headers['x-original-path'],
      req.originalUrl,
      req.headers['x-vercel-original-url'],
      req.headers['x-original-url'],
      req.headers['x-forwarded-uri'],
      req.headers['x-invoke-path'],
      req.headers['x-matched-path']
    ];
    for (const h of headerCandidates) {
      if (
        typeof h === 'string' &&
        h.startsWith('/api/') &&
        !h.includes('..') &&
        !h.startsWith('/api/index.js') &&
        !h.startsWith('/api/index?') &&
        h !== '/api/index'
      ) {
        targetPath = h;
        break;
      }
    }
  }

  // 4. Check Vercel's x-now-route-matches header (e.g. "1=auth%2Flogin")
  if (!targetPath && typeof req.headers['x-now-route-matches'] === 'string') {
    const mParams = new URLSearchParams(req.headers['x-now-route-matches']);
    const match1 = mParams.get('1');
    if (match1) {
      const cleaned = match1.replace(/^\/+/, '');
      targetPath = cleaned.startsWith('api/') ? `/${cleaned}` : `/api/${cleaned}`;
    }
  }

  // Merge any extra query params from req.query (excluding __path)
  if (req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      if (k === '__path' || cleanParams.has(k)) continue;
      if (Array.isArray(v)) v.forEach(item => cleanParams.append(k, String(item)));
      else if (v !== undefined) cleanParams.set(k, String(v));
    }
  }

  if (targetPath) {
    // If targetPath already includes a query string, preserve it
    if (targetPath.includes('?')) {
      const tp = new URL(targetPath, `http://${req.headers.host || 'localhost'}`);
      for (const [k, v] of cleanParams.entries()) {
        if (!tp.searchParams.has(k)) tp.searchParams.append(k, v);
      }
      req.url = tp.pathname + (tp.search || '');
    } else {
      const qs = cleanParams.toString();
      req.url = targetPath + (qs ? `?${qs}` : '');
    }
  } else {
    // Record safe non-secret routing hints for debugging if 404 still happens
    req.__routeDebug = {
      rawUrl,
      queryKeys: req.query ? Object.keys(req.query) : [],
      matchedPath: req.headers['x-matched-path'] || null,
      routeMatches: req.headers['x-now-route-matches'] || null,
      forwardedUri: req.headers['x-forwarded-uri'] || null,
      originalUrl: req.headers['x-original-url'] || null,
      vercelOriginalUrl: req.headers['x-vercel-original-url'] || null
    };
  }
}

module.exports = (req, res) => {
  try {
    restoreOriginalUrl(req);
  } catch (err) {
    console.warn('restoreOriginalUrl warning:', err.message);
  }
  return handler(req, res);
};
