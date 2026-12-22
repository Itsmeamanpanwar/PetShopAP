const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const {
  readDb,
  writeDb,
  loadDb,
  saveDb,
  getStorageMode,
  isCloudDbEnabled,
  genId,
  nowIso,
  hashPassword,
  verifyPassword,
  logActivity,
  sanitizeUser
} = require('./lib/db');
const { INDIAN_CITIES, findCity, checkServiceEligibility } = require('./lib/geo');

const IS_VERCEL = Boolean(process.env.VERCEL);
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOAD_DIR = IS_VERCEL ? '/tmp/petshopap-uploads' : path.join(PUBLIC_DIR, 'images', 'uploads');
const COOKIE_NAME = 'petshopap_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach(pair => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    const v = pair.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits;
}

function readBody(req, maxBytes = 6 * 1024 * 1024) {
  // Handle serverless platforms (e.g. Vercel) that may pre-parse req.body
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    try {
      const str = Buffer.isBuffer(req.body) ? req.body.toString('utf-8') : String(req.body);
      return Promise.resolve(str ? JSON.parse(str) : {});
    } catch {
      return Promise.reject(new Error('Invalid JSON body'));
    }
  }
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const str = Buffer.concat(chunks).toString('utf-8');
      if (!str) return resolve({});
      try {
        resolve(JSON.parse(str));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getSession(req, db) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  const now = Date.now();
  const s = (db.sessions || []).find(x => x.token === token);
  if (!s) return null;
  if (new Date(s.expiresAt).getTime() < now) {
    db.sessions = db.sessions.filter(x => x.token !== token);
    saveDb(db).catch(() => {});
    return null;
  }
  const user = db.users.find(u => u.id === s.userId);
  if (!user) return null;
  return { session: s, user };
}

async function createSession(res, db, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.sessions = (db.sessions || []).filter(s => new Date(s.expiresAt).getTime() > Date.now());
  db.sessions.push({ token, userId, createdAt: nowIso(), expiresAt });
  await saveDb(db);
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
}

async function clearSessionCookie(res, req, db) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (token) {
    db.sessions = (db.sessions || []).filter(s => s.token !== token);
    await saveDb(db);
  }
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

function requireAuth(req, res, db) {
  const found = getSession(req, db);
  if (!found) {
    sendJson(res, 401, { error: 'Please log in to continue.' });
    return null;
  }
  return found;
}

function requireAdmin(req, res, db) {
  const found = requireAuth(req, res, db);
  if (!found) return null;
  if (found.user.role !== 'admin') {
    sendJson(res, 403, { error: 'Admin access required (Dr. Ashok Panwar only).' });
    return null;
  }
  return found;
}

function isValidPrice(val) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 && n <= 10000000;
}

function isValidImagePath(url) {
  if (!url) return true;
  if (typeof url !== 'string') return false;
  return url.startsWith('/images/') || url.startsWith('https://') || url.startsWith('http://') || url.startsWith('data:image/');
}

function enrichCart(userId, db) {
  const cart = db.carts[userId];
  if (!cart || !Array.isArray(cart.items)) return { userId, items: [], subtotal: 0, updatedAt: null };
  const items = [];
  for (const row of cart.items) {
    const acc = db.accessories.find(a => a.id === row.accessoryId);
    if (!acc) continue;
    const qty = Math.max(1, Math.min(99, parseInt(row.qty, 10) || 1));
    items.push({
      accessoryId: acc.id,
      name: acc.name,
      price: acc.price,
      stock: acc.stock,
      qty,
      lineTotal: acc.price * qty,
      image: acc.image
    });
  }
  const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
  return {
    userId,
    items,
    subtotal,
    updatedAt: cart.updatedAt,
    reminderSentAt: cart.reminderSentAt || null
  };
}

function getPaymentConfig(settings) {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  return {
    razorpayEnabled: Boolean(keyId && keySecret),
    razorpayKeyId: keyId && keySecret ? keyId : '',
    upiId: (settings && settings.upiId) || '9837282800@ybl',
    upiName: (settings && settings.upiName) || 'PetShopAP - Dr. Ashok Panwar'
  };
}

function createRazorpayOrder(amountInr, receipt) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const payload = JSON.stringify({
    amount: Math.round(Number(amountInr) * 100), // paise
    currency: 'INR',
    receipt: String(receipt).slice(0, 40)
  });
  const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.razorpay.com',
      path: '/v1/orders',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'Authorization': authHeader
      }
    }, (res) => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf-8');
        let parsed = {};
        try { parsed = JSON.parse(raw); } catch { /* ignore */ }
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(parsed);
        else reject(new Error(parsed.error?.description || `Razorpay error (${res.statusCode})`));
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function verifyRazorpaySignature(orderId, paymentId, signature) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!keySecret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf-8');
  const b = Buffer.from(String(signature), 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function calculateOrderTotals(subtotalRaw, settings, isCod = false) {
  const subtotal = round2(subtotalRaw);
  const freeThreshold = Number(settings.freeShippingThreshold) || 1499;
  const shippingFee = subtotal >= freeThreshold ? 0 : round2(Number(settings.standardShippingFee) || 149);
  const gstPercent = settings.gstPercent !== undefined && Number.isFinite(Number(settings.gstPercent))
    ? Math.max(0, Math.min(50, Number(settings.gstPercent)))
    : 18;
  const roundStep = Number(settings.codRoundOffStep) > 0 ? Number(settings.codRoundOffStep) : 50;

  const gstAmount = round2((subtotal + shippingFee) * (gstPercent / 100));
  const beforeCod = round2(subtotal + shippingFee + gstAmount);

  let codCharge = 0;
  let total = beforeCod;
  if (isCod) {
    const mod = round2(beforeCod % roundStep);
    const rounded = mod === 0 ? beforeCod + roundStep : Math.ceil(beforeCod / roundStep) * roundStep;
    codCharge = round2(rounded - beforeCod);
    total = rounded;
  }

  return { subtotal, shippingFee, gstPercent, gstAmount, beforeCod, codCharge, roundStep, total };
}

async function createOrderFromCart(db, auth, body, paymentInfo) {
  const cart = enrichCart(auth.user.id, db);
  if (!cart.items.length) return { error: 'Your cart is empty.', status: 400 };

  const city = String(body.city || auth.user.city || '').trim();
  const state = String(body.state || auth.user.state || findCity(city)?.state || 'India').trim();
  const pincode = String(body.pincode || auth.user.pincode || '').replace(/\D/g, '');
  const address = String(body.address || auth.user.address || '').trim();
  const phone = String(body.phone || auth.user.phone || '').trim();

  if (!city || !address) return { error: 'Please provide your delivery city and full address.', status: 400 };
  if (pincode.length !== 6) return { error: 'Please enter a valid 6-digit Indian PIN code.', status: 400 };

  for (const item of cart.items) {
    const acc = db.accessories.find(a => a.id === item.accessoryId);
    if (!acc) return { error: `${item.name} is no longer available.`, status: 400 };
    if (acc.stock < item.qty) {
      return { error: `Only ${acc.stock} left in stock for ${acc.name}.`, status: 400 };
    }
  }
  for (const item of cart.items) {
    const acc = db.accessories.find(a => a.id === item.accessoryId);
    acc.stock = Math.max(0, acc.stock - item.qty);
  }

  const isCod = String(paymentInfo.paymentMethod || '').toLowerCase().includes('cod') ||
    String(paymentInfo.paymentMethod || '').toLowerCase().includes('cash on delivery');
  const totals = calculateOrderTotals(cart.subtotal, db.settings, isCod);
  const orderNum = 1001 + db.orders.length;

  const order = {
    id: `ORD-${orderNum}`,
    userId: auth.user.id,
    clientName: auth.user.name,
    clientPhone: phone,
    items: cart.items.map(i => ({ accessoryId: i.accessoryId, name: i.name, price: i.price, qty: i.qty })),
    subtotal: totals.subtotal,
    shippingFee: totals.shippingFee,
    gstPercent: totals.gstPercent,
    gstAmount: totals.gstAmount,
    codCharge: totals.codCharge,
    total: totals.total,
    city,
    state,
    pincode,
    address,
    paymentMethod: paymentInfo.paymentMethod,
    paymentStatus: paymentInfo.paymentStatus,
    paymentRef: paymentInfo.paymentRef || '',
    status: paymentInfo.paymentStatus === 'paid' ? 'confirmed' : 'pending',
    deliveryScope: 'Pan-India Accessory Delivery',
    createdAt: nowIso()
  };
  db.orders.unshift(order);
  delete db.carts[auth.user.id];

  logActivity(db, {
    userId: auth.user.id,
    clientName: auth.user.name,
    city,
    type: 'order',
    summary: `Placed order ${order.id} (${order.paymentMethod}${order.paymentStatus === 'paid' ? ' • PAID' : ''})`,
    value: totals.total
  });
  await saveDb(db);
  return { order, cart: enrichCart(auth.user.id, db) };
}

function serveStatic(req, res, pathname) {
  const aliases = {
    '/': 'index.html',
    '/home': 'index.html',
    '/about': 'about.html',
    '/about-us': 'about.html',
    '/contact': 'contact.html',
    '/policies': 'policies.html',
    '/return-policy': 'policies.html',
    '/refund-policy': 'policies.html',
    '/privacy-policy': 'policies.html',
    '/disclaimer': 'policies.html',
    '/login': 'login.html',
    '/admin-login': 'admin-login.html',
    '/account': 'account.html',
    '/admin': 'admin.html'
  };
  const rel = aliases[pathname] || pathname.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, rel);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

async function handleApi(req, res, urlObj) {
  const method = req.method;
  const pathname = urlObj.pathname;
  const db = await loadDb();

  // ---- PUBLIC BOOTSTRAP ----
  if (method === 'GET' && pathname === '/api/bootstrap') {
    const auth = getSession(req, db);
    const cart = auth ? enrichCart(auth.user.id, db) : null;
    return sendJson(res, 200, {
      settings: db.settings,
      paymentConfig: getPaymentConfig(db.settings),
      pets: db.pets,
      accessories: db.accessories,
      services: db.services,
      cities: INDIAN_CITIES.map(c => ({ name: c.name, state: c.state, pincodePrefix: c.pincodePrefix })),
      user: auth ? sanitizeUser(auth.user) : null,
      cart
    });
  }

  // ---- PUBLIC CONTACT FORM ----
  if (method === 'POST' && pathname === '/api/contact') {
    const body = await readBody(req);
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const topic = String(body.topic || 'General Query').trim();
    const message = String(body.message || '').trim();

    if (name.length < 2) return sendJson(res, 400, { error: 'Please enter your name.' });
    if (normalizePhone(phone).length < 10) return sendJson(res, 400, { error: 'Please enter a valid phone number.' });
    if (!email.includes('@')) return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    if (message.length < 5) return sendJson(res, 400, { error: 'Please write a short message.' });

    if (!Array.isArray(db.messages)) db.messages = [];
    const rec = {
      id: `MSG-${101 + db.messages.length}`,
      name,
      phone,
      email,
      topic,
      message,
      status: 'new',
      createdAt: nowIso()
    };
    db.messages.unshift(rec);
    logActivity(db, {
      userId: getSession(req, db)?.user?.id || null,
      clientName: name,
      city: 'Contact Form',
      type: 'message',
      summary: `Contact (${topic}): ${message.slice(0, 90)}`,
      value: 0
    });
    await saveDb(db);
    return sendJson(res, 201, { messageRecord: rec });
  }

  // ---- PUBLIC 200 KM SERVICE RANGE CHECK ----
  if (method === 'GET' && pathname === '/api/check-range') {
    const city = urlObj.searchParams.get('city') || '';
    const manualDistance = urlObj.searchParams.get('manualDistance');
    const result = checkServiceEligibility(city, db.settings, manualDistance);
    return sendJson(res, 200, {
      ...result,
      panIndiaPetsAndAccessories: true,
      clinicCity: db.settings.clinicCity,
      doctorPhone: db.settings.phone
    });
  }

  // ---- AUTH ----
  if (method === 'POST' && pathname === '/api/auth/register') {
    const body = await readBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phoneRaw = String(body.phone || '').trim();
    const phoneNorm = normalizePhone(phoneRaw);
    const password = String(body.password || '');
    const city = String(body.city || '').trim() || 'New Delhi';
    const state = String(body.state || '').trim() || (findCity(city)?.state || 'India');
    const pincode = String(body.pincode || '').trim();
    const address = String(body.address || '').trim();

    if (name.length < 2) return sendJson(res, 400, { error: 'Please enter your full name.' });
    if (!email.includes('@') || !email.includes('.')) return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    if (phoneNorm.length < 10) return sendJson(res, 400, { error: 'Please enter a valid 10-digit Indian phone number.' });
    if (password.length < 6) return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
    if (db.users.some(u => u.email.toLowerCase() === email)) {
      return sendJson(res, 409, { error: 'An account with this email already exists. Please sign in.' });
    }
    if (db.users.some(u => normalizePhone(u.phone) === phoneNorm)) {
      return sendJson(res, 409, { error: 'An account with this phone number already exists. Please sign in.' });
    }

    const formattedPhone = phoneRaw.startsWith('+91') ? phoneRaw : `+91 ${phoneNorm.slice(-10)}`;
    const newUser = {
      id: genId('usr'),
      name,
      email,
      phone: formattedPhone,
      city,
      state,
      pincode,
      address,
      role: 'client',
      passwordHash: hashPassword(password),
      createdAt: nowIso(),
      lastActiveAt: nowIso()
    };
    db.users.push(newUser);
    logActivity(db, {
      userId: newUser.id,
      clientName: newUser.name,
      city: newUser.city,
      type: 'account',
      summary: `New client registered from ${newUser.city}`,
      value: 0
    });
    const cookie = await createSession(res, db, newUser.id);
    return sendJson(res, 201, { user: sanitizeUser(newUser) }, { 'Set-Cookie': cookie });
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await readBody(req);
    const identifier = String(body.identifier || body.email || '').trim();
    const password = String(body.password || '');
    const idLower = identifier.toLowerCase();
    const idPhone = normalizePhone(identifier);

    const user = db.users.find(u =>
      u.email.toLowerCase() === idLower ||
      (idPhone.length >= 10 && normalizePhone(u.phone) === idPhone)
    );
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return sendJson(res, 401, { error: 'Invalid email/phone or password.' });
    }
    if (body.expectedRole === 'admin' && user.role !== 'admin') {
      return sendJson(res, 403, { error: 'This account does not have admin privileges.' });
    }
    user.lastActiveAt = nowIso();
    logActivity(db, {
      userId: user.id,
      clientName: user.name,
      city: user.city,
      type: 'login',
      summary: user.role === 'admin' ? 'Admin signed into clinic console' : 'Client signed in',
      value: 0
    });
    const cookie = await createSession(res, db, user.id);
    return sendJson(res, 200, {
      user: sanitizeUser(user),
      cart: enrichCart(user.id, db)
    }, { 'Set-Cookie': cookie });
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    const cookie = await clearSessionCookie(res, req, db);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookie });
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    const auth = getSession(req, db);
    if (!auth) return sendJson(res, 200, { user: null, cart: null });
    return sendJson(res, 200, {
      user: sanitizeUser(auth.user),
      cart: enrichCart(auth.user.id, db)
    });
  }

  if (method === 'PATCH' && pathname === '/api/auth/profile') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const body = await readBody(req);
    const u = auth.user;
    if (body.name && String(body.name).trim().length >= 2) u.name = String(body.name).trim();
    if (body.phone && normalizePhone(body.phone).length >= 10) u.phone = String(body.phone).trim();
    if (body.city) {
      u.city = String(body.city).trim();
      const matched = findCity(u.city);
      if (matched) u.state = matched.state;
    }
    if (body.state) u.state = String(body.state).trim();
    if (body.pincode !== undefined) u.pincode = String(body.pincode).trim();
    if (body.address !== undefined) u.address = String(body.address).trim();
    u.lastActiveAt = nowIso();
    await saveDb(db);
    return sendJson(res, 200, { user: sanitizeUser(u) });
  }

  if (method === 'POST' && pathname === '/api/auth/change-password') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const body = await readBody(req);
    if (!verifyPassword(body.currentPassword || '', auth.user.passwordHash)) {
      return sendJson(res, 400, { error: 'Current password is incorrect.' });
    }
    if (String(body.newPassword || '').length < 6) {
      return sendJson(res, 400, { error: 'New password must be at least 6 characters.' });
    }
    auth.user.passwordHash = hashPassword(body.newPassword);
    await saveDb(db);
    return sendJson(res, 200, { ok: true, message: 'Password updated successfully.' });
  }

  // ---- CLIENT CART ----
  if (method === 'GET' && pathname === '/api/cart') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    return sendJson(res, 200, enrichCart(auth.user.id, db));
  }

  if (method === 'PUT' && pathname === '/api/cart') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const body = await readBody(req);
    const incoming = Array.isArray(body.items) ? body.items : [];
    const cleaned = [];
    for (const row of incoming) {
      const acc = db.accessories.find(a => a.id === row.accessoryId);
      if (!acc) continue;
      const qty = Math.max(0, Math.min(99, parseInt(row.qty, 10) || 0));
      if (qty > 0) {
        cleaned.push({ accessoryId: acc.id, name: acc.name, price: acc.price, qty, image: acc.image });
      }
    }
    if (cleaned.length === 0) {
      delete db.carts[auth.user.id];
    } else {
      db.carts[auth.user.id] = {
        userId: auth.user.id,
        updatedAt: nowIso(),
        reminderSentAt: null,
        items: cleaned
      };
      const sum = cleaned.reduce((s, x) => s + x.price * x.qty, 0);
      const summaryItems = cleaned.map(x => `${x.qty > 1 ? x.qty + '× ' : ''}${x.name}`).join(', ');
      logActivity(db, {
        userId: auth.user.id,
        clientName: auth.user.name,
        city: auth.user.city,
        type: 'cart',
        summary: `Updated cart: ${summaryItems}`.slice(0, 140),
        value: sum
      });
    }
    await saveDb(db);
    return sendJson(res, 200, enrichCart(auth.user.id, db));
  }

  // ---- RAZORPAY ONLINE PAYMENT ----
  if (method === 'POST' && pathname === '/api/payments/razorpay/create-order') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const payCfg = getPaymentConfig(db.settings);
    if (!payCfg.razorpayEnabled) {
      return sendJson(res, 503, {
        error: 'Razorpay gateway keys are not configured on this server yet. Please use UPI (QR / App) or Cash on Delivery.'
      });
    }
    const cart = enrichCart(auth.user.id, db);
    if (!cart.items.length) return sendJson(res, 400, { error: 'Your cart is empty.' });
    for (const item of cart.items) {
      const acc = db.accessories.find(a => a.id === item.accessoryId);
      if (!acc || acc.stock < item.qty) {
        return sendJson(res, 400, { error: `Insufficient stock for ${item.name}.` });
      }
    }
    const totals = calculateOrderTotals(cart.subtotal, db.settings, false);
    const total = totals.total;
    const receipt = `psap_${Date.now()}`;
    const rzOrder = await createRazorpayOrder(total, receipt);
    return sendJson(res, 200, {
      keyId: payCfg.razorpayKeyId,
      razorpayOrderId: rzOrder.id,
      amount: rzOrder.amount,
      currency: rzOrder.currency,
      totalInr: total
    });
  }

  if (method === 'POST' && pathname === '/api/payments/razorpay/verify') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const body = await readBody(req);
    const ok = verifyRazorpaySignature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature);
    if (!ok) {
      return sendJson(res, 400, { error: 'Payment signature verification failed. Please contact +91 9837282800 if money was deducted.' });
    }
    const result = await createOrderFromCart(db, auth, body, {
      paymentMethod: 'Razorpay (Online)',
      paymentStatus: 'paid',
      paymentRef: String(body.razorpay_payment_id)
    });
    if (result.error) return sendJson(res, result.status || 400, { error: result.error });
    return sendJson(res, 201, result);
  }

  // ---- CLIENT ORDERS (UPI / COD) ----
  if (method === 'POST' && pathname === '/api/orders') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const body = await readBody(req);
    const methodLabel = String(body.paymentMethod || 'Cash on Delivery (COD)').trim();
    const isUpi = methodLabel.toLowerCase().includes('upi');
    const paymentRef = String(body.paymentRef || '').trim().slice(0, 64);
    if (isUpi && paymentRef.length < 6) {
      return sendJson(res, 400, { error: 'Please enter the UPI Transaction / UTR ID (at least 6 characters) after completing payment.' });
    }
    const result = await createOrderFromCart(db, auth, body, {
      paymentMethod: methodLabel,
      paymentStatus: isUpi ? 'verification_pending' : 'unpaid',
      paymentRef
    });
    if (result.error) return sendJson(res, result.status || 400, { error: result.error });
    return sendJson(res, 201, result);
  }

  // ---- CLIENT PET INQUIRY / ADOPTION / BUY (PAN-INDIA) ----
  if (method === 'POST' && pathname === '/api/inquiries') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const body = await readBody(req);
    const pet = db.pets.find(p => p.id === body.petId);
    if (!pet) return sendJson(res, 404, { error: 'Selected pet was not found.' });
    if (pet.status !== 'available') {
      return sendJson(res, 400, { error: `${pet.name} is currently ${pet.status}.` });
    }
    const city = String(body.city || auth.user.city || '').trim();
    const pincode = String(body.pincode || auth.user.pincode || '').replace(/\D/g, '');
    const phone = String(body.phone || auth.user.phone || '').trim();
    const deliveryType = String(body.deliveryType || 'Pan-India Safe Handover').trim();
    const notes = String(body.notes || '').trim();

    if (!city) return sendJson(res, 400, { error: 'Please enter your city in India.' });
    if (pincode.length !== 6) return sendJson(res, 400, { error: 'Please enter a valid 6-digit Indian PIN code.' });

    const inq = {
      id: `INQ-${201 + db.inquiries.length}`,
      userId: auth.user.id,
      clientName: auth.user.name,
      clientPhone: phone,
      clientCity: city,
      pincode,
      petId: pet.id,
      petName: pet.name,
      petBreed: pet.breed,
      listingType: pet.listingType,
      price: pet.price,
      deliveryType,
      notes,
      status: 'pending',
      createdAt: nowIso()
    };
    db.inquiries.unshift(inq);
    logActivity(db, {
      userId: auth.user.id,
      clientName: auth.user.name,
      city,
      type: 'inquiry',
      summary: `${pet.listingType === 'adopt' ? 'Requested to adopt' : 'Inquired to buy'} ${pet.name} (${pet.breed})`,
      value: pet.price
    });
    await saveDb(db);
    return sendJson(res, 201, { inquiry: inq });
  }

  // ---- CLIENT SERVICE BOOKING (STRICT 200 KM RANGE CHECK) ----
  if (method === 'POST' && pathname === '/api/bookings') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const body = await readBody(req);
    const service = db.services.find(s => s.id === body.serviceId);
    if (!service) return sendJson(res, 404, { error: 'Selected service was not found.' });

    const city = String(body.city || auth.user.city || '').trim();
    const address = String(body.address || auth.user.address || '').trim();
    const pincode = String(body.pincode || auth.user.pincode || '').replace(/\D/g, '');
    const phone = String(body.phone || auth.user.phone || '').trim();
    const petDetails = String(body.petDetails || '').trim();
    const preferredDate = String(body.preferredDate || '').trim();
    const preferredSlot = String(body.preferredSlot || 'Morning (10 AM – 1 PM)').trim();
    const manualDistance = body.manualDistance !== undefined ? body.manualDistance : null;

    if (!city || !address) return sendJson(res, 400, { error: 'Please provide your city and visit address.' });
    if (pincode.length !== 6) return sendJson(res, 400, { error: 'Please enter a valid 6-digit Indian PIN code.' });
    if (!preferredDate) return sendJson(res, 400, { error: 'Please pick a preferred appointment date.' });

    const eligibility = checkServiceEligibility(city, db.settings, manualDistance);
    if (!eligibility.eligible) {
      return sendJson(res, 400, {
        error: eligibility.message,
        eligibility
      });
    }

    const booking = {
      id: `SRV-${301 + db.bookings.length}`,
      userId: auth.user.id,
      clientName: auth.user.name,
      clientPhone: phone,
      clientCity: eligibility.city || city,
      clientState: eligibility.state || 'India',
      address,
      pincode,
      serviceId: service.id,
      serviceName: service.name,
      price: service.price,
      petDetails,
      preferredDate,
      preferredSlot,
      distanceKm: eligibility.distanceKm,
      status: 'pending',
      createdAt: nowIso()
    };
    db.bookings.unshift(booking);
    logActivity(db, {
      userId: auth.user.id,
      clientName: auth.user.name,
      city: booking.clientCity,
      type: 'booking',
      summary: `Booked ${service.name} (${booking.distanceKm} km away)`,
      value: service.price
    });
    await saveDb(db);
    return sendJson(res, 201, { booking, eligibility });
  }

  // ---- CLIENT ACCOUNT DATA ----
  if (method === 'GET' && pathname === '/api/my-account') {
    const auth = requireAuth(req, res, db);
    if (!auth) return;
    const uid = auth.user.id;
    return sendJson(res, 200, {
      user: sanitizeUser(auth.user),
      cart: enrichCart(uid, db),
      orders: db.orders.filter(o => o.userId === uid),
      inquiries: db.inquiries.filter(i => i.userId === uid),
      bookings: db.bookings.filter(b => b.userId === uid)
    });
  }

  // ================= ADMIN API =================
  if (pathname.startsWith('/api/admin/')) {
    const auth = requireAdmin(req, res, db);
    if (!auth) return;

    // Overview snapshot
    if (method === 'GET' && pathname === '/api/admin/overview') {
      const clients = db.users
        .filter(u => u.role === 'client')
        .map(u => {
          const safe = sanitizeUser(u);
          const cart = enrichCart(u.id, db);
          const userOrders = db.orders.filter(o => o.userId === u.id);
          const userInqs = db.inquiries.filter(i => i.userId === u.id);
          const userBookings = db.bookings.filter(b => b.userId === u.id);
          return {
            ...safe,
            ordersCount: userOrders.length,
            totalSpent: userOrders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0),
            inquiriesCount: userInqs.length,
            bookingsCount: userBookings.length,
            cartItemCount: cart.items.reduce((s, x) => s + x.qty, 0),
            cartTotal: cart.subtotal
          };
        });

      const activeCarts = Object.keys(db.carts)
        .map(uid => {
          const u = db.users.find(x => x.id === uid);
          const cart = enrichCart(uid, db);
          if (!u || !cart.items.length) return null;
          return {
            ...cart,
            clientName: u.name,
            clientPhone: u.phone,
            clientEmail: u.email,
            clientCity: u.city
          };
        })
        .filter(Boolean)
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

      const revenueOrders = db.orders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
      const revenueBookings = db.bookings.filter(b => b.status === 'confirmed' || b.status === 'completed').reduce((s, b) => s + b.price, 0);

      if (!Array.isArray(db.messages)) db.messages = [];
      return sendJson(res, 200, {
        settings: db.settings,
        paymentConfig: getPaymentConfig(db.settings),
        storageMode: getStorageMode(),
        stats: {
          totalClients: clients.length,
          totalPets: db.pets.length,
          availablePets: db.pets.filter(p => p.status === 'available').length,
          totalAccessories: db.accessories.length,
          totalServices: db.services.length,
          activeCartsCount: activeCarts.length,
          activeCartsValue: activeCarts.reduce((s, c) => s + c.subtotal, 0),
          pendingOrders: db.orders.filter(o => o.status === 'pending').length,
          totalOrders: db.orders.length,
          pendingInquiries: db.inquiries.filter(i => i.status === 'pending').length,
          pendingBookings: db.bookings.filter(b => b.status === 'pending').length,
          pendingMessages: db.messages.filter(m => m.status === 'new').length,
          totalRevenue: revenueOrders + revenueBookings
        },
        pets: db.pets,
        accessories: db.accessories,
        services: db.services,
        orders: db.orders,
        inquiries: db.inquiries,
        bookings: db.bookings,
        messages: db.messages,
        activeCarts,
        clients,
        activities: db.activities.slice(0, 80),
        cities: INDIAN_CITIES
      });
    }

    // Upload image
    if (method === 'POST' && pathname === '/api/admin/upload') {
      const body = await readBody(req);
      const dataUrl = String(body.dataUrl || '');
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return sendJson(res, 400, { error: 'Please upload a valid PNG, JPG, or WEBP image.' });
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buf = Buffer.from(match[2], 'base64');
      if (buf.length > 4 * 1024 * 1024) {
        return sendJson(res, 400, { error: 'Image must be smaller than 4 MB.' });
      }
      if (IS_VERCEL && isCloudDbEnabled() && buf.length <= 1.2 * 1024 * 1024) {
        return sendJson(res, 201, { url: dataUrl });
      }
      if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      const filename = `up_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, filename), buf);
      return sendJson(res, 201, { url: `/images/uploads/${filename}` });
    }

    // ---- PETS CRUD ----
    if (method === 'POST' && pathname === '/api/admin/pets') {
      const b = await readBody(req);
      if (!b.name || !b.breed) return sendJson(res, 400, { error: 'Pet name and breed are required.' });
      if (!isValidPrice(b.price ?? 0)) return sendJson(res, 400, { error: 'Enter a valid non-negative price.' });
      if (!isValidImagePath(b.image)) return sendJson(res, 400, { error: 'Invalid image URL.' });
      const listingType = b.listingType === 'buy' ? 'buy' : 'adopt';
      const pet = {
        id: genId('pet'),
        name: String(b.name).trim(),
        species: String(b.species || 'Dog').trim(),
        breed: String(b.breed).trim(),
        listingType,
        price: listingType === 'adopt' ? Number(b.price || 0) : Number(b.price || 0),
        age: String(b.age || '').trim(),
        gender: String(b.gender || 'Male').trim(),
        city: String(b.city || db.settings.clinicCity).trim(),
        vaccinated: Boolean(b.vaccinated),
        sterilized: Boolean(b.sterilized),
        kciRegistered: Boolean(b.kciRegistered),
        status: ['available', 'reserved', 'adopted', 'sold'].includes(b.status) ? b.status : 'available',
        image: b.image ? String(b.image).trim() : '/images/pet-bruno.jpg',
        description: String(b.description || '').trim(),
        createdAt: nowIso()
      };
      db.pets.unshift(pet);
      logActivity(db, {
        userId: auth.user.id,
        clientName: auth.user.name,
        city: pet.city,
        type: 'admin',
        summary: `Added pet: ${pet.name} (${pet.breed}) — ₹${pet.price}`,
        value: pet.price
      });
      await saveDb(db);
      return sendJson(res, 201, { pet });
    }

    const petMatch = pathname.match(/^\/api\/admin\/pets\/([^/]+)$/);
    if (petMatch) {
      const pid = decodeURIComponent(petMatch[1]);
      const idx = db.pets.findIndex(p => p.id === pid);
      if (idx === -1) return sendJson(res, 404, { error: 'Pet not found.' });
      if (method === 'PATCH') {
        const b = await readBody(req);
        const p = db.pets[idx];
        if (b.name !== undefined) p.name = String(b.name).trim();
        if (b.species !== undefined) p.species = String(b.species).trim();
        if (b.breed !== undefined) p.breed = String(b.breed).trim();
        if (b.listingType !== undefined) p.listingType = b.listingType === 'buy' ? 'buy' : 'adopt';
        if (b.price !== undefined) {
          if (!isValidPrice(b.price)) return sendJson(res, 400, { error: 'Invalid price.' });
          p.price = Number(b.price);
        }
        if (b.age !== undefined) p.age = String(b.age).trim();
        if (b.gender !== undefined) p.gender = String(b.gender).trim();
        if (b.city !== undefined) p.city = String(b.city).trim();
        if (b.vaccinated !== undefined) p.vaccinated = Boolean(b.vaccinated);
        if (b.sterilized !== undefined) p.sterilized = Boolean(b.sterilized);
        if (b.kciRegistered !== undefined) p.kciRegistered = Boolean(b.kciRegistered);
        if (b.status && ['available', 'reserved', 'adopted', 'sold'].includes(b.status)) p.status = b.status;
        if (b.image !== undefined && isValidImagePath(b.image)) p.image = String(b.image).trim() || p.image;
        if (b.description !== undefined) p.description = String(b.description).trim();
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: p.city,
          type: 'admin',
          summary: `Updated pet: ${p.name} (₹${p.price}, ${p.status})`,
          value: p.price
        });
        await saveDb(db);
        return sendJson(res, 200, { pet: p });
      }
      if (method === 'DELETE') {
        const [removed] = db.pets.splice(idx, 1);
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: removed.city,
          type: 'admin',
          summary: `Deleted pet listing: ${removed.name}`,
          value: 0
        });
        await saveDb(db);
        return sendJson(res, 200, { ok: true });
      }
    }

    // ---- ACCESSORIES CRUD ----
    if (method === 'POST' && pathname === '/api/admin/accessories') {
      const b = await readBody(req);
      if (!b.name) return sendJson(res, 400, { error: 'Accessory name is required.' });
      if (!isValidPrice(b.price)) return sendJson(res, 400, { error: 'Enter a valid price.' });
      if (!isValidImagePath(b.image)) return sendJson(res, 400, { error: 'Invalid image URL.' });
      const acc = {
        id: genId('acc'),
        name: String(b.name).trim(),
        category: String(b.category || 'Essentials').trim(),
        subtitle: String(b.subtitle || '').trim(),
        price: Number(b.price),
        stock: Math.max(0, parseInt(b.stock, 10) || 0),
        image: b.image ? String(b.image).trim() : '/images/acc-bed.jpg',
        description: String(b.description || '').trim(),
        createdAt: nowIso()
      };
      db.accessories.unshift(acc);
      logActivity(db, {
        userId: auth.user.id,
        clientName: auth.user.name,
        city: db.settings.clinicCity,
        type: 'admin',
        summary: `Added accessory: ${acc.name} — ₹${acc.price}`,
        value: acc.price
      });
      await saveDb(db);
      return sendJson(res, 201, { accessory: acc });
    }

    const accMatch = pathname.match(/^\/api\/admin\/accessories\/([^/]+)$/);
    if (accMatch) {
      const aid = decodeURIComponent(accMatch[1]);
      const idx = db.accessories.findIndex(a => a.id === aid);
      if (idx === -1) return sendJson(res, 404, { error: 'Accessory not found.' });
      if (method === 'PATCH') {
        const b = await readBody(req);
        const a = db.accessories[idx];
        if (b.name !== undefined) a.name = String(b.name).trim();
        if (b.category !== undefined) a.category = String(b.category).trim();
        if (b.subtitle !== undefined) a.subtitle = String(b.subtitle).trim();
        if (b.price !== undefined) {
          if (!isValidPrice(b.price)) return sendJson(res, 400, { error: 'Invalid price.' });
          a.price = Number(b.price);
        }
        if (b.stock !== undefined) a.stock = Math.max(0, parseInt(b.stock, 10) || 0);
        if (b.image !== undefined && isValidImagePath(b.image)) a.image = String(b.image).trim() || a.image;
        if (b.description !== undefined) a.description = String(b.description).trim();
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: db.settings.clinicCity,
          type: 'admin',
          summary: `Updated accessory: ${a.name} (₹${a.price}, stock ${a.stock})`,
          value: a.price
        });
        await saveDb(db);
        return sendJson(res, 200, { accessory: a });
      }
      if (method === 'DELETE') {
        const [removed] = db.accessories.splice(idx, 1);
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: db.settings.clinicCity,
          type: 'admin',
          summary: `Deleted accessory: ${removed.name}`,
          value: 0
        });
        await saveDb(db);
        return sendJson(res, 200, { ok: true });
      }
    }

    // ---- SERVICES CRUD ----
    if (method === 'POST' && pathname === '/api/admin/services') {
      const b = await readBody(req);
      if (!b.name) return sendJson(res, 400, { error: 'Service name is required.' });
      if (!isValidPrice(b.price)) return sendJson(res, 400, { error: 'Enter a valid price.' });
      if (!isValidImagePath(b.image)) return sendJson(res, 400, { error: 'Invalid image URL.' });
      const srv = {
        id: genId('srv'),
        name: String(b.name).trim(),
        category: String(b.category || 'Veterinary').trim(),
        price: Number(b.price),
        duration: String(b.duration || '30 mins').trim(),
        homeVisit: b.homeVisit !== undefined ? Boolean(b.homeVisit) : true,
        image: b.image ? String(b.image).trim() : '/images/hero-vet.jpg',
        description: String(b.description || '').trim(),
        createdAt: nowIso()
      };
      db.services.unshift(srv);
      logActivity(db, {
        userId: auth.user.id,
        clientName: auth.user.name,
        city: db.settings.clinicCity,
        type: 'admin',
        summary: `Added service: ${srv.name} — ₹${srv.price}`,
        value: srv.price
      });
      await saveDb(db);
      return sendJson(res, 201, { service: srv });
    }

    const srvMatch = pathname.match(/^\/api\/admin\/services\/([^/]+)$/);
    if (srvMatch) {
      const sid = decodeURIComponent(srvMatch[1]);
      const idx = db.services.findIndex(s => s.id === sid);
      if (idx === -1) return sendJson(res, 404, { error: 'Service not found.' });
      if (method === 'PATCH') {
        const b = await readBody(req);
        const s = db.services[idx];
        if (b.name !== undefined) s.name = String(b.name).trim();
        if (b.category !== undefined) s.category = String(b.category).trim();
        if (b.price !== undefined) {
          if (!isValidPrice(b.price)) return sendJson(res, 400, { error: 'Invalid price.' });
          s.price = Number(b.price);
        }
        if (b.duration !== undefined) s.duration = String(b.duration).trim();
        if (b.homeVisit !== undefined) s.homeVisit = Boolean(b.homeVisit);
        if (b.image !== undefined && isValidImagePath(b.image)) s.image = String(b.image).trim() || s.image;
        if (b.description !== undefined) s.description = String(b.description).trim();
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: db.settings.clinicCity,
          type: 'admin',
          summary: `Updated service: ${s.name} (₹${s.price})`,
          value: s.price
        });
        await saveDb(db);
        return sendJson(res, 200, { service: s });
      }
      if (method === 'DELETE') {
        const [removed] = db.services.splice(idx, 1);
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: db.settings.clinicCity,
          type: 'admin',
          summary: `Deleted service: ${removed.name}`,
          value: 0
        });
        await saveDb(db);
        return sendJson(res, 200, { ok: true });
      }
    }

    // ---- ORDER STATUS & PAYMENT STATUS ----
    const ordMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)$/);
    if (ordMatch && method === 'PATCH') {
      const ord = db.orders.find(o => o.id === decodeURIComponent(ordMatch[1]));
      if (!ord) return sendJson(res, 404, { error: 'Order not found.' });
      const b = await readBody(req);
      let changed = [];
      if (['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled'].includes(b.status)) {
        ord.status = b.status;
        changed.push(`status → ${ord.status}`);
      }
      if (['unpaid', 'verification_pending', 'paid', 'refunded'].includes(b.paymentStatus)) {
        ord.paymentStatus = b.paymentStatus;
        changed.push(`payment → ${ord.paymentStatus}`);
      }
      if (changed.length) {
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: ord.city,
          type: 'admin',
          summary: `Order ${ord.id} (${ord.clientName}): ${changed.join(', ')}`,
          value: ord.total
        });
        await saveDb(db);
      }
      return sendJson(res, 200, { order: ord });
    }

    // ---- CONTACT MESSAGES STATUS ----
    const msgMatch = pathname.match(/^\/api\/admin\/messages\/([^/]+)$/);
    if (msgMatch && method === 'PATCH') {
      if (!Array.isArray(db.messages)) db.messages = [];
      const msg = db.messages.find(m => m.id === decodeURIComponent(msgMatch[1]));
      if (!msg) return sendJson(res, 404, { error: 'Message not found.' });
      const b = await readBody(req);
      if (['new', 'replied', 'closed'].includes(b.status)) {
        msg.status = b.status;
        await saveDb(db);
      }
      return sendJson(res, 200, { messageRecord: msg });
    }

    // ---- INQUIRY STATUS ----
    const inqMatch = pathname.match(/^\/api\/admin\/inquiries\/([^/]+)$/);
    if (inqMatch && method === 'PATCH') {
      const inq = db.inquiries.find(i => i.id === decodeURIComponent(inqMatch[1]));
      if (!inq) return sendJson(res, 404, { error: 'Inquiry not found.' });
      const b = await readBody(req);
      if (['pending', 'contacted', 'scheduled', 'approved', 'completed', 'rejected'].includes(b.status)) {
        inq.status = b.status;
        // Optionally mark pet adopted/sold when completed
        if (b.status === 'completed') {
          const pet = db.pets.find(p => p.id === inq.petId);
          if (pet) pet.status = pet.listingType === 'adopt' ? 'adopted' : 'sold';
        }
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: inq.clientCity,
          type: 'admin',
          summary: `Updated inquiry ${inq.id} (${inq.petName}) → ${inq.status}`,
          value: inq.price
        });
        await saveDb(db);
      }
      return sendJson(res, 200, { inquiry: inq });
    }

    // ---- BOOKING STATUS ----
    const bkMatch = pathname.match(/^\/api\/admin\/bookings\/([^/]+)$/);
    if (bkMatch && method === 'PATCH') {
      const bk = db.bookings.find(x => x.id === decodeURIComponent(bkMatch[1]));
      if (!bk) return sendJson(res, 404, { error: 'Booking not found.' });
      const b = await readBody(req);
      if (['pending', 'confirmed', 'completed', 'cancelled'].includes(b.status)) {
        bk.status = b.status;
        logActivity(db, {
          userId: auth.user.id,
          clientName: auth.user.name,
          city: bk.clientCity,
          type: 'admin',
          summary: `Updated booking ${bk.id} (${bk.serviceName}) → ${bk.status}`,
          value: bk.price
        });
        await saveDb(db);
      }
      return sendJson(res, 200, { booking: bk });
    }

    // ---- CART REMINDER ----
    const cartMatch = pathname.match(/^\/api\/admin\/carts\/([^/]+)\/reminder$/);
    if (cartMatch && method === 'POST') {
      const uid = decodeURIComponent(cartMatch[1]);
      if (!db.carts[uid]) return sendJson(res, 404, { error: 'Cart not found.' });
      db.carts[uid].reminderSentAt = nowIso();
      const client = db.users.find(u => u.id === uid);
      logActivity(db, {
        userId: auth.user.id,
        clientName: auth.user.name,
        city: client?.city || 'India',
        type: 'admin',
        summary: `Sent care reminder to ${client?.name || 'client'} for active cart`,
        value: enrichCart(uid, db).subtotal
      });
      await saveDb(db);
      return sendJson(res, 200, { ok: true, reminderSentAt: db.carts[uid].reminderSentAt });
    }

    // ---- SETTINGS ----
    if (method === 'PATCH' && pathname === '/api/admin/settings') {
      const b = await readBody(req);
      const s = db.settings;
      const textFields = ['brandName', 'doctorName', 'credentials', 'phone', 'email', 'registrationNo', 'clinicAddress', 'clinicCity', 'clinicState', 'timings', 'experienceYears', 'upiId', 'upiName'];
      for (const f of textFields) {
        if (b[f] !== undefined && String(b[f]).trim() !== '') s[f] = String(b[f]).trim();
      }
      if (b.clinicCity) {
        const matched = findCity(b.clinicCity);
        if (matched && b.clinicLat === undefined) {
          s.clinicLat = matched.lat;
          s.clinicLng = matched.lng;
          s.clinicState = matched.state;
        }
      }
      if (b.clinicLat !== undefined && Number.isFinite(Number(b.clinicLat))) s.clinicLat = Number(b.clinicLat);
      if (b.clinicLng !== undefined && Number.isFinite(Number(b.clinicLng))) s.clinicLng = Number(b.clinicLng);
      if (b.serviceRadiusKm !== undefined && Number(b.serviceRadiusKm) > 0) s.serviceRadiusKm = Math.round(Number(b.serviceRadiusKm));
      if (b.freeShippingThreshold !== undefined && isValidPrice(b.freeShippingThreshold)) s.freeShippingThreshold = Number(b.freeShippingThreshold);
      if (b.standardShippingFee !== undefined && isValidPrice(b.standardShippingFee)) s.standardShippingFee = Number(b.standardShippingFee);
      if (b.petTransportFee !== undefined && isValidPrice(b.petTransportFee)) s.petTransportFee = Number(b.petTransportFee);
      if (b.gstPercent !== undefined && Number.isFinite(Number(b.gstPercent))) {
        s.gstPercent = Math.max(0, Math.min(50, Number(b.gstPercent)));
      }
      if (b.codRoundOffStep !== undefined && Number(b.codRoundOffStep) > 0) {
        s.codRoundOffStep = Math.round(Number(b.codRoundOffStep));
      }
      logActivity(db, {
        userId: auth.user.id,
        clientName: auth.user.name,
        city: s.clinicCity,
        type: 'admin',
        summary: `Updated clinic settings (${s.clinicCity}, ${s.serviceRadiusKm} km service radius)`,
        value: 0
      });
      await saveDb(db);
      return sendJson(res, 200, { settings: s });
    }
  }

  return sendJson(res, 404, {
    error: `API route not found: ${method} ${pathname}`,
    ...(req.__routeDebug ? { debug: req.__routeDebug } : {})
  });
}

function restoreOriginalUrl(req) {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);
  const isEntryPath = parsed.pathname === '/api/index.js' || parsed.pathname === '/api/index';
  if (!isEntryPath) return;

  const cleanParams = new URLSearchParams(parsed.searchParams);
  let targetPath = cleanParams.get('__path');
  cleanParams.delete('__path');

  if (!targetPath && req.query && req.query.__path) {
    targetPath = Array.isArray(req.query.__path) ? req.query.__path[0] : String(req.query.__path);
  }
  if (!targetPath) {
    const candidates = [
      req.headers['x-original-path'],
      req.originalUrl,
      req.headers['x-vercel-original-url'],
      req.headers['x-original-url'],
      req.headers['x-forwarded-uri'],
      req.headers['x-invoke-path'],
      req.headers['x-matched-path']
    ];
    for (const h of candidates) {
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
  if (!targetPath && typeof req.headers['x-now-route-matches'] === 'string') {
    const mParams = new URLSearchParams(req.headers['x-now-route-matches']);
    const match1 = mParams.get('1');
    if (match1) {
      const cleaned = match1.replace(/^\/+/, '');
      targetPath = cleaned.startsWith('api/') ? `/${cleaned}` : `/api/${cleaned}`;
    }
  }
  if (req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      if (k === '__path' || cleanParams.has(k)) continue;
      if (Array.isArray(v)) v.forEach(item => cleanParams.append(k, String(item)));
      else if (v !== undefined) cleanParams.set(k, String(v));
    }
  }
  if (targetPath) {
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
    req.__routeDebug = {
      rawUrl,
      queryKeys: req.query ? Object.keys(req.query) : [],
      matchedPath: req.headers['x-matched-path'] || null,
      routeMatches: req.headers['x-now-route-matches'] || null,
      hasOriginalPathHeader: Boolean(req.headers['x-original-path'])
    };
  }
}

async function requestHandler(req, res) {
  try {
    restoreOriginalUrl(req);
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (urlObj.pathname.startsWith('/api/')) {
      await handleApi(req, res, urlObj);
    } else if (IS_VERCEL && urlObj.pathname.startsWith('/images/uploads/')) {
      const fileName = path.basename(urlObj.pathname);
      const fullPath = path.join(UPLOAD_DIR, fileName);
      if (fs.existsSync(fullPath)) {
        const ext = path.extname(fileName).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        fs.createReadStream(fullPath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
    } else {
      serveStatic(req, res, urlObj.pathname);
    }
  } catch (err) {
    console.error('Server error:', err);
    sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
}

// Local / traditional server boot
if (require.main === module) {
  readDb();
  const server = http.createServer(requestHandler);
  server.listen(PORT, () => {
    console.log(`\n  🐾 PetShopAP — Dr. Ashok Panwar (+91 9837282800)`);
    console.log(`  Storefront : http://localhost:${PORT}/`);
    console.log(`  Login Page : http://localhost:${PORT}/login`);
    console.log(`  Admin Login: http://localhost:${PORT}/admin-login`);
    console.log(`  Client Hub : http://localhost:${PORT}/account`);
    console.log(`  Admin Panel: http://localhost:${PORT}/admin\n`);
  });
}

module.exports = requestHandler;
