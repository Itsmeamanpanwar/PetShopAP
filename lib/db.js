const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? '/tmp/petshopap-data' : path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'store.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const key = Buffer.from(keyHex, 'hex');
  if (derived.length !== key.length) return false;
  return crypto.timingSafeEqual(derived, key);
}

function genId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function nowIso() {
  return new Date().toISOString();
}

function createSeedData() {
  const t = (minsAgo) => new Date(Date.now() - minsAgo * 60 * 1000).toISOString();

  const adminId = 'usr_admin_ashok';
  const c1 = 'usr_client_ananya';
  const c2 = 'usr_client_rohan';
  const c3 = 'usr_client_meera';
  const c4 = 'usr_client_karthik';
  const c5 = 'usr_client_sneha';

  return {
    settings: {
      brandName: 'PetShopAP',
      doctorName: 'Dr. Ashok Panwar',
      credentials: 'BVSc & AH • Veterinary Physician & Surgeon',
      phone: '+91 9837282800',
      email: 'dr.ashokpanwar@petshopap.in',
      registrationNo: 'VCI Registered Clinic',
      clinicAddress: 'Configure your clinic address in Admin Settings',
      clinicCity: 'New Delhi',
      clinicState: 'Delhi',
      clinicLat: 28.6139,
      clinicLng: 77.2090,
      timings: 'Mon–Sat: 9:30 AM – 7:30 PM IST • Emergency On Call',
      serviceRadiusKm: 200,
      freeShippingThreshold: 1499,
      standardShippingFee: 149,
      petTransportFee: 1200,
      experienceYears: '30+',
      upiId: '9837282800@ybl',
      upiName: 'PetShopAP - Dr. Ashok Panwar',
      gstPercent: 18,
      codRoundOffStep: 50
    },
    users: [
      {
        id: adminId,
        name: 'Dr. Ashok Panwar',
        email: 'admin@petshopap.in',
        phone: '+91 9837282800',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110048',
        address: 'Primary Veterinary Clinic',
        role: 'admin',
        passwordHash: hashPassword('panwar2026'),
        createdAt: t(12000),
        lastActiveAt: t(5)
      },
      {
        id: c1,
        name: 'Ananya Verma',
        email: 'ananya@example.com',
        phone: '+91 9845011234',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038',
        address: '100 Feet Road, Indiranagar',
        role: 'client',
        passwordHash: hashPassword('client123'),
        createdAt: t(4300),
        lastActiveAt: t(12)
      },
      {
        id: c2,
        name: 'Rohan Mehta',
        email: 'rohan@example.com',
        phone: '+91 9811244510',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110048',
        address: 'B-24, Greater Kailash II',
        role: 'client',
        passwordHash: hashPassword('client123'),
        createdAt: t(3800),
        lastActiveAt: t(28)
      },
      {
        id: c3,
        name: 'Meera Iyer',
        email: 'meera@example.com',
        phone: '+91 9820177890',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
        address: 'Pali Hill, Bandra West',
        role: 'client',
        passwordHash: hashPassword('client123'),
        createdAt: t(2900),
        lastActiveAt: t(35)
      },
      {
        id: c4,
        name: 'Karthik Rao',
        email: 'karthik@example.com',
        phone: '+91 9765422109',
        city: 'Meerut',
        state: 'Uttar Pradesh',
        pincode: '250001',
        address: 'Shastri Nagar, Sector 4',
        role: 'client',
        passwordHash: hashPassword('client123'),
        createdAt: t(2100),
        lastActiveAt: t(95)
      },
      {
        id: c5,
        name: 'Sneha Kapoor',
        email: 'sneha@example.com',
        phone: '+91 9910066321',
        city: 'Dehradun',
        state: 'Uttarakhand',
        pincode: '248001',
        address: 'Rajpur Road, Jakhan',
        role: 'client',
        passwordHash: hashPassword('client123'),
        createdAt: t(1400),
        lastActiveAt: t(180)
      }
    ],
    sessions: [],
    pets: [
      {
        id: 'pet_bruno',
        name: 'Bruno',
        species: 'Dog',
        breed: 'Indian Pariah (Indie)',
        listingType: 'adopt',
        price: 0,
        age: '4 months',
        gender: 'Male',
        city: 'New Delhi',
        vaccinated: true,
        sterilized: true,
        kciRegistered: false,
        status: 'available',
        image: '/images/pet-bruno.jpg',
        description: 'Playful, crate-trained, and cleared by Dr. Ashok Panwar for apartment families. Climate-safe pan-India handover available.',
        createdAt: t(5000)
      },
      {
        id: 'pet_kaju',
        name: 'Kaju',
        species: 'Dog',
        breed: 'Indie Mix',
        listingType: 'adopt',
        price: 0,
        age: '1 year',
        gender: 'Female',
        city: 'Meerut',
        vaccinated: true,
        sterilized: true,
        kciRegistered: false,
        status: 'available',
        image: '/images/pet-kaju.jpg',
        description: 'Calm temperament, spayed, microchipped, and wonderful with children and senior citizens.',
        createdAt: t(4800)
      },
      {
        id: 'pet_clover',
        name: 'Clover',
        species: 'Rabbit',
        breed: 'Holland Lop',
        listingType: 'adopt',
        price: 0,
        age: '6 months',
        gender: 'Female',
        city: 'New Delhi',
        vaccinated: true,
        sterilized: false,
        kciRegistered: false,
        status: 'available',
        image: '/images/pet-rabbit.jpg',
        description: 'Gentle indoor bunny, litter-trained and examined by Dr. Panwar. Ships safely with diet guide across India.',
        createdAt: t(4100)
      },
      {
        id: 'pet_labrador',
        name: 'Max',
        species: 'Dog',
        breed: 'Labrador Retriever',
        listingType: 'buy',
        price: 18500,
        age: '10 weeks',
        gender: 'Male',
        city: 'New Delhi',
        vaccinated: true,
        sterilized: false,
        kciRegistered: true,
        status: 'available',
        image: '/images/pet-labrador.jpg',
        description: 'Cream Labrador Retriever puppy with signed 7-in-1 & deworming booklet. Single-litter ethical family home.',
        createdAt: t(4500)
      },
      {
        id: 'pet_beagle',
        name: 'Milo',
        species: 'Dog',
        breed: 'Tricolour Beagle',
        listingType: 'buy',
        price: 22000,
        age: '12 weeks',
        gender: 'Male',
        city: 'Gurugram',
        vaccinated: true,
        sterilized: false,
        kciRegistered: true,
        status: 'available',
        image: '/images/pet-beagle.jpg',
        description: 'Hip & ear checked by Dr. Ashok Panwar. Includes starter diet plan and climate-controlled pan-India delivery option.',
        createdAt: t(4200)
      },
      {
        id: 'pet_persian',
        name: 'Snowy',
        species: 'Cat',
        breed: 'Persian Kitten',
        listingType: 'buy',
        price: 15000,
        age: '9 weeks',
        gender: 'Female',
        city: 'Noida',
        vaccinated: true,
        sterilized: false,
        kciRegistered: false,
        status: 'available',
        image: '/images/pet-cat.jpg',
        description: 'Soft coat, litter-trained, vet-checked for eyes, ears and respiratory health. Pan-India safe transport available.',
        createdAt: t(3900)
      }
    ],
    accessories: [
      {
        id: 'acc_bed',
        name: 'Orthopaedic Neem Bed',
        category: 'Bedding',
        subtitle: 'Breathable sage cotton • Large',
        price: 2499,
        stock: 18,
        image: '/images/acc-bed.jpg',
        description: 'Vet-recommended joint-support memory foam wrapped in washable neem-infused cotton suited for Indian summers.',
        createdAt: t(6000)
      },
      {
        id: 'acc_collar',
        name: 'Brass & Leather Collar',
        category: 'Walk & Safety',
        subtitle: 'Full-grain espresso leather • Adjustable',
        price: 899,
        stock: 32,
        image: '/images/acc-collar.jpg',
        description: 'Hand-stitched leather collar with rust-proof solid brass buckle and ID tag ring.',
        createdAt: t(5900)
      },
      {
        id: 'acc_kibble',
        name: 'Millet & Chicken Kibble',
        category: 'Nutrition',
        subtitle: 'Vet-formulated • 3 kg pack',
        price: 1250,
        stock: 40,
        image: '/images/acc-kibble.jpg',
        description: 'Gentle grain-balanced daily nutrition formulated for Indian breeds and weather, zero artificial colours.',
        createdAt: t(5800)
      },
      {
        id: 'acc_bowl',
        name: 'Slow-Feeder Ceramic Bowl',
        category: 'Feeding',
        subtitle: 'Lead-free speckled ceramic • 750 ml',
        price: 649,
        stock: 25,
        image: '/images/acc-bowl.jpg',
        description: 'Heavy weighted ceramic bowl with smooth ridges that slows gulping and prevents bloating.',
        createdAt: t(5700)
      },
      {
        id: 'acc_shampoo',
        name: 'Neem & Aloe Herbal Shampoo',
        category: 'Grooming',
        subtitle: 'Anti-tick & soothing • 300 ml',
        price: 549,
        stock: 45,
        image: '/images/acc-shampoo.jpg',
        description: 'Mild pH-balanced herbal cleanser crafted by Dr. Panwar to soothe itchy skin and keep ticks away.',
        createdAt: t(5600)
      },
      {
        id: 'acc_carrier',
        name: 'Ventilated Travel Carrier',
        category: 'Travel',
        subtitle: 'Airline-friendly canvas • Up to 10 kg',
        price: 2199,
        stock: 12,
        image: '/images/acc-carrier.jpg',
        description: 'Breathable structured canvas carrier with leather trim, soft mat, and three-side mesh ventilation.',
        createdAt: t(5500)
      }
    ],
    services: [
      {
        id: 'srv_checkup',
        name: 'Home Vet Health Checkup',
        category: 'Consultation',
        price: 800,
        duration: '40 mins',
        homeVisit: true,
        image: '/images/hero-vet.jpg',
        description: 'Complete physical examination, vitals, ear/eye/coat check and personalised diet guidance by Dr. Ashok Panwar.',
        createdAt: t(5000)
      },
      {
        id: 'srv_vaccine',
        name: '7-in-1 & Anti-Rabies Vaccination',
        category: 'Vaccination',
        price: 1200,
        duration: '30 mins',
        homeVisit: true,
        image: '/images/pet-labrador.jpg',
        description: 'Certified puppy/adult booster shots with signed vaccination booklet and digital reminder schedule.',
        createdAt: t(4900)
      },
      {
        id: 'srv_grooming',
        name: 'Full Grooming & Tick Bath',
        category: 'Grooming',
        price: 1100,
        duration: '75 mins',
        homeVisit: true,
        image: '/images/acc-shampoo.jpg',
        description: 'Herbal neem anti-tick bath, blow-dry, nail trim, paw balm, ear cleaning and coat brushing.',
        createdAt: t(4800)
      },
      {
        id: 'srv_deworm',
        name: 'Deworming & Parasite Shield',
        category: 'Preventive Care',
        price: 499,
        duration: '20 mins',
        homeVisit: true,
        image: '/images/pet-kaju.jpg',
        description: 'Weight-accurate deworming protocol plus flea/tick spot-on protection suited for monsoon & summer.',
        createdAt: t(4700)
      },
      {
        id: 'srv_dental',
        name: 'Dental & Senior Pet Care Visit',
        category: 'Specialist Care',
        price: 1500,
        duration: '45 mins',
        homeVisit: true,
        image: '/images/pet-cat.jpg',
        description: 'Oral plaque exam, arthritis/mobility screening, blood sample guidance and tailored senior care plan.',
        createdAt: t(4600)
      },
      {
        id: 'srv_emergency',
        name: 'Urgent Injury & First Aid Visit',
        category: 'Emergency',
        price: 1800,
        duration: 'Priority',
        homeVisit: true,
        image: '/images/pet-beagle.jpg',
        description: 'Priority wound dressing, fever stabilisation and acute care assessment within 200 km. Call +91 9837282800 directly for emergencies.',
        createdAt: t(4500)
      }
    ],
    // Live client carts keyed by userId
    carts: {
      [c3]: {
        userId: c3,
        updatedAt: t(35),
        reminderSentAt: null,
        items: [
          { accessoryId: 'acc_bed', name: 'Orthopaedic Neem Bed', price: 2499, qty: 1, image: '/images/acc-bed.jpg' },
          { accessoryId: 'acc_collar', name: 'Brass & Leather Collar', price: 899, qty: 1, image: '/images/acc-collar.jpg' }
        ]
      },
      [c2]: {
        userId: c2,
        updatedAt: t(140),
        reminderSentAt: null,
        items: [
          { accessoryId: 'acc_shampoo', name: 'Neem & Aloe Herbal Shampoo', price: 549, qty: 2, image: '/images/acc-shampoo.jpg' },
          { accessoryId: 'acc_carrier', name: 'Ventilated Travel Carrier', price: 2199, qty: 1, image: '/images/acc-carrier.jpg' }
        ]
      }
    },
    orders: [
      {
        id: 'ORD-1001',
        userId: c5,
        clientName: 'Sneha Kapoor',
        clientPhone: '+91 9910066321',
        items: [
          { accessoryId: 'acc_kibble', name: 'Millet & Chicken Kibble', price: 1250, qty: 1 },
          { accessoryId: 'acc_bowl', name: 'Slow-Feeder Ceramic Bowl', price: 649, qty: 1 }
        ],
        subtotal: 1899,
        shippingFee: 0,
        total: 1899,
        city: 'Dehradun',
        state: 'Uttarakhand',
        pincode: '248001',
        address: 'Rajpur Road, Jakhan',
        paymentMethod: 'COD / UPI on Delivery',
        paymentStatus: 'unpaid',
        paymentRef: '',
        status: 'confirmed',
        deliveryScope: 'Pan-India Accessory Delivery',
        createdAt: t(180)
      },
      {
        id: 'ORD-1002',
        userId: c1,
        clientName: 'Ananya Verma',
        clientPhone: '+91 9845011234',
        items: [
          { accessoryId: 'acc_collar', name: 'Brass & Leather Collar', price: 899, qty: 1 },
          { accessoryId: 'acc_bowl', name: 'Slow-Feeder Ceramic Bowl', price: 649, qty: 1 }
        ],
        subtotal: 1548,
        shippingFee: 0,
        total: 1548,
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038',
        address: '100 Feet Road, Indiranagar',
        paymentMethod: 'UPI Pre-Booking',
        paymentStatus: 'paid',
        paymentRef: 'UTR634912884012',
        status: 'dispatched',
        deliveryScope: 'Pan-India Accessory Delivery',
        createdAt: t(1100)
      }
    ],
    inquiries: [
      {
        id: 'INQ-201',
        userId: c1,
        clientName: 'Ananya Verma',
        clientPhone: '+91 9845011234',
        clientCity: 'Bengaluru',
        pincode: '560038',
        petId: 'pet_bruno',
        petName: 'Bruno',
        petBreed: 'Indian Pariah (Indie)',
        listingType: 'adopt',
        price: 0,
        deliveryType: 'Pan-India Safe Handover',
        notes: 'First-time pet parent in Indiranagar. Would love a video call with Dr. Panwar before arranging transport.',
        status: 'pending',
        createdAt: t(12)
      },
      {
        id: 'INQ-202',
        userId: c2,
        clientName: 'Rohan Mehta',
        clientPhone: '+91 9811244510',
        clientCity: 'New Delhi',
        pincode: '110048',
        petId: 'pet_labrador',
        petName: 'Max',
        petBreed: 'Labrador Retriever',
        listingType: 'buy',
        price: 18500,
        deliveryType: 'Clinic Pickup / City Handover',
        notes: 'Would like to visit clinic this Saturday morning to meet Max and review vaccination booklet.',
        status: 'scheduled',
        createdAt: t(65)
      }
    ],
    bookings: [
      {
        id: 'SRV-301',
        userId: c4,
        clientName: 'Karthik Rao',
        clientPhone: '+91 9765422109',
        clientCity: 'Meerut',
        clientState: 'Uttar Pradesh',
        address: 'Shastri Nagar, Sector 4, Meerut',
        pincode: '250001',
        serviceId: 'srv_vaccine',
        serviceName: '7-in-1 & Anti-Rabies Vaccination',
        price: 1200,
        petDetails: 'Indie mix dog, 1 year old, healthy',
        preferredDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        preferredSlot: 'Morning (10 AM – 1 PM)',
        distanceKm: 78,
        status: 'pending',
        createdAt: t(95)
      },
      {
        id: 'SRV-302',
        userId: c2,
        clientName: 'Rohan Mehta',
        clientPhone: '+91 9811244510',
        clientCity: 'New Delhi',
        clientState: 'Delhi',
        address: 'B-24, Greater Kailash II',
        pincode: '110048',
        serviceId: 'srv_checkup',
        serviceName: 'Home Vet Health Checkup',
        price: 800,
        petDetails: 'Golden Retriever, 3 years old, annual wellness check',
        preferredDate: new Date(Date.now() + 1 * 86400000).toISOString().slice(0, 10),
        preferredSlot: 'Afternoon (2 PM – 5 PM)',
        distanceKm: 8,
        status: 'confirmed',
        createdAt: t(210)
      }
    ],
    activities: [
      {
        id: 'act_1',
        userId: c1,
        clientName: 'Ananya Verma',
        city: 'Bengaluru',
        type: 'inquiry',
        summary: 'Requested to adopt Bruno (Indian Pariah Indie)',
        value: 0,
        createdAt: t(12)
      },
      {
        id: 'act_2',
        userId: c3,
        clientName: 'Meera Iyer',
        city: 'Mumbai',
        type: 'cart',
        summary: 'Updated cart: Orthopaedic Neem Bed + Brass Collar',
        value: 3398,
        createdAt: t(35)
      },
      {
        id: 'act_3',
        userId: c2,
        clientName: 'Rohan Mehta',
        city: 'New Delhi',
        type: 'inquiry',
        summary: 'Inquired to buy Max (Labrador Retriever, KCI)',
        value: 18500,
        createdAt: t(65)
      },
      {
        id: 'act_4',
        userId: c4,
        clientName: 'Karthik Rao',
        city: 'Meerut',
        type: 'booking',
        summary: 'Booked 7-in-1 & Anti-Rabies Vaccination (78 km away)',
        value: 1200,
        createdAt: t(95)
      },
      {
        id: 'act_5',
        userId: c2,
        clientName: 'Rohan Mehta',
        city: 'New Delhi',
        type: 'cart',
        summary: 'Added 2× Neem Shampoo + Travel Carrier to cart',
        value: 3297,
        createdAt: t(140)
      },
      {
        id: 'act_6',
        userId: c5,
        clientName: 'Sneha Kapoor',
        city: 'Dehradun',
        type: 'order',
        summary: 'Placed pan-India order ORD-1001 (Kibble + Slow-Feeder Bowl)',
        value: 1899,
        createdAt: t(180)
      }
    ],
    messages: [
      {
        id: 'MSG-101',
        name: 'Vikram Joshi',
        phone: '+91 9818012345',
        email: 'vikram@example.com',
        topic: 'Veterinary Service (200 km)',
        message: 'Hi Dr. Panwar, do you visit Noida Sector 62 for a senior Labrador annual checkup and vaccination?',
        status: 'new',
        createdAt: t(48)
      }
    ]
  };
}

let cachedDb = null;

function getRedisConfig() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').replace(/\/+$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (!url || !token) return null;
  return { url, token, key: process.env.PETSHOPAP_DB_KEY || 'petshopap:store' };
}

function isCloudDbEnabled() {
  return Boolean(getRedisConfig());
}

function getStorageMode() {
  if (isCloudDbEnabled()) {
    return {
      mode: 'upstash-redis',
      persistent: true,
      label: 'Permanent Cloud DB (Upstash Redis)'
    };
  }
  if (IS_VERCEL) {
    return {
      mode: 'vercel-tmp',
      persistent: false,
      label: 'Temporary (/tmp) — resets when idle! Connect Upstash Redis in Vercel Storage.'
    };
  }
  return {
    mode: 'local-file',
    persistent: true,
    label: 'Local File (data/store.json)'
  };
}

async function redisExec(cmdArray) {
  const cfg = getRedisConfig();
  if (!cfg) throw new Error('Redis is not configured');
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${cfg.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(cmdArray)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw new Error(data.error || `Redis HTTP ${res.status}`);
  }
  return data.result;
}

function readDb() {
  if (cachedDb) return cachedDb;
  try {
    ensureDir();
    if (!fs.existsSync(DB_PATH)) {
      cachedDb = createSeedData();
      writeDb(cachedDb);
      return cachedDb;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    cachedDb = JSON.parse(raw);
    return cachedDb;
  } catch (err) {
    console.warn('DB read fallback to in-memory seed:', err.message);
    if (!cachedDb) cachedDb = createSeedData();
    return cachedDb;
  }
}

function writeDb(db) {
  cachedDb = db;
  try {
    ensureDir();
    const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.warn('DB write skipped (keeping in-memory):', err.message);
  }
}

// Always use loadDb()/saveDb() inside async API handlers so Vercel cloud DB persists across restarts
async function loadDb() {
  if (!isCloudDbEnabled()) {
    return readDb();
  }
  const cfg = getRedisConfig();
  const raw = await redisExec(['GET', cfg.key]);
  if (!raw) {
    const seeded = createSeedData();
    await saveDb(seeded);
    return seeded;
  }
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!Array.isArray(parsed.messages)) parsed.messages = [];
  if (!Array.isArray(parsed.sessions)) parsed.sessions = [];
  cachedDb = parsed;
  return parsed;
}

async function saveDb(db) {
  cachedDb = db;
  if (isCloudDbEnabled()) {
    const cfg = getRedisConfig();
    await redisExec(['SET', cfg.key, JSON.stringify(db)]);
    return;
  }
  writeDb(db);
}

function logActivity(db, { userId, clientName, city, type, summary, value = 0 }) {
  db.activities.unshift({
    id: genId('act'),
    userId: userId || null,
    clientName: clientName || 'Guest',
    city: city || 'India',
    type,
    summary,
    value: Number(value) || 0,
    createdAt: nowIso()
  });
  if (db.activities.length > 250) {
    db.activities = db.activities.slice(0, 250);
  }
  if (userId) {
    const u = db.users.find(x => x.id === userId);
    if (u) u.lastActiveAt = nowIso();
  }
}

function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash, ...safe } = u;
  return safe;
}

module.exports = {
  readDb,
  writeDb,
  loadDb,
  saveDb,
  isCloudDbEnabled,
  getStorageMode,
  genId,
  nowIso,
  hashPassword,
  verifyPassword,
  logActivity,
  sanitizeUser
};
