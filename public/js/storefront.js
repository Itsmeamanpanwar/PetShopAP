// PetShopAP Storefront Logic
const API = window.PanwarAPI;

let state = {
  settings: {},
  pets: [],
  accessories: [],
  services: [],
  cities: [],
  user: null,
  cart: { items: [], subtotal: 0 },
  petFilter: 'all',
  accCategory: 'All',
  guestCartKey: 'petshopap_guest_cart'
};

function getGuestCartItems() {
  try {
    return JSON.parse(localStorage.getItem(state.guestCartKey) || '[]');
  } catch {
    return [];
  }
}

function saveGuestCartItems(items) {
  localStorage.setItem(state.guestCartKey, JSON.stringify(items));
}

function computeLocalCart(rawItems) {
  const items = [];
  for (const row of rawItems) {
    const acc = state.accessories.find(a => a.id === row.accessoryId);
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
  return {
    items,
    subtotal: items.reduce((s, i) => s + i.lineTotal, 0)
  };
}

async function initStorefront() {
  try {
    const data = await API.request('/api/bootstrap');
    state.settings = data.settings || {};
    state.paymentConfig = data.paymentConfig || { razorpayEnabled: false, upiId: '9837282800@ybl', upiName: 'PetShopAP' };
    state.pets = data.pets || [];
    state.accessories = data.accessories || [];
    state.services = data.services || [];
    state.cities = data.cities || [];
    state.user = data.user || null;

    if (state.user) {
      // Merge any guest cart items upon login
      const guest = getGuestCartItems();
      if (guest.length) {
        const merged = [...(data.cart?.items || [])].map(i => ({ accessoryId: i.accessoryId, qty: i.qty }));
        for (const g of guest) {
          const ex = merged.find(m => m.accessoryId === g.accessoryId);
          if (ex) ex.qty += g.qty;
          else merged.push({ accessoryId: g.accessoryId, qty: g.qty });
        }
        const synced = await API.request('/api/cart', { method: 'PUT', body: { items: merged } });
        state.cart = synced;
        localStorage.removeItem(state.guestCartKey);
      } else {
        state.cart = data.cart || { items: [], subtotal: 0 };
      }
    } else {
      state.cart = computeLocalCart(getGuestCartItems());
    }

    applySettingsToDom();
    populateCityDatalist();
    renderNavAuth();
    renderPets();
    renderAccCategories();
    renderAccessories();
    renderServices();
    renderCartBadge();
    setupListeners();
  } catch (err) {
    API.toast(err.message || 'Failed to load store data', 'error');
  }
}

function applySettingsToDom() {
  const s = state.settings;
  const phone = s.phone || '+91 9837282800';
  const radius = s.serviceRadiusKm || 200;
  const freeShip = API.formatINR(s.freeShippingThreshold || 1499);
  const tel = API.telHref(phone);
  const wa = API.whatsappHref(phone, `Hello ${s.doctorName || 'Dr. Ashok Panwar'}, I have a query from PetShopAP.`);

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  const setHref = (id, href) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('href', href);
  };

  setText('top-radius-label', `Within ${radius} km`);
  setText('top-phone-text', phone);
  setHref('top-phone-link', tel);
  setText('nav-brand', s.brandName || 'PetShopAP');
  setText('nav-doctor', s.doctorName || 'Dr. Ashok Panwar');
  setText('hero-doctor-badge', `${s.doctorName || 'Dr. Ashok Panwar'} • BVSc & AH`);
  setText('hero-doctor-name', s.doctorName || 'Dr. Ashok Panwar');
  setText('hero-radius-text', `${radius} km`);
  setText('hero-phone-text', phone);
  setHref('hero-call-link', tel);
  setText('hero-stat-radius', `${radius} km`);
  setText('hero-stat-exp', `${s.experienceYears || '30+'} yrs`);
  setText('hero-card-doc', `${s.doctorName || 'Dr. Ashok Panwar'} — Veterinary Clinic`);
  setText('hero-card-timings', s.timings || 'Mon–Sat: 9:30 AM – 7:30 PM IST');
  setHref('hero-whatsapp-link', wa);
  setText('trust-free-ship', freeShip);
  setText('trust-radius', `${radius} km`);
  setText('trust-clinic-city', s.clinicCity || 'New Delhi');
  setText('checker-radius', `${radius} km`);
  setText('checker-base-city', s.clinicCity || 'New Delhi');
  setText('acc-free-ship', freeShip);
  setText('srv-radius-badge', `${radius} km`);
  setText('srv-base-city', s.clinicCity || 'New Delhi');
  setHref('srv-emergency-call', tel);
  const emEl = document.getElementById('srv-emergency-call');
  if (emEl) {
    emEl.innerHTML = `<span class="material-symbols-outlined text-[18px]">emergency</span><span>Emergency Call: ${API.esc(phone)}</span>`;
  }
  setText('footer-brand', s.brandName || 'PetShopAP');
  setText('footer-doctor', s.doctorName || 'Dr. Ashok Panwar');
  setText('footer-credentials', s.credentials || 'BVSc & AH');
  setText('footer-radius', `${radius} km`);
  setText('footer-phone', phone);
  setHref('footer-call', tel);
  setHref('footer-wa', wa);
  setText('footer-city', `Base City: ${s.clinicCity || 'New Delhi'}, ${s.clinicState || 'India'}`);
  setText('footer-address', s.clinicAddress || '');
  setText('footer-timings', s.timings || '');
}

function populateCityDatalist() {
  const dl = document.getElementById('indian-cities-list');
  if (!dl) return;
  dl.innerHTML = state.cities.map(c => `<option value="${API.esc(c.name)}">${API.esc(c.state)}</option>`).join('');
}

function renderNavAuth() {
  const slot = document.getElementById('nav-auth-slot');
  if (!slot) return;
  if (state.user) {
    const isAdmin = state.user.role === 'admin';
    slot.innerHTML = `
      ${isAdmin ? `
        <a href="/admin" class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:opacity-90">
          <span class="material-symbols-outlined text-[18px]">admin_panel_settings</span>
          <span>Admin</span>
        </a>` : ''}
      <a href="/account" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-primary font-label text-label-md hover:bg-light-surface-container-low">
        <span class="material-symbols-outlined text-[18px]">account_circle</span>
        <span class="max-w-[110px] truncate">${API.esc(state.user.name.split(' ')[0])}</span>
      </a>
    `;
  } else {
    slot.innerHTML = `
      <a href="/login" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-primary font-label text-label-md hover:bg-light-surface-container-low">
        <span class="material-symbols-outlined text-[18px]">person</span>
        <span>Login</span>
      </a>
    `;
  }
}

function renderPets() {
  const grid = document.getElementById('pets-grid');
  if (!grid) return;
  const f = state.petFilter;
  const filtered = state.pets.filter(p => {
    if (f === 'all') return true;
    if (f === 'adopt' || f === 'buy') return p.listingType === f;
    return p.species.toLowerCase() === f.toLowerCase();
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="col-span-full py-10 text-center rounded-xl bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant">No pets match this filter right now. Check back soon or call ${API.esc(state.settings.phone || '+91 9837282800')}.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const isAdopt = p.listingType === 'adopt';
    const isAvailable = p.status === 'available';
    const badges = [];
    if (p.vaccinated) badges.push('Vaccinated');
    if (p.sterilized) badges.push('Sterilized');
    if (p.kciRegistered) badges.push('KCI');

    return `
      <article class="card-lift flex flex-col justify-between rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
        <div>
          <div class="relative">
            <img src="${API.esc(p.image)}" alt="${API.esc(p.name)} — ${API.esc(p.breed)}" class="w-full aspect-[4/3] object-cover bg-light-surface-container-low" />
            <div class="absolute top-3 left-3 flex flex-wrap gap-1.5">
              <span class="px-2.5 py-1 rounded-full text-[11px] font-label font-semibold ${isAdopt ? 'bg-light-secondary-container text-light-on-secondary-container' : 'bg-light-primary text-light-on-primary'}">
                ${isAdopt ? 'Adopt • Free' : 'Buy / Rehome'}
              </span>
              <span class="px-2.5 py-1 rounded-full text-[11px] font-label font-semibold status-${API.esc(p.status)}">${API.statusLabel(p.status)}</span>
            </div>
          </div>
          <div class="p-5 flex flex-col gap-2">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-headline text-headline-sm text-light-on-surface">${API.esc(p.name)} — ${API.esc(p.breed)}</h3>
                <p class="font-body text-body-sm text-light-on-surface-variant">${API.esc(p.species)} • ${API.esc(p.age)} • ${API.esc(p.gender)} • ${API.esc(p.city)}</p>
              </div>
            </div>
            <p class="font-body text-body-sm text-light-on-surface-variant line-clamp-2">${API.esc(p.description)}</p>
            <div class="flex flex-wrap gap-1.5 pt-1">
              ${badges.map(b => `<span class="px-2 py-0.5 rounded-full bg-light-surface-container-low text-light-on-surface-variant text-[11px] font-label">${API.esc(b)}</span>`).join('')}
              <span class="px-2 py-0.5 rounded-full bg-light-surface-variant text-light-on-surface-variant text-[11px] font-label">Pan-India Delivery</span>
            </div>
          </div>
        </div>
        <div class="px-5 pb-5 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
          <span class="font-mono text-mono-md ${isAdopt ? 'text-light-secondary' : 'text-light-on-surface'}">${isAdopt && p.price === 0 ? '₹0 Fee' : API.formatINR(p.price)}</span>
          <button type="button" ${isAvailable ? '' : 'disabled'} onclick="openInquiryModal('${API.esc(p.id)}')" class="px-5 py-2 rounded-full font-label text-label-md transition-colors ${isAvailable ? 'bg-light-primary text-light-on-primary hover:bg-light-primary-container' : 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'}">
            ${isAvailable ? (isAdopt ? `Adopt ${API.esc(p.name)}` : 'Inquire Now') : API.statusLabel(p.status)}
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function renderAccCategories() {
  const wrap = document.getElementById('acc-category-chips');
  if (!wrap) return;
  const cats = ['All', ...new Set(state.accessories.map(a => a.category))];
  wrap.innerHTML = cats.map(cat => {
    const active = cat === state.accCategory;
    return `<button type="button" onclick="setAccCategory('${API.esc(cat)}')" class="px-3.5 py-1.5 rounded-full font-label text-label-sm transition-colors ${active ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'}">${API.esc(cat)}</button>`;
  }).join('');
}

window.setAccCategory = function (cat) {
  state.accCategory = cat;
  renderAccCategories();
  renderAccessories();
};

function renderAccessories() {
  const grid = document.getElementById('accessories-grid');
  if (!grid) return;
  const items = state.accessories.filter(a => state.accCategory === 'All' || a.category === state.accCategory);
  if (!items.length) {
    grid.innerHTML = `<div class="col-span-full py-10 text-center text-light-on-surface-variant">No accessories in this category yet.</div>`;
    return;
  }
  grid.innerHTML = items.map(a => {
    const out = a.stock <= 0;
    return `
      <article class="card-lift flex flex-col justify-between rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
        <div>
          <div class="relative bg-light-surface-container-low">
            <img src="${API.esc(a.image)}" alt="${API.esc(a.name)}" class="w-full aspect-[4/3] object-cover" />
            <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/90 text-light-on-surface text-[11px] font-label border border-light-outline-variant">${API.esc(a.category)}</span>
            ${a.stock > 0 && a.stock <= 5 ? `<span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container text-[11px] font-label">Only ${a.stock} left</span>` : ''}
          </div>
          <div class="p-5 flex flex-col gap-1.5">
            <h3 class="font-headline text-headline-sm text-light-on-surface">${API.esc(a.name)}</h3>
            <p class="font-body text-body-sm text-light-secondary font-medium">${API.esc(a.subtitle)}</p>
            <p class="font-body text-body-sm text-light-on-surface-variant line-clamp-2 mt-0.5">${API.esc(a.description)}</p>
          </div>
        </div>
        <div class="px-5 pb-5 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
          <div>
            <span class="font-mono text-mono-md text-light-on-surface block">${API.formatINR(a.price)}</span>
            <span class="text-[11px] text-light-on-surface-variant">${out ? 'Out of stock' : 'Ships all over India'}</span>
          </div>
          <button type="button" ${out ? 'disabled' : ''} onclick="addToCart('${API.esc(a.id)}', this)" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label text-label-md transition-colors ${out ? 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed' : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'}">
            <span class="material-symbols-outlined text-[16px]">add_shopping_cart</span>
            <span>${out ? 'Sold Out' : 'Add'}</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function renderServices() {
  const grid = document.getElementById('services-grid');
  if (!grid) return;
  const radius = state.settings.serviceRadiusKm || 200;
  grid.innerHTML = state.services.map(s => `
    <article class="card-lift flex flex-col justify-between rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div>
        <div class="relative">
          <img src="${API.esc(s.image)}" alt="${API.esc(s.name)}" class="w-full aspect-[16/10] object-cover bg-light-surface-container-low" />
          <div class="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span class="px-2.5 py-1 rounded-full bg-white/95 text-light-primary text-[11px] font-label border border-light-outline-variant">${API.esc(s.category)}</span>
            ${s.homeVisit ? `<span class="px-2.5 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container text-[11px] font-label">Home Visit • ≤${radius} km</span>` : ''}
          </div>
        </div>
        <div class="p-5 flex flex-col gap-1.5">
          <h3 class="font-headline text-headline-sm text-light-on-surface">${API.esc(s.name)}</h3>
          <p class="font-label text-label-sm text-light-on-surface-variant inline-flex items-center gap-1">
            <span class="material-symbols-outlined text-[15px]">schedule</span>
            <span>${API.esc(s.duration)}</span>
          </p>
          <p class="font-body text-body-sm text-light-on-surface-variant mt-1">${API.esc(s.description)}</p>
        </div>
      </div>
      <div class="px-5 pb-5 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
        <span class="font-mono text-mono-md text-light-on-surface">${API.formatINR(s.price)}</span>
        <button type="button" onclick="openBookingModal('${API.esc(s.id)}')" class="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-light-secondary text-white font-label text-label-md hover:opacity-90">
          <span class="material-symbols-outlined text-[16px]">event</span>
          <span>Book Visit</span>
        </button>
      </div>
    </article>
  `).join('');
}

function renderCartBadge() {
  const count = (state.cart.items || []).reduce((s, x) => s + x.qty, 0);
  const badge = document.getElementById('cart-badge');
  if (badge) badge.textContent = String(count);
}

function renderCartDrawer() {
  const list = document.getElementById('cart-items-list');
  const footer = document.getElementById('cart-footer');
  if (!list) return;
  const items = state.cart.items || [];
  if (!items.length) {
    list.innerHTML = `
      <div class="flex-1 flex flex-col items-center justify-center text-center py-14 gap-3 text-light-on-surface-variant">
        <span class="material-symbols-outlined text-[42px] opacity-50">shopping_bag</span>
        <p class="font-headline text-headline-sm text-light-on-surface">Your bag is empty</p>
        <p class="font-body text-body-sm max-w-xs">Add vet-approved food, beds, grooming supplies or travel carriers for pan-India delivery.</p>
      </div>`;
    footer.setAttribute('hidden', '');
    return;
  }
  footer.removeAttribute('hidden');
  list.innerHTML = items.map(it => `
    <div class="flex items-center gap-3 p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant">
      <img src="${API.esc(it.image)}" alt="${API.esc(it.name)}" class="w-16 h-16 rounded-lg object-cover shrink-0 bg-white" />
      <div class="flex-1 min-w-0">
        <p class="font-label text-label-md text-light-on-surface truncate">${API.esc(it.name)}</p>
        <p class="font-mono text-mono-sm text-light-on-surface-variant">${API.formatINR(it.price)} each</p>
        <div class="flex items-center gap-2 mt-2">
          <button type="button" onclick="updateCartQty('${API.esc(it.accessoryId)}', -1)" class="w-7 h-7 rounded-full bg-white border border-light-outline-variant text-light-primary font-bold">−</button>
          <span class="font-mono text-body-sm w-5 text-center">${it.qty}</span>
          <button type="button" onclick="updateCartQty('${API.esc(it.accessoryId)}', 1)" class="w-7 h-7 rounded-full bg-white border border-light-outline-variant text-light-primary font-bold">+</button>
          <button type="button" onclick="updateCartQty('${API.esc(it.accessoryId)}', -999)" class="ml-auto text-light-error text-label-sm hover:underline">Remove</button>
        </div>
      </div>
    </div>
  `).join('');

  const subtotal = state.cart.subtotal || 0;
  const freeThreshold = Number(state.settings.freeShippingThreshold) || 1499;
  const shipping = subtotal >= freeThreshold ? 0 : (Number(state.settings.standardShippingFee) || 149);
  document.getElementById('cart-subtotal').textContent = API.formatINR(subtotal);
  document.getElementById('cart-shipping').textContent = shipping === 0 ? 'FREE' : API.formatINR(shipping);
  document.getElementById('cart-total').textContent = API.formatINR(subtotal + shipping);
  const coTotal = document.getElementById('co-total-display');
  if (coTotal) coTotal.textContent = API.formatINR(subtotal + shipping);
}

async function persistCart(rawItems) {
  if (state.user) {
    const synced = await API.request('/api/cart', { method: 'PUT', body: { items: rawItems } });
    state.cart = synced;
  } else {
    const cleaned = rawItems.filter(x => x.qty > 0);
    saveGuestCartItems(cleaned);
    state.cart = computeLocalCart(cleaned);
  }
  renderCartBadge();
  renderCartDrawer();
}

window.addToCart = async function (accessoryId, btn) {
  const acc = state.accessories.find(a => a.id === accessoryId);
  if (!acc || acc.stock <= 0) return;
  const current = (state.cart.items || []).map(i => ({ accessoryId: i.accessoryId, qty: i.qty }));
  const ex = current.find(x => x.accessoryId === accessoryId);
  if (ex) {
    if (ex.qty >= acc.stock) {
      return API.toast(`Only ${acc.stock} available in stock.`, 'error');
    }
    ex.qty += 1;
  } else {
    current.push({ accessoryId, qty: 1 });
  }
  try {
    await persistCart(current);
    API.toast(`${acc.name} added to bag`, 'success');
    if (btn) {
      const span = btn.querySelector('span:last-child');
      if (span) {
        const old = span.textContent;
        span.textContent = 'Added!';
        setTimeout(() => { span.textContent = old; }, 900);
      }
    }
  } catch (err) {
    API.toast(err.message, 'error');
  }
};

window.updateCartQty = async function (accessoryId, delta) {
  const current = (state.cart.items || []).map(i => ({ accessoryId: i.accessoryId, qty: i.qty }));
  const ex = current.find(x => x.accessoryId === accessoryId);
  if (!ex) return;
  const nextQty = ex.qty + delta;
  if (nextQty <= 0) {
    const idx = current.findIndex(x => x.accessoryId === accessoryId);
    current.splice(idx, 1);
  } else {
    const acc = state.accessories.find(a => a.id === accessoryId);
    if (acc && nextQty > acc.stock) return API.toast(`Only ${acc.stock} left in stock.`, 'error');
    ex.qty = nextQty;
  }
  await persistCart(current);
};

window.openCartDrawer = function () {
  renderCartDrawer();
  document.getElementById('cart-drawer-backdrop').removeAttribute('hidden');
};

window.closeCartDrawer = function () {
  document.getElementById('cart-drawer-backdrop').setAttribute('hidden', '');
};

window.closeModal = function (id) {
  const el = document.getElementById(id);
  if (el) el.setAttribute('hidden', '');
};

function requireLoginOrRedirect(actionLabel) {
  if (!state.user) {
    API.toast(`Please log in to ${actionLabel}.`, 'info');
    setTimeout(() => {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.hash)}`;
    }, 650);
    return false;
  }
  return true;
}

window.openCheckoutModal = function () {
  if (!requireLoginOrRedirect('place your order')) return;
  closeCartDrawer();
  document.getElementById('co-phone').value = state.user.phone || '';
  document.getElementById('co-pincode').value = state.user.pincode || '';
  document.getElementById('co-city').value = state.user.city || '';
  document.getElementById('co-state').value = state.user.state || '';
  document.getElementById('co-address').value = state.user.address || '';
  document.getElementById('co-utr').value = '';
  renderCartDrawer();
  refreshPaymentUi();
  document.getElementById('checkout-modal').removeAttribute('hidden');
};

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function calculateOrderTotals(isCod = false) {
  const subtotal = round2(state.cart.subtotal || 0);
  const freeThreshold = Number(state.settings.freeShippingThreshold) || 1499;
  const shippingFee = subtotal >= freeThreshold ? 0 : round2(Number(state.settings.standardShippingFee) || 149);
  const gstPercent = state.settings.gstPercent !== undefined && Number.isFinite(Number(state.settings.gstPercent))
    ? Math.max(0, Math.min(50, Number(state.settings.gstPercent)))
    : 18;
  const roundStep = Number(state.settings.codRoundOffStep) > 0 ? Number(state.settings.codRoundOffStep) : 50;

  const gstAmount = round2((subtotal + shippingFee) * (gstPercent / 100));
  const beforeCod = round2(subtotal + shippingFee + gstAmount);

  let codCharge = 0;
  let total = beforeCod;
  if (isCod && subtotal > 0) {
    const mod = round2(beforeCod % roundStep);
    const rounded = mod === 0 ? beforeCod + roundStep : Math.ceil(beforeCod / roundStep) * roundStep;
    codCharge = round2(rounded - beforeCod);
    total = rounded;
  }
  return { subtotal, shippingFee, gstPercent, gstAmount, beforeCod, codCharge, roundStep, total };
}

function getPayableTotal() {
  return calculateOrderTotals(getSelectedPayMode() === 'cod').total;
}

function getSelectedPayMode() {
  const r = document.querySelector('input[name="co-pay-mode"]:checked');
  return r ? r.value : 'upi';
}

function refreshPaymentUi() {
  const mode = getSelectedPayMode();
  const cfg = state.paymentConfig || {};
  const totals = calculateOrderTotals(mode === 'cod');
  const total = totals.total;
  const upiId = cfg.upiId || '9837282800@ybl';
  const upiName = cfg.upiName || 'PetShopAP';
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${total}&cu=INR&tn=${encodeURIComponent('PetShopAP Order')}`;

  // Update itemized breakdown in checkout modal
  document.getElementById('co-subtotal-display').textContent = API.formatINR(totals.subtotal);
  document.getElementById('co-shipping-display').textContent = totals.shippingFee === 0 ? 'FREE' : API.formatINR(totals.shippingFee);
  document.getElementById('co-gst-label').textContent = `GST (${totals.gstPercent}%)`;
  document.getElementById('co-gst-display').textContent = API.formatINR(totals.gstAmount);
  const codRow = document.getElementById('co-cod-row');
  if (mode === 'cod') {
    codRow.removeAttribute('hidden');
    document.getElementById('co-cod-label').textContent = `COD Charge (round-off to ₹${totals.roundStep})`;
    document.getElementById('co-cod-display').textContent = `+${API.formatINR(totals.codCharge)}`;
  } else {
    codRow.setAttribute('hidden', '');
  }
  document.getElementById('co-total-display').textContent = API.formatINR(total);

  document.getElementById('co-upi-id').textContent = upiId;
  document.getElementById('co-upi-deeplink').setAttribute('href', upiUri);
  document.getElementById('co-upi-qr').src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(upiUri)}`;

  const upiPanel = document.getElementById('co-upi-panel');
  const rzPanel = document.getElementById('co-razorpay-panel');
  const rzStatus = document.getElementById('co-razorpay-status');
  const submitBtn = document.getElementById('co-submit-btn');

  upiPanel.hidden = mode !== 'upi';
  rzPanel.hidden = mode !== 'razorpay';

  if (mode === 'razorpay') {
    if (cfg.razorpayEnabled) {
      rzStatus.textContent = 'Secure checkout powered by Razorpay (UPI, Visa/Mastercard/RuPay, NetBanking, Wallets).';
      submitBtn.textContent = `Pay ${API.formatINR(total)} via Razorpay`;
    } else {
      rzStatus.innerHTML = '<strong>Razorpay gateway keys not set yet.</strong> Add <code>RAZORPAY_KEY_ID</code> &amp; <code>RAZORPAY_KEY_SECRET</code> in Vercel Environment Variables to enable card/netbanking checkout — or choose <strong>UPI / QR</strong> or <strong>Pay on Delivery</strong>.';
      submitBtn.textContent = 'Choose UPI or COD to Proceed';
    }
  } else if (mode === 'upi') {
    submitBtn.textContent = `Submit UPI Reference & Pay ${API.formatINR(total)}`;
  } else {
    submitBtn.textContent = `Place COD Order (${API.formatINR(total)})`;
  }
}

window.copyUpiId = async function () {
  const txt = document.getElementById('co-upi-id').textContent;
  try {
    await navigator.clipboard.writeText(txt);
    API.toast(`Copied UPI ID: ${txt}`, 'success');
  } catch {
    API.toast(`UPI ID: ${txt}`, 'info');
  }
};

window.openInquiryModal = function (petId) {
  if (!requireLoginOrRedirect('submit a pet adoption or purchase request')) return;
  const pet = state.pets.find(p => p.id === petId);
  if (!pet) return;
  document.getElementById('inq-pet-id').value = pet.id;
  document.getElementById('inq-title').textContent = `${pet.listingType === 'adopt' ? 'Adopt' : 'Buy / Inquire:'} ${pet.name}`;
  document.getElementById('inq-subtitle').textContent = `${pet.breed} • ${pet.listingType === 'adopt' && pet.price === 0 ? 'Free Adoption' : API.formatINR(pet.price)} • Pan-India safe delivery`;
  document.getElementById('inq-phone').value = state.user.phone || '';
  document.getElementById('inq-city').value = state.user.city || '';
  document.getElementById('inq-pincode').value = state.user.pincode || '';
  document.getElementById('inq-notes').value = '';
  document.getElementById('inquiry-modal').removeAttribute('hidden');
};

window.openBookingModal = function (serviceId) {
  if (!requireLoginOrRedirect('book a veterinary service')) return;
  const srv = state.services.find(s => s.id === serviceId);
  if (!srv) return;
  document.getElementById('bk-service-id').value = srv.id;
  document.getElementById('bk-title').textContent = srv.name;
  document.getElementById('bk-subtitle').textContent = `${API.formatINR(srv.price)} • ${srv.duration} • Within ${state.settings.serviceRadiusKm || 200} km of ${state.settings.clinicCity || 'New Delhi'}`;
  document.getElementById('bk-phone').value = state.user.phone || '';
  document.getElementById('bk-city').value = state.user.city || '';
  document.getElementById('bk-pincode').value = state.user.pincode || '';
  document.getElementById('bk-address').value = state.user.address || '';
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  document.getElementById('bk-date').value = tomorrow;
  document.getElementById('bk-date').min = new Date().toISOString().slice(0, 10);
  document.getElementById('bk-manual-wrap').setAttribute('hidden', '');
  document.getElementById('bk-manual-distance').value = '';
  document.getElementById('booking-modal').removeAttribute('hidden');
  runInlineBookingRangeCheck();
};

async function runInlineBookingRangeCheck() {
  const city = document.getElementById('bk-city').value.trim();
  const manual = document.getElementById('bk-manual-distance').value.trim();
  const box = document.getElementById('bk-range-feedback');
  const manualWrap = document.getElementById('bk-manual-wrap');
  const btn = document.getElementById('bk-submit-btn');
  if (!city) {
    box.setAttribute('hidden', '');
    return;
  }
  try {
    const q = `/api/check-range?city=${encodeURIComponent(city)}${manual !== '' ? `&manualDistance=${encodeURIComponent(manual)}` : ''}`;
    const res = await API.request(q);
    box.removeAttribute('hidden');
    if (res.source === 'unknown') {
      manualWrap.removeAttribute('hidden');
    } else if (manual === '') {
      manualWrap.setAttribute('hidden', '');
    }
    if (res.eligible) {
      box.className = 'rounded-lg p-3 text-body-sm border border-light-secondary/40 bg-light-secondary-container/60 text-light-on-secondary-container flex items-start gap-2';
      box.innerHTML = `<span class="material-symbols-outlined text-[18px] shrink-0">check_circle</span><span>${API.esc(res.message)}</span>`;
      btn.disabled = false;
      btn.classList.remove('opacity-50', 'cursor-not-allowed');
    } else {
      box.className = 'rounded-lg p-3 text-body-sm border border-light-error/30 bg-light-error-container text-light-on-error-container flex items-start gap-2';
      box.innerHTML = `<span class="material-symbols-outlined text-[18px] shrink-0">location_off</span><span>${API.esc(res.message)}</span>`;
      btn.disabled = res.source !== 'unknown';
      if (res.source !== 'unknown') btn.classList.add('opacity-50', 'cursor-not-allowed');
      else btn.classList.remove('opacity-50', 'cursor-not-allowed');
    }
  } catch (err) {
    API.toast(err.message, 'error');
  }
}

function setupListeners() {
  document.getElementById('cart-open-btn').addEventListener('click', openCartDrawer);
  document.getElementById('cart-drawer-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'cart-drawer-backdrop') closeCartDrawer();
  });

  document.querySelectorAll('.pet-filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pet-filter-chip').forEach(c => {
        c.className = 'pet-filter-chip px-4 py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low';
      });
      btn.className = 'pet-filter-chip px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors';
      state.petFilter = btn.getAttribute('data-pet-filter');
      renderPets();
    });
  });

  // Top 200km range checker
  document.getElementById('range-check-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const city = document.getElementById('range-city-input').value.trim();
    if (!city) return;
    const box = document.getElementById('range-result-box');
    const res = await API.request(`/api/check-range?city=${encodeURIComponent(city)}`);
    box.removeAttribute('hidden');
    if (res.eligible) {
      box.className = 'rounded-lg p-3.5 text-body-sm border border-light-secondary/40 bg-light-secondary-container/60 text-light-on-secondary-container flex items-start gap-2.5';
      box.innerHTML = `<span class="material-symbols-outlined text-[20px] shrink-0">check_circle</span><div><strong>${API.esc(res.message)}</strong><div class="mt-0.5 text-[12px]">Pets &amp; accessories are also deliverable in ${API.esc(res.city)}.</div></div>`;
    } else {
      box.className = 'rounded-lg p-3.5 text-body-sm border border-light-error/30 bg-light-error-container text-light-on-error-container flex items-start gap-2.5';
      box.innerHTML = `<span class="material-symbols-outlined text-[20px] shrink-0">info</span><div><strong>${API.esc(res.message)}</strong></div>`;
    }
  });

  // Live range check inside booking modal
  let bkTimer = null;
  const triggerBkRange = () => {
    clearTimeout(bkTimer);
    bkTimer = setTimeout(runInlineBookingRangeCheck, 220);
  };
  document.getElementById('bk-city').addEventListener('input', triggerBkRange);
  document.getElementById('bk-manual-distance').addEventListener('input', triggerBkRange);

  // Payment mode switcher
  document.querySelectorAll('input[name="co-pay-mode"]').forEach(radio => {
    radio.addEventListener('change', refreshPaymentUi);
  });

  // Checkout submit (UPI / Razorpay / COD)
  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const mode = getSelectedPayMode();
    const addressData = {
      phone: document.getElementById('co-phone').value,
      pincode: document.getElementById('co-pincode').value,
      city: document.getElementById('co-city').value,
      state: document.getElementById('co-state').value,
      address: document.getElementById('co-address').value
    };

    try {
      if (mode === 'razorpay') {
        if (!state.paymentConfig.razorpayEnabled) {
          return API.toast('Please use UPI / QR or Pay on Delivery until Razorpay keys are configured.', 'info');
        }
        const rz = await API.request('/api/payments/razorpay/create-order', { method: 'POST', body: {} });
        if (typeof window.Razorpay !== 'function') {
          return API.toast('Razorpay SDK failed to load. Please refresh or use UPI.', 'error');
        }
        const rzp = new window.Razorpay({
          key: rz.keyId,
          amount: rz.amount,
          currency: rz.currency,
          name: state.settings.brandName || 'PetShopAP',
          description: `${state.settings.doctorName || 'Dr. Ashok Panwar'} — Accessory Order`,
          order_id: rz.razorpayOrderId,
          prefill: {
            name: state.user.name,
            email: state.user.email,
            contact: addressData.phone
          },
          theme: { color: '#321F14' },
          handler: async function (response) {
            try {
              const verified = await API.request('/api/payments/razorpay/verify', {
                method: 'POST',
                body: { ...addressData, ...response }
              });
              state.cart = verified.cart || { items: [], subtotal: 0 };
              renderCartBadge();
              closeModal('checkout-modal');
              const boot = await API.request('/api/bootstrap');
              state.accessories = boot.accessories;
              renderAccessories();
              API.toast(`Payment verified! Order ${verified.order.id} confirmed.`, 'success');
            } catch (err) {
              API.toast(err.message, 'error');
            }
          }
        });
        rzp.open();
        return;
      }

      const paymentMethod = mode === 'upi' ? 'UPI (QR / App)' : 'Cash on Delivery (COD)';
      const paymentRef = mode === 'upi' ? document.getElementById('co-utr').value.trim() : '';
      const res = await API.request('/api/orders', {
        method: 'POST',
        body: { ...addressData, paymentMethod, paymentRef }
      });
      state.cart = res.cart || { items: [], subtotal: 0 };
      renderCartBadge();
      closeModal('checkout-modal');
      const boot = await API.request('/api/bootstrap');
      state.accessories = boot.accessories;
      renderAccessories();
      API.toast(
        mode === 'upi'
          ? `Order ${res.order.id} placed! Dr. Panwar's team will verify UTR ${paymentRef}.`
          : `Order ${res.order.id} placed! Total payable on delivery: ${API.formatINR(res.order.total)} (incl. ${API.formatINR(res.order.codCharge)} COD round-off).`,
        'success'
      );
    } catch (err) {
      API.toast(err.message, 'error');
    }
  });

  // Pet Inquiry submit
  document.getElementById('inquiry-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await API.request('/api/inquiries', {
        method: 'POST',
        body: {
          petId: document.getElementById('inq-pet-id').value,
          phone: document.getElementById('inq-phone').value,
          pincode: document.getElementById('inq-pincode').value,
          city: document.getElementById('inq-city').value,
          deliveryType: document.getElementById('inq-delivery').value,
          notes: document.getElementById('inq-notes').value
        }
      });
      closeModal('inquiry-modal');
      API.toast(`Request ${res.inquiry.id} sent to Dr. Ashok Panwar!`, 'success');
    } catch (err) {
      API.toast(err.message, 'error');
    }
  });

  // Service Booking submit
  document.getElementById('booking-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await API.request('/api/bookings', {
        method: 'POST',
        body: {
          serviceId: document.getElementById('bk-service-id').value,
          city: document.getElementById('bk-city').value,
          pincode: document.getElementById('bk-pincode').value,
          phone: document.getElementById('bk-phone').value,
          preferredDate: document.getElementById('bk-date').value,
          preferredSlot: document.getElementById('bk-slot').value,
          address: document.getElementById('bk-address').value,
          petDetails: document.getElementById('bk-pet-details').value,
          manualDistance: document.getElementById('bk-manual-distance').value || null
        }
      });
      closeModal('booking-modal');
      API.toast(`Booking ${res.booking.id} confirmed (${res.booking.distanceKm} km away)!`, 'success');
    } catch (err) {
      API.toast(err.message, 'error');
    }
  });
}

initStorefront();
