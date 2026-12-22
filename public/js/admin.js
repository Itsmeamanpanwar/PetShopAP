// PetShopAP Admin Panel — Full CRUD, Price Control, Orders, Live Carts, Clients & Settings
const API = window.PanwarAPI;

let db = null;
let currentTab = 'overview';
let activityFilter = 'all';

const TAB_TITLES = {
  overview: 'Overview & Client Activity',
  pets: 'Manage Pets (Adopt & Buy)',
  accessories: 'Manage Accessories & Prices',
  services: 'Manage Veterinary Services',
  orders: 'Accessory Orders (Pan-India)',
  carts: 'Live Client Carts',
  inquiries: 'Pet Adoption & Buy Inquiries',
  bookings: 'Service Bookings (≤200 km)',
  messages: 'Contact & Support Messages',
  clients: 'Registered Clients Directory',
  settings: 'Clinic & Payment Settings'
};

async function loadAdminData(showToast = false) {
  try {
    db = await API.request('/api/admin/overview');
    updateSidebarBadges();
    renderCurrentTab();
    if (showToast) API.toast('Dashboard refreshed', 'success');
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      window.location.href = '/admin-login';
      return;
    }
    API.toast(err.message, 'error');
  }
}

function updateSidebarBadges() {
  const s = db.stats;
  const setBadge = (id, count) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (count > 0) {
      el.textContent = String(count);
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  };
  setBadge('nav-badge-orders', s.pendingOrders);
  setBadge('nav-badge-carts', s.activeCartsCount);
  setBadge('nav-badge-inquiries', s.pendingInquiries);
  setBadge('nav-badge-bookings', s.pendingBookings);
  setBadge('nav-badge-messages', s.pendingMessages || 0);

  document.getElementById('side-doc-name').textContent = db.settings.doctorName;
  document.getElementById('side-doc-phone').textContent = db.settings.phone;
  document.getElementById('side-doc-city').textContent = `${db.settings.clinicCity} • ${db.settings.serviceRadiusKm} km`;
}

function switchAdminTab(tab) {
  currentTab = tab;
  document.getElementById('admin-page-title').textContent = TAB_TITLES[tab] || 'Admin';
  document.querySelectorAll('.admin-nav-btn').forEach(btn => {
    const active = btn.getAttribute('data-tab') === tab;
    if (active) {
      btn.classList.add('bg-light-primary', 'text-light-on-primary');
      btn.classList.remove('text-light-on-surface-variant', 'hover:bg-light-surface-container');
    } else {
      btn.classList.remove('bg-light-primary', 'text-light-on-primary');
      btn.classList.add('text-light-on-surface-variant', 'hover:bg-light-surface-container');
    }
  });
  renderCurrentTab();
}

function renderCurrentTab() {
  const root = document.getElementById('admin-content');
  if (!db) return;
  switch (currentTab) {
    case 'overview': root.innerHTML = renderOverview(); break;
    case 'pets': root.innerHTML = renderPetsManager(); break;
    case 'accessories': root.innerHTML = renderAccessoriesManager(); break;
    case 'services': root.innerHTML = renderServicesManager(); break;
    case 'orders': root.innerHTML = renderOrdersTab(); break;
    case 'carts': root.innerHTML = renderCartsTab(); break;
    case 'inquiries': root.innerHTML = renderInquiriesTab(); break;
    case 'bookings': root.innerHTML = renderBookingsTab(); break;
    case 'messages': root.innerHTML = renderMessagesTab(); break;
    case 'clients': root.innerHTML = renderClientsTab(); break;
    case 'settings': root.innerHTML = renderSettingsTab(); bindSettingsForms(); break;
  }
}

// ================= 1. OVERVIEW =================
function renderOverview() {
  const s = db.stats;
  const acts = db.activities.filter(a => activityFilter === 'all' || a.type === activityFilter);
  const filters = [
    ['all', 'All'],
    ['cart', 'Carts'],
    ['order', 'Orders'],
    ['inquiry', 'Pet Inquiries'],
    ['booking', 'Bookings'],
    ['admin', 'Admin Changes']
  ];

  const storage = db.storageMode || { persistent: true, label: 'Local File' };
  return `
    ${!storage.persistent ? `
      <div class="rounded-xl p-4 bg-light-error-container text-light-on-error-container border border-light-error/25 flex flex-wrap items-center justify-between gap-3 text-body-sm">
        <div class="flex items-start gap-2.5">
          <span class="material-symbols-outlined shrink-0">warning</span>
          <span><strong>Temporary Storage Active:</strong> New user registrations, password changes, orders &amp; edits reset when Vercel goes idle. Connect <strong>Upstash Redis</strong> (free tier) in Vercel → <strong>Storage</strong> to save everything permanently.</span>
        </div>
        <button type="button" onclick="switchAdminTab('settings')" class="px-4 py-1.5 rounded-full bg-light-primary text-white text-label-sm shrink-0">Setup Guide</button>
      </div>
    ` : ''}
    <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div class="p-5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1">
        <div class="flex justify-between items-center text-light-on-surface-variant font-label text-label-md">
          <span>Confirmed Revenue</span>
          <span class="material-symbols-outlined text-light-secondary">payments</span>
        </div>
        <span class="font-headline text-display-md-mobile text-light-on-surface">${API.formatINR(s.totalRevenue)}</span>
        <span class="text-body-sm text-light-on-surface-variant">${s.totalOrders} orders • ${s.pendingOrders} pending</span>
      </div>

      <div class="p-5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1">
        <div class="flex justify-between items-center text-light-on-surface-variant font-label text-label-md">
          <span>Active Client Carts</span>
          <span class="material-symbols-outlined text-light-primary">shopping_bag</span>
        </div>
        <span class="font-headline text-display-md-mobile text-light-on-surface">${s.activeCartsCount}</span>
        <span class="font-mono text-mono-sm text-light-secondary">${API.formatINR(s.activeCartsValue)} waiting</span>
      </div>

      <div class="p-5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1">
        <div class="flex justify-between items-center text-light-on-surface-variant font-label text-label-md">
          <span>Pet &amp; Service Leads</span>
          <span class="material-symbols-outlined text-light-secondary">favorite</span>
        </div>
        <span class="font-headline text-display-md-mobile text-light-on-surface">${s.pendingInquiries + s.pendingBookings}</span>
        <span class="text-body-sm text-light-on-surface-variant">${s.pendingInquiries} pet • ${s.pendingBookings} service pending</span>
      </div>

      <div class="p-5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1">
        <div class="flex justify-between items-center text-light-on-surface-variant font-label text-label-md">
          <span>Live Catalog &amp; Clients</span>
          <span class="material-symbols-outlined text-light-primary">storefront</span>
        </div>
        <span class="font-headline text-display-md-mobile text-light-on-surface">${s.totalClients} clients</span>
        <span class="text-body-sm text-light-on-surface-variant">${s.availablePets} pets • ${s.totalAccessories} items • ${s.totalServices} services</span>
      </div>
    </section>

    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <!-- Recent Activity Feed -->
      <section class="xl:col-span-8 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="font-headline text-headline-md">Live Client Activity Feed</h2>
            <p class="text-body-sm text-light-on-surface-variant">Every login, cart edit, order, adoption request &amp; service booking.</p>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${filters.map(([k, lbl]) => `
              <button type="button" onclick="setActivityFilter('${k}')" class="px-3 py-1 rounded-full text-label-sm font-label ${activityFilter === k ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'}">${lbl}</button>
            `).join('')}
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-light-outline-variant text-label-sm text-light-on-surface-variant">
                <th class="py-2.5 pr-3">Client / Actor</th>
                <th class="py-2.5 pr-3">Type</th>
                <th class="py-2.5 pr-3">Activity</th>
                <th class="py-2.5 pr-3 text-right">Value</th>
                <th class="py-2.5 text-right">Time</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-light-outline-variant text-body-sm">
              ${acts.slice(0, 20).map(a => `
                <tr>
                  <td class="py-3 pr-3 font-label text-light-on-surface whitespace-nowrap">${API.esc(a.clientName)}<div class="font-normal text-[11px] text-light-on-surface-variant">${API.esc(a.city)}</div></td>
                  <td class="py-3 pr-3 whitespace-nowrap"><span class="px-2 py-0.5 rounded-full text-[11px] font-label bg-light-surface-container-low border border-light-outline-variant">${API.statusLabel(a.type)}</span></td>
                  <td class="py-3 pr-3 text-light-on-surface">${API.esc(a.summary)}</td>
                  <td class="py-3 pr-3 text-right font-mono whitespace-nowrap">${a.value > 0 ? API.formatINR(a.value) : '—'}</td>
                  <td class="py-3 text-right text-light-on-surface-variant whitespace-nowrap">${API.timeAgo(a.createdAt)}</td>
                </tr>
              `).join('') || `<tr><td colspan="5" class="py-8 text-center text-light-on-surface-variant">No activities in this filter.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Active Carts Quick Panel -->
      <section class="xl:col-span-4 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <h2 class="font-headline text-headline-sm">Carts Waiting to Checkout</h2>
          <button type="button" onclick="switchAdminTab('carts')" class="text-label-sm text-light-secondary hover:underline">View all</button>
        </div>
        ${db.activeCarts.length ? db.activeCarts.slice(0, 4).map(c => `
          <div class="p-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2">
            <div class="flex justify-between items-start gap-2">
              <div>
                <p class="font-label text-label-md">${API.esc(c.clientName)}</p>
                <p class="text-[12px] text-light-on-surface-variant">${API.esc(c.clientCity)} • ${API.timeAgo(c.updatedAt)}</p>
              </div>
              <span class="font-mono text-mono-sm font-bold text-light-primary">${API.formatINR(c.subtotal)}</span>
            </div>
            <p class="text-[12px] text-light-on-surface-variant">${c.items.map(i => `${i.qty}× ${API.esc(i.name)}`).join(', ')}</p>
            <div class="flex gap-2 pt-1">
              <a href="${API.telHref(c.clientPhone)}" class="flex-1 text-center py-1.5 rounded-full bg-white border border-light-outline-variant text-label-sm text-light-primary">Call</a>
              <button type="button" onclick="sendCartReminder('${API.esc(c.userId)}')" ${c.reminderSentAt ? 'disabled' : ''} class="flex-1 py-1.5 rounded-full bg-light-primary text-light-on-primary text-label-sm ${c.reminderSentAt ? 'opacity-60' : 'hover:bg-light-primary-container'}">
                ${c.reminderSentAt ? 'Reminded' : 'Remind'}
              </button>
            </div>
          </div>
        `).join('') : `<p class="text-body-sm text-light-on-surface-variant">No active carts right now.</p>`}
      </section>
    </div>
  `;
}

window.setActivityFilter = function (f) {
  activityFilter = f;
  renderCurrentTab();
};

// ================= 2. PETS MANAGER =================
function renderPetsManager() {
  return `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-body-sm text-light-on-surface-variant">Add, edit prices, mark adopted/sold, or delete any pet listing. Changes reflect instantly on the storefront.</p>
      <button type="button" onclick="openPetForm(null)" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container">
        <span class="material-symbols-outlined text-[18px]">add</span>
        <span>Add New Pet</span>
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      ${db.pets.map(p => `
        <article class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between">
          <div>
            <div class="relative">
              <img src="${API.esc(p.image)}" alt="${API.esc(p.name)}" class="w-full aspect-[4/3] object-cover bg-light-surface-container-low" />
              <div class="absolute top-2.5 left-2.5 flex gap-1.5">
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold ${p.listingType === 'adopt' ? 'bg-light-secondary-container text-light-on-secondary-container' : 'bg-light-primary text-light-on-primary'}">${p.listingType === 'adopt' ? 'Adopt' : 'Buy'}</span>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold status-${API.esc(p.status)}">${API.statusLabel(p.status)}</span>
              </div>
            </div>
            <div class="p-4 flex flex-col gap-1.5">
              <h3 class="font-headline text-headline-sm">${API.esc(p.name)} — ${API.esc(p.breed)}</h3>
              <p class="text-body-sm text-light-on-surface-variant">${API.esc(p.species)} • ${API.esc(p.age)} • ${API.esc(p.gender)} • ${API.esc(p.city)}</p>
              <div class="flex items-center gap-2 mt-2">
                <label class="text-[12px] text-light-on-surface-variant">Price ₹</label>
                <input type="number" min="0" value="${p.price}" id="pet-price-${API.esc(p.id)}" class="w-28 rounded-lg border-light-outline-variant font-mono text-body-sm py-1 px-2" />
                <button type="button" onclick="quickSavePrice('pets', '${API.esc(p.id)}')" class="px-3 py-1 rounded-full bg-light-secondary text-white text-label-sm">Save ₹</button>
              </div>
            </div>
          </div>
          <div class="px-4 py-3 border-t border-light-outline-variant flex items-center justify-between gap-2 bg-light-surface-container-low/60">
            <select onchange="quickUpdateStatus('pets', '${API.esc(p.id)}', this.value)" class="rounded-full border-light-outline-variant text-[12px] py-1 pl-3 pr-7">
              ${['available', 'reserved', 'adopted', 'sold'].map(st => `<option value="${st}" ${p.status === st ? 'selected' : ''}>${API.statusLabel(st)}</option>`).join('')}
            </select>
            <div class="flex gap-1.5">
              <button type="button" onclick="openPetForm('${API.esc(p.id)}')" class="px-3 py-1.5 rounded-full bg-white border border-light-outline-variant text-label-sm text-light-primary">Edit</button>
              <button type="button" onclick="deleteCatalogItem('pets', '${API.esc(p.id)}', '${API.esc(p.name)}')" class="px-3 py-1.5 rounded-full bg-light-error-container text-light-on-error-container text-label-sm">Delete</button>
            </div>
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

// ================= 3. ACCESSORIES MANAGER =================
function renderAccessoriesManager() {
  return `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-body-sm text-light-on-surface-variant">Quickly adjust prices or stock levels inline, or click Add / Edit for full details and photo upload.</p>
      <button type="button" onclick="openAccessoryForm(null)" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container">
        <span class="material-symbols-outlined text-[18px]">add</span>
        <span>Add Accessory</span>
      </button>
    </div>

    <div class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-light-surface-container-low border-b border-light-outline-variant text-label-sm text-light-on-surface-variant">
            <tr>
              <th class="p-4">Product</th>
              <th class="p-4">Category</th>
              <th class="p-4">Price (₹)</th>
              <th class="p-4">Stock</th>
              <th class="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-light-outline-variant text-body-sm">
            ${db.accessories.map(a => `
              <tr>
                <td class="p-4">
                  <div class="flex items-center gap-3">
                    <img src="${API.esc(a.image)}" alt="${API.esc(a.name)}" class="w-12 h-12 rounded-lg object-cover bg-light-surface-container-low shrink-0" />
                    <div>
                      <p class="font-label text-light-on-surface">${API.esc(a.name)}</p>
                      <p class="text-[12px] text-light-on-surface-variant">${API.esc(a.subtitle)}</p>
                    </div>
                  </div>
                </td>
                <td class="p-4"><span class="px-2.5 py-1 rounded-full bg-light-surface-container-low text-[11px] font-label">${API.esc(a.category)}</span></td>
                <td class="p-4">
                  <input type="number" min="0" value="${a.price}" id="acc-price-${API.esc(a.id)}" class="w-24 rounded-lg border-light-outline-variant font-mono text-body-sm py-1 px-2" />
                </td>
                <td class="p-4">
                  <input type="number" min="0" value="${a.stock}" id="acc-stock-${API.esc(a.id)}" class="w-20 rounded-lg border-light-outline-variant font-mono text-body-sm py-1 px-2" />
                </td>
                <td class="p-4 text-right whitespace-nowrap">
                  <div class="inline-flex gap-1.5">
                    <button type="button" onclick="quickSaveAccessory('${API.esc(a.id)}')" class="px-3 py-1.5 rounded-full bg-light-secondary text-white text-label-sm">Save</button>
                    <button type="button" onclick="openAccessoryForm('${API.esc(a.id)}')" class="px-3 py-1.5 rounded-full bg-white border border-light-outline-variant text-label-sm text-light-primary">Edit</button>
                    <button type="button" onclick="deleteCatalogItem('accessories', '${API.esc(a.id)}', '${API.esc(a.name)}')" class="px-3 py-1.5 rounded-full bg-light-error-container text-light-on-error-container text-label-sm">Delete</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ================= 4. SERVICES MANAGER =================
function renderServicesManager() {
  return `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-body-sm text-light-on-surface-variant">All veterinary services below are offered within <strong>${db.settings.serviceRadiusKm} km</strong> of <strong>${API.esc(db.settings.clinicCity)}</strong>.</p>
      <button type="button" onclick="openServiceForm(null)" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-light-secondary text-white font-label text-label-md hover:opacity-90">
        <span class="material-symbols-outlined text-[18px]">add</span>
        <span>Add Vet Service</span>
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      ${db.services.map(s => `
        <article class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between">
          <div>
            <img src="${API.esc(s.image)}" alt="${API.esc(s.name)}" class="w-full aspect-[16/10] object-cover bg-light-surface-container-low" />
            <div class="p-4 flex flex-col gap-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-light-surface-container-low text-[11px] font-label">${API.esc(s.category)}</span>
                <span class="text-[12px] text-light-on-surface-variant">${API.esc(s.duration)}</span>
              </div>
              <h3 class="font-headline text-headline-sm">${API.esc(s.name)}</h3>
              <p class="text-body-sm text-light-on-surface-variant line-clamp-2">${API.esc(s.description)}</p>
              <div class="flex items-center gap-2 mt-2">
                <label class="text-[12px] text-light-on-surface-variant">Fee ₹</label>
                <input type="number" min="0" value="${s.price}" id="srv-price-${API.esc(s.id)}" class="w-28 rounded-lg border-light-outline-variant font-mono text-body-sm py-1 px-2" />
                <button type="button" onclick="quickSavePrice('services', '${API.esc(s.id)}')" class="px-3 py-1 rounded-full bg-light-secondary text-white text-label-sm">Save ₹</button>
              </div>
            </div>
          </div>
          <div class="px-4 py-3 border-t border-light-outline-variant flex items-center justify-end gap-2 bg-light-surface-container-low/60">
            <button type="button" onclick="openServiceForm('${API.esc(s.id)}')" class="px-3 py-1.5 rounded-full bg-white border border-light-outline-variant text-label-sm text-light-primary">Edit</button>
            <button type="button" onclick="deleteCatalogItem('services', '${API.esc(s.id)}', '${API.esc(s.name)}')" class="px-3 py-1.5 rounded-full bg-light-error-container text-light-on-error-container text-label-sm">Delete</button>
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

// ================= 5. ORDERS =================
function renderOrdersTab() {
  return `
    <div class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-light-surface-container-low border-b border-light-outline-variant text-label-sm text-light-on-surface-variant">
            <tr>
              <th class="p-4">Order</th>
              <th class="p-4">Client &amp; Delivery Address</th>
              <th class="p-4">Items</th>
              <th class="p-4">Total</th>
              <th class="p-4">Status</th>
              <th class="p-4 text-right">Contact</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-light-outline-variant text-body-sm">
            ${db.orders.map(o => `
              <tr>
                <td class="p-4 whitespace-nowrap"><span class="font-mono font-bold">${API.esc(o.id)}</span><div class="text-[11px] text-light-on-surface-variant">${API.formatDate(o.createdAt)}</div></td>
                <td class="p-4">
                  <p class="font-label">${API.esc(o.clientName)}</p>
                  <p class="text-[12px] text-light-on-surface-variant">${API.esc(o.address)}, ${API.esc(o.city)}, ${API.esc(o.state)} — ${API.esc(o.pincode)}</p>
                  <p class="text-[11px] text-light-secondary">${API.esc(o.paymentMethod)}${o.paymentRef ? ` • <span class="font-mono">${API.esc(o.paymentRef)}</span>` : ''}</p>
                </td>
                <td class="p-4">${o.items.map(i => `<div>${i.qty}× ${API.esc(i.name)}</div>`).join('')}</td>
                <td class="p-4 whitespace-nowrap">
                  <div class="font-mono font-bold">${API.formatINR(o.total)}</div>
                  ${o.gstAmount ? `<div class="text-[11px] text-light-on-surface-variant">GST: ${API.formatINR(o.gstAmount)}</div>` : ''}
                  ${o.codCharge > 0 ? `<div class="text-[11px] text-light-primary">COD round-off: +${API.formatINR(o.codCharge)}</div>` : ''}
                  <select onchange="updateOrderPaymentStatus('${API.esc(o.id)}', this.value)" class="mt-1 rounded-full border-light-outline-variant text-[11px] font-label py-0.5 pl-2.5 pr-6 status-${API.esc(o.paymentStatus || 'unpaid')}">
                    ${[['unpaid', 'Unpaid'], ['verification_pending', 'Verify UPI'], ['paid', 'Paid'], ['refunded', 'Refunded']].map(([v, l]) => `<option value="${v}" ${(o.paymentStatus || 'unpaid') === v ? 'selected' : ''}>${l}</option>`).join('')}
                  </select>
                </td>
                <td class="p-4">
                  <select onchange="updateEntityStatus('orders', '${API.esc(o.id)}', this.value)" class="rounded-full border-light-outline-variant text-[12px] font-label py-1 pl-3 pr-7 status-${API.esc(o.status)}">
                    ${['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled'].map(st => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${API.statusLabel(st)}</option>`).join('')}
                  </select>
                </td>
                <td class="p-4 text-right whitespace-nowrap">
                  <div class="inline-flex gap-1.5">
                    <a href="${API.telHref(o.clientPhone)}" class="px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-label-sm">Call</a>
                    <a href="${API.whatsappHref(o.clientPhone, `Hello ${o.clientName}, regarding your PetShopAP order ${o.id} (Status: ${o.status}).`)}" target="_blank" class="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm">WhatsApp</a>
                  </div>
                </td>
              </tr>
            `).join('') || `<tr><td colspan="6" class="p-10 text-center text-light-on-surface-variant">No orders yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ================= 6. LIVE CARTS =================
function renderCartsTab() {
  if (!db.activeCarts.length) {
    return `<div class="p-12 text-center rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant">No clients currently have items sitting in their cart.</div>`;
  }
  return `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      ${db.activeCarts.map(c => `
        <div class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-headline text-headline-sm">${API.esc(c.clientName)}</h3>
              <p class="text-body-sm text-light-on-surface-variant">${API.esc(c.clientCity)} • ${API.esc(c.clientPhone)} • Updated ${API.timeAgo(c.updatedAt)}</p>
            </div>
            <span class="font-mono text-mono-md text-light-primary">${API.formatINR(c.subtotal)}</span>
          </div>
          <div class="flex flex-col gap-2 py-2 border-y border-light-outline-variant">
            ${c.items.map(i => `
              <div class="flex items-center gap-3 text-body-sm">
                <img src="${API.esc(i.image)}" class="w-10 h-10 rounded-md object-cover bg-light-surface-container-low" />
                <span class="flex-1">${i.qty}× ${API.esc(i.name)}</span>
                <span class="font-mono">${API.formatINR(i.lineTotal)}</span>
              </div>
            `).join('')}
          </div>
          <div class="flex flex-wrap gap-2">
            <a href="${API.telHref(c.clientPhone)}" class="px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant text-label-sm">Call Client</a>
            <a href="${API.whatsappHref(c.clientPhone, `Hello ${c.clientName}, this is Dr. Ashok Panwar's clinic. We noticed items worth ${API.formatINR(c.subtotal)} in your PetShopAP bag — let us know if you need any sizing or vet advice!`)}" target="_blank" class="px-4 py-2 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm">WhatsApp</a>
            <button type="button" onclick="sendCartReminder('${API.esc(c.userId)}')" ${c.reminderSentAt ? 'disabled' : ''} class="ml-auto px-4 py-2 rounded-full bg-light-primary text-light-on-primary text-label-sm ${c.reminderSentAt ? 'opacity-60' : 'hover:bg-light-primary-container'}">
              ${c.reminderSentAt ? 'Reminder Logged' : 'Send Care Reminder'}
            </button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

// ================= 7. PET INQUIRIES =================
function renderInquiriesTab() {
  return `
    <div class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-light-surface-container-low border-b border-light-outline-variant text-label-sm text-light-on-surface-variant">
            <tr>
              <th class="p-4">ID / Date</th>
              <th class="p-4">Client</th>
              <th class="p-4">Pet</th>
              <th class="p-4">Notes &amp; Delivery</th>
              <th class="p-4">Status</th>
              <th class="p-4 text-right">Contact</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-light-outline-variant text-body-sm">
            ${db.inquiries.map(i => `
              <tr>
                <td class="p-4 whitespace-nowrap"><span class="font-mono font-bold">${API.esc(i.id)}</span><div class="text-[11px] text-light-on-surface-variant">${API.timeAgo(i.createdAt)}</div></td>
                <td class="p-4"><p class="font-label">${API.esc(i.clientName)}</p><p class="text-[12px] text-light-on-surface-variant">${API.esc(i.clientCity)} (${API.esc(i.pincode)})</p></td>
                <td class="p-4"><p class="font-label">${API.esc(i.petName)} — ${API.esc(i.petBreed)}</p><p class="text-[12px] text-light-secondary">${i.listingType === 'adopt' ? 'Adopt • ₹0' : `Buy • ${API.formatINR(i.price)}`}</p></td>
                <td class="p-4 max-w-xs"><p class="text-[12px] font-label">${API.esc(i.deliveryType)}</p><p class="text-[12px] text-light-on-surface-variant">${API.esc(i.notes || '—')}</p></td>
                <td class="p-4">
                  <select onchange="updateEntityStatus('inquiries', '${API.esc(i.id)}', this.value)" class="rounded-full border-light-outline-variant text-[12px] font-label py-1 pl-3 pr-7 status-${API.esc(i.status)}">
                    ${['pending', 'contacted', 'scheduled', 'approved', 'completed', 'rejected'].map(st => `<option value="${st}" ${i.status === st ? 'selected' : ''}>${API.statusLabel(st)}</option>`).join('')}
                  </select>
                </td>
                <td class="p-4 text-right whitespace-nowrap">
                  <div class="inline-flex gap-1.5">
                    <a href="${API.telHref(i.clientPhone)}" class="px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-label-sm">Call</a>
                    <a href="${API.whatsappHref(i.clientPhone, `Hello ${i.clientName}, regarding your request for ${i.petName} (${i.petBreed}) on PetShopAP.`)}" target="_blank" class="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm">WhatsApp</a>
                  </div>
                </td>
              </tr>
            `).join('') || `<tr><td colspan="6" class="p-10 text-center text-light-on-surface-variant">No pet inquiries yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ================= 8. SERVICE BOOKINGS =================
function renderBookingsTab() {
  return `
    <div class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-light-surface-container-low border-b border-light-outline-variant text-label-sm text-light-on-surface-variant">
            <tr>
              <th class="p-4">Booking</th>
              <th class="p-4">Client &amp; Distance</th>
              <th class="p-4">Service &amp; Fee</th>
              <th class="p-4">Schedule &amp; Pet</th>
              <th class="p-4">Status</th>
              <th class="p-4 text-right">Contact</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-light-outline-variant text-body-sm">
            ${db.bookings.map(b => `
              <tr>
                <td class="p-4 whitespace-nowrap"><span class="font-mono font-bold">${API.esc(b.id)}</span><div class="text-[11px] text-light-on-surface-variant">${API.timeAgo(b.createdAt)}</div></td>
                <td class="p-4">
                  <p class="font-label">${API.esc(b.clientName)}</p>
                  <p class="text-[12px] text-light-on-surface-variant">${API.esc(b.address)}, ${API.esc(b.clientCity)} (${API.esc(b.pincode)})</p>
                  <span class="inline-block mt-1 px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-[11px] font-label">~${b.distanceKm} km away ✓</span>
                </td>
                <td class="p-4"><p class="font-label">${API.esc(b.serviceName)}</p><p class="font-mono text-mono-sm">${API.formatINR(b.price)}</p></td>
                <td class="p-4"><p class="font-label">${API.esc(b.preferredDate)}</p><p class="text-[12px] text-light-on-surface-variant">${API.esc(b.preferredSlot)}</p><p class="text-[12px]">${API.esc(b.petDetails)}</p></td>
                <td class="p-4">
                  <select onchange="updateEntityStatus('bookings', '${API.esc(b.id)}', this.value)" class="rounded-full border-light-outline-variant text-[12px] font-label py-1 pl-3 pr-7 status-${API.esc(b.status)}">
                    ${['pending', 'confirmed', 'completed', 'cancelled'].map(st => `<option value="${st}" ${b.status === st ? 'selected' : ''}>${API.statusLabel(st)}</option>`).join('')}
                  </select>
                </td>
                <td class="p-4 text-right whitespace-nowrap">
                  <div class="inline-flex gap-1.5">
                    <a href="${API.telHref(b.clientPhone)}" class="px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-label-sm">Call</a>
                    <a href="${API.whatsappHref(b.clientPhone, `Hello ${b.clientName}, confirming your booking ${b.id} (${b.serviceName}) on ${b.preferredDate} — Dr. Ashok Panwar.`)}" target="_blank" class="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm">WhatsApp</a>
                  </div>
                </td>
              </tr>
            `).join('') || `<tr><td colspan="6" class="p-10 text-center text-light-on-surface-variant">No service bookings yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ================= 9. CLIENTS DIRECTORY =================
function renderClientsTab() {
  return `
    <div class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-light-surface-container-low border-b border-light-outline-variant text-label-sm text-light-on-surface-variant">
            <tr>
              <th class="p-4">Client</th>
              <th class="p-4">Location</th>
              <th class="p-4">Orders / Spent</th>
              <th class="p-4">Live Cart</th>
              <th class="p-4">Pet / Service</th>
              <th class="p-4">Last Active</th>
              <th class="p-4 text-right">Contact</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-light-outline-variant text-body-sm">
            ${db.clients.map(c => `
              <tr>
                <td class="p-4"><p class="font-label">${API.esc(c.name)}</p><p class="text-[12px] text-light-on-surface-variant">${API.esc(c.email)}</p></td>
                <td class="p-4">${API.esc(c.city)}<div class="text-[11px] text-light-on-surface-variant">${API.esc(c.state)} ${API.esc(c.pincode || '')}</div></td>
                <td class="p-4 font-mono">${c.ordersCount} • ${API.formatINR(c.totalSpent)}</td>
                <td class="p-4">${c.cartItemCount > 0 ? `<span class="px-2.5 py-0.5 rounded-full bg-light-surface-variant text-label-sm font-mono">${c.cartItemCount} • ${API.formatINR(c.cartTotal)}</span>` : '—'}</td>
                <td class="p-4">${c.inquiriesCount} pet • ${c.bookingsCount} srv</td>
                <td class="p-4 text-light-on-surface-variant">${API.timeAgo(c.lastActiveAt)}</td>
                <td class="p-4 text-right whitespace-nowrap">
                  <div class="inline-flex gap-1.5">
                    <a href="${API.telHref(c.phone)}" class="px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-label-sm">Call</a>
                    <a href="${API.whatsappHref(c.phone, `Hello ${c.name}, reaching out from Dr. Ashok Panwar's PetShopAP clinic.`)}" target="_blank" class="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm">WhatsApp</a>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ================= 10. CLINIC SETTINGS =================
function renderSettingsTab() {
  const s = db.settings;
  return `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form id="settings-form" class="lg:col-span-8 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-4">
        <div>
          <h2 class="font-headline text-headline-md">Clinic Profile &amp; Service Radius</h2>
          <p class="text-body-sm text-light-on-surface-variant">Changing the base city automatically recalculates the <strong>${s.serviceRadiusKm} km</strong> veterinary service range across the entire website.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block font-label text-label-sm mb-1">Brand Name</label>
            <input name="brandName" value="${API.esc(s.brandName)}" class="w-full rounded-lg border-light-outline-variant text-body-md" />
          </div>
          <div>
            <label class="block font-label text-label-sm mb-1">Doctor Name</label>
            <input name="doctorName" value="${API.esc(s.doctorName)}" class="w-full rounded-lg border-light-outline-variant text-body-md" />
          </div>
          <div>
            <label class="block font-label text-label-sm mb-1">Phone Number</label>
            <input name="phone" value="${API.esc(s.phone)}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-md" />
          </div>
          <div>
            <label class="block font-label text-label-sm mb-1">Credentials</label>
            <input name="credentials" value="${API.esc(s.credentials)}" class="w-full rounded-lg border-light-outline-variant text-body-md" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block font-label text-label-sm mb-1">Clinic Base City (Center of 200 km Radius)</label>
            <select name="clinicCity" class="w-full rounded-lg border-light-outline-variant text-body-md">
              ${db.cities.map(c => `<option value="${API.esc(c.name)}" ${c.name === s.clinicCity ? 'selected' : ''}>${API.esc(c.name)} (${API.esc(c.state)})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block font-label text-label-sm mb-1">Service Radius (km)</label>
            <input name="serviceRadiusKm" type="number" min="10" max="1000" value="${s.serviceRadiusKm}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-md" />
          </div>
        </div>

        <div>
          <label class="block font-label text-label-sm mb-1">Clinic Address</label>
          <input name="clinicAddress" value="${API.esc(s.clinicAddress)}" class="w-full rounded-lg border-light-outline-variant text-body-md" />
        </div>
        <div>
          <label class="block font-label text-label-sm mb-1">Clinic Timings</label>
          <input name="timings" value="${API.esc(s.timings)}" class="w-full rounded-lg border-light-outline-variant text-body-md" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block font-label text-label-sm mb-1">Free Shipping Above (₹)</label>
            <input name="freeShippingThreshold" type="number" min="0" value="${s.freeShippingThreshold}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-md" />
          </div>
          <div>
            <label class="block font-label text-label-sm mb-1">Standard Shipping Fee (₹)</label>
            <input name="standardShippingFee" type="number" min="0" value="${s.standardShippingFee}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-md" />
          </div>
        </div>

        <div class="pt-3 border-t border-light-outline-variant flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-headline text-headline-sm">Payment Settings (UPI &amp; Razorpay)</h3>
            <span class="px-3 py-1 rounded-full text-[11px] font-label ${db.paymentConfig?.razorpayEnabled ? 'bg-light-secondary-container text-light-on-secondary-container' : 'bg-light-surface-variant text-light-on-surface-variant'}">
              ${db.paymentConfig?.razorpayEnabled ? 'Razorpay Live ✓' : 'Razorpay: Add env keys'}
            </span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block font-label text-label-sm mb-1">Clinic UPI ID (for QR Checkout)</label>
              <input name="upiId" value="${API.esc(s.upiId || '9837282800@ybl')}" placeholder="yourname@ybl" class="w-full rounded-lg border-light-outline-variant font-mono text-body-md" />
            </div>
            <div>
              <label class="block font-label text-label-sm mb-1">UPI Payee Display Name</label>
              <input name="upiName" value="${API.esc(s.upiName || 'PetShopAP - Dr. Ashok Panwar')}" class="w-full rounded-lg border-light-outline-variant text-body-md" />
            </div>
            <div>
              <label class="block font-label text-label-sm mb-1">GST (%)</label>
              <input name="gstPercent" type="number" min="0" max="50" step="0.5" value="${s.gstPercent ?? 18}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-md" />
            </div>
            <div>
              <label class="block font-label text-label-sm mb-1">COD Round-Off Step (₹)</label>
              <input name="codRoundOffStep" type="number" min="10" step="10" value="${s.codRoundOffStep ?? 50}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-md" />
            </div>
          </div>
          <p class="text-[12px] text-light-on-surface-variant">To enable instant Card / NetBanking checkout via Razorpay, set <code class="font-mono">RAZORPAY_KEY_ID</code> and <code class="font-mono">RAZORPAY_KEY_SECRET</code> in Vercel Environment Variables and redeploy.</p>
        </div>

        <button type="submit" class="w-fit px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container">
          Save Clinic &amp; Payment Settings
        </button>
      </form>

      <form id="pw-form" class="lg:col-span-4 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-3.5">
        <div class="rounded-xl p-3.5 border text-[12px] ${db.storageMode?.persistent ? 'bg-light-secondary-container/60 border-light-secondary/30 text-light-on-secondary-container' : 'bg-light-error-container border-light-error/25 text-light-on-error-container'}">
          <p class="font-label">Database Status</p>
          <p class="mt-0.5">${API.esc(db.storageMode?.label || 'Local File')}</p>
        </div>
        <h2 class="font-headline text-headline-sm">Change Admin Password</h2>
        <p class="text-body-sm text-light-on-surface-variant">Keep Dr. Ashok Panwar's admin panel secure.</p>
        <div>
          <label class="block font-label text-label-sm mb-1">Current Password</label>
          <input name="currentPassword" type="password" required class="w-full rounded-lg border-light-outline-variant text-body-md" />
        </div>
        <div>
          <label class="block font-label text-label-sm mb-1">New Password (min 6 chars)</label>
          <input name="newPassword" type="password" required minlength="6" class="w-full rounded-lg border-light-outline-variant text-body-md" />
        </div>
        <button type="submit" class="w-full py-2.5 rounded-full bg-light-secondary text-white font-label text-label-md hover:opacity-90">
          Update Password
        </button>
      </form>
    </div>
  `;
}

function bindSettingsForms() {
  document.getElementById('settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = Object.fromEntries(fd.entries());
    try {
      await API.request('/api/admin/settings', { method: 'PATCH', body });
      API.toast('Clinic settings saved!', 'success');
      loadAdminData();
    } catch (err) {
      API.toast(err.message, 'error');
    }
  });

  document.getElementById('pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await API.request('/api/auth/change-password', { method: 'POST', body: Object.fromEntries(fd.entries()) });
      API.toast('Admin password updated!', 'success');
      e.target.reset();
    } catch (err) {
      API.toast(err.message, 'error');
    }
  });
}

// ================= QUICK INLINE ACTIONS =================
window.quickSavePrice = async function (resource, id) {
  const prefix = resource === 'pets' ? 'pet' : 'srv';
  const val = document.getElementById(`${prefix}-price-${id}`).value;
  try {
    await API.request(`/api/admin/${resource}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { price: Number(val) } });
    API.toast(`Price updated to ${API.formatINR(val)}`, 'success');
    loadAdminData();
  } catch (err) {
    API.toast(err.message, 'error');
  }
};

window.quickSaveAccessory = async function (id) {
  const price = document.getElementById(`acc-price-${id}`).value;
  const stock = document.getElementById(`acc-stock-${id}`).value;
  try {
    await API.request(`/api/admin/accessories/${encodeURIComponent(id)}`, { method: 'PATCH', body: { price: Number(price), stock: Number(stock) } });
    API.toast('Price & stock updated!', 'success');
    loadAdminData();
  } catch (err) {
    API.toast(err.message, 'error');
  }
};

window.quickUpdateStatus = async function (resource, id, status) {
  try {
    await API.request(`/api/admin/${resource}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } });
    API.toast(`Status set to ${status}`, 'success');
    loadAdminData();
  } catch (err) {
    API.toast(err.message, 'error');
  }
};

window.updateEntityStatus = async function (resource, id, status) {
  try {
    await API.request(`/api/admin/${resource}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } });
    API.toast(`Updated ${id} → ${status}`, 'success');
    loadAdminData();
  } catch (err) {
    API.toast(err.message, 'error');
  }
};

window.updateOrderPaymentStatus = async function (id, paymentStatus) {
  try {
    await API.request(`/api/admin/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: { paymentStatus } });
    API.toast(`Payment status for ${id} → ${paymentStatus}`, 'success');
    loadAdminData();
  } catch (err) {
    API.toast(err.message, 'error');
  }
};

function renderMessagesTab() {
  const msgs = db.messages || [];
  if (!msgs.length) {
    return `<div class="p-12 text-center rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant">No contact messages yet.</div>`;
  }
  return `
    <div class="grid grid-cols-1 gap-4">
      ${msgs.map(m => `
        <div class="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-mono text-mono-sm font-bold">${API.esc(m.id)}</span>
                <span class="font-label text-label-lg">${API.esc(m.name)}</span>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-label bg-light-surface-container-low border border-light-outline-variant">${API.esc(m.topic)}</span>
              </div>
              <p class="text-[12px] text-light-on-surface-variant mt-0.5">${API.esc(m.email)} • ${API.esc(m.phone)} • ${API.timeAgo(m.createdAt)}</p>
            </div>
            <select onchange="updateEntityStatus('messages', '${API.esc(m.id)}', this.value)" class="rounded-full border-light-outline-variant text-[12px] font-label py-1 pl-3 pr-7 status-${API.esc(m.status)}">
              ${['new', 'replied', 'closed'].map(st => `<option value="${st}" ${m.status === st ? 'selected' : ''}>${API.statusLabel(st)}</option>`).join('')}
            </select>
          </div>
          <p class="text-body-sm text-light-on-surface bg-light-surface-container-low rounded-lg p-3">${API.esc(m.message)}</p>
          <div class="flex flex-wrap gap-2">
            <a href="${API.telHref(m.phone)}" class="px-4 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-label-sm">Call</a>
            <a href="${API.whatsappHref(m.phone, `Hello ${m.name}, replying to your PetShopAP message (${m.id}) — Dr. Ashok Panwar.`)}" target="_blank" class="px-4 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm">Reply on WhatsApp</a>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

window.deleteCatalogItem = async function (resource, id, name) {
  if (!confirm(`Delete "${name}" permanently? This will remove it from the storefront.`)) return;
  try {
    await API.request(`/api/admin/${resource}/${encodeURIComponent(id)}`, { method: 'DELETE' });
    API.toast(`Deleted "${name}"`, 'success');
    loadAdminData();
  } catch (err) {
    API.toast(err.message, 'error');
  }
};

window.sendCartReminder = async function (userId) {
  try {
    await API.request(`/api/admin/carts/${encodeURIComponent(userId)}/reminder`, { method: 'POST' });
    API.toast('Care reminder logged!', 'success');
    loadAdminData();
  } catch (err) {
    API.toast(err.message, 'error');
  }
};

// ================= CRUD MODALS & IMAGE UPLOAD =================
function openCrudModal(title, html) {
  document.getElementById('crud-modal-title').textContent = title;
  document.getElementById('crud-modal-body').innerHTML = html;
  document.getElementById('crud-modal').removeAttribute('hidden');
}

window.closeCrudModal = function () {
  document.getElementById('crud-modal').setAttribute('hidden', '');
};

async function handleImageFileUpload(fileInput, targetInputId) {
  const file = fileInput.files?.[0];
  if (!file) return;
  if (file.size > 4 * 1024 * 1024) {
    return API.toast('Image must be under 4 MB.', 'error');
  }
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const res = await API.request('/api/admin/upload', { method: 'POST', body: { dataUrl: reader.result } });
      document.getElementById(targetInputId).value = res.url;
      API.toast('Image uploaded!', 'success');
    } catch (err) {
      API.toast(err.message, 'error');
    }
  };
  reader.readAsDataURL(file);
}
window.handleImageFileUpload = handleImageFileUpload;

window.openPetForm = function (id) {
  const p = id ? db.pets.find(x => x.id === id) : {
    name: '', species: 'Dog', breed: '', listingType: 'adopt', price: 0, age: '', gender: 'Male',
    city: db.settings.clinicCity, vaccinated: true, sterilized: false, kciRegistered: false,
    status: 'available', image: '/images/pet-bruno.jpg', description: ''
  };
  openCrudModal(id ? `Edit Pet: ${p.name}` : 'Add New Pet', `
    <form id="pet-crud-form" class="flex flex-col gap-3.5">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label class="block font-label text-label-sm mb-1">Pet Name</label><input name="name" required value="${API.esc(p.name)}" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Breed</label><input name="breed" required value="${API.esc(p.breed)}" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Species</label>
          <select name="species" class="w-full rounded-lg border-light-outline-variant text-body-sm">
            ${['Dog', 'Cat', 'Rabbit', 'Bird', 'Other'].map(sp => `<option ${p.species === sp ? 'selected' : ''}>${sp}</option>`).join('')}
          </select>
        </div>
        <div><label class="block font-label text-label-sm mb-1">Listing Type</label>
          <select name="listingType" class="w-full rounded-lg border-light-outline-variant text-body-sm">
            <option value="adopt" ${p.listingType === 'adopt' ? 'selected' : ''}>Adopt</option>
            <option value="buy" ${p.listingType === 'buy' ? 'selected' : ''}>Buy / Rehome</option>
          </select>
        </div>
        <div><label class="block font-label text-label-sm mb-1">Price (₹)</label><input name="price" type="number" min="0" value="${p.price}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Status</label>
          <select name="status" class="w-full rounded-lg border-light-outline-variant text-body-sm">
            ${['available', 'reserved', 'adopted', 'sold'].map(st => `<option value="${st}" ${p.status === st ? 'selected' : ''}>${API.statusLabel(st)}</option>`).join('')}
          </select>
        </div>
        <div><label class="block font-label text-label-sm mb-1">Age</label><input name="age" value="${API.esc(p.age)}" placeholder="e.g. 4 months" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">City</label><input name="city" value="${API.esc(p.city)}" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
      </div>
      <div class="flex flex-wrap gap-4 text-body-sm">
        <label class="inline-flex items-center gap-1.5"><input name="vaccinated" type="checkbox" ${p.vaccinated ? 'checked' : ''} class="rounded text-light-secondary" /> Vaccinated</label>
        <label class="inline-flex items-center gap-1.5"><input name="sterilized" type="checkbox" ${p.sterilized ? 'checked' : ''} class="rounded text-light-secondary" /> Sterilized</label>
        <label class="inline-flex items-center gap-1.5"><input name="kciRegistered" type="checkbox" ${p.kciRegistered ? 'checked' : ''} class="rounded text-light-secondary" /> KCI Registered</label>
      </div>
      <div>
        <label class="block font-label text-label-sm mb-1">Photo (URL or Upload)</label>
        <div class="flex gap-2">
          <input id="pet-img-url" name="image" value="${API.esc(p.image)}" class="flex-1 rounded-lg border-light-outline-variant text-body-sm" />
          <label class="px-3.5 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-label-sm cursor-pointer shrink-0 hover:bg-light-surface-container">
            Upload
            <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" onchange="handleImageFileUpload(this, 'pet-img-url')" />
          </label>
        </div>
      </div>
      <div><label class="block font-label text-label-sm mb-1">Description</label><textarea name="description" rows="2" class="w-full rounded-lg border-light-outline-variant text-body-sm">${API.esc(p.description)}</textarea></div>
      <button type="submit" class="w-full py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container">${id ? 'Save Changes' : 'Create Pet Listing'}</button>
    </form>
  `);
  document.getElementById('pet-crud-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = {
      name: f.name.value, breed: f.breed.value, species: f.species.value, listingType: f.listingType.value,
      price: Number(f.price.value), status: f.status.value, age: f.age.value, city: f.city.value,
      vaccinated: f.vaccinated.checked, sterilized: f.sterilized.checked, kciRegistered: f.kciRegistered.checked,
      image: f.image.value, description: f.description.value
    };
    try {
      await API.request(id ? `/api/admin/pets/${encodeURIComponent(id)}` : '/api/admin/pets', { method: id ? 'PATCH' : 'POST', body });
      closeCrudModal();
      API.toast(id ? 'Pet updated!' : 'New pet added!', 'success');
      loadAdminData();
    } catch (err) {
      API.toast(err.message, 'error');
    }
  });
};

window.openAccessoryForm = function (id) {
  const a = id ? db.accessories.find(x => x.id === id) : {
    name: '', category: 'Nutrition', subtitle: '', price: 499, stock: 10, image: '/images/acc-bed.jpg', description: ''
  };
  openCrudModal(id ? `Edit Accessory: ${a.name}` : 'Add New Accessory', `
    <form id="acc-crud-form" class="flex flex-col gap-3.5">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label class="block font-label text-label-sm mb-1">Product Name</label><input name="name" required value="${API.esc(a.name)}" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Category</label><input name="category" value="${API.esc(a.category)}" placeholder="Nutrition / Grooming / Bedding" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Price (₹)</label><input name="price" type="number" min="0" required value="${a.price}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Stock Qty</label><input name="stock" type="number" min="0" required value="${a.stock}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-sm" /></div>
      </div>
      <div><label class="block font-label text-label-sm mb-1">Short Subtitle</label><input name="subtitle" value="${API.esc(a.subtitle)}" placeholder="e.g. Washable cotton • Large" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
      <div>
        <label class="block font-label text-label-sm mb-1">Photo (URL or Upload)</label>
        <div class="flex gap-2">
          <input id="acc-img-url" name="image" value="${API.esc(a.image)}" class="flex-1 rounded-lg border-light-outline-variant text-body-sm" />
          <label class="px-3.5 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-label-sm cursor-pointer shrink-0 hover:bg-light-surface-container">
            Upload
            <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" onchange="handleImageFileUpload(this, 'acc-img-url')" />
          </label>
        </div>
      </div>
      <div><label class="block font-label text-label-sm mb-1">Description</label><textarea name="description" rows="2" class="w-full rounded-lg border-light-outline-variant text-body-sm">${API.esc(a.description)}</textarea></div>
      <button type="submit" class="w-full py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container">${id ? 'Save Changes' : 'Add Accessory'}</button>
    </form>
  `);
  document.getElementById('acc-crud-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = {
      name: f.name.value, category: f.category.value, subtitle: f.subtitle.value,
      price: Number(f.price.value), stock: Number(f.stock.value), image: f.image.value, description: f.description.value
    };
    try {
      await API.request(id ? `/api/admin/accessories/${encodeURIComponent(id)}` : '/api/admin/accessories', { method: id ? 'PATCH' : 'POST', body });
      closeCrudModal();
      API.toast(id ? 'Accessory updated!' : 'Accessory added!', 'success');
      loadAdminData();
    } catch (err) {
      API.toast(err.message, 'error');
    }
  });
};

window.openServiceForm = function (id) {
  const s = id ? db.services.find(x => x.id === id) : {
    name: '', category: 'Consultation', price: 700, duration: '30 mins', homeVisit: true, image: '/images/hero-vet.jpg', description: ''
  };
  openCrudModal(id ? `Edit Service: ${s.name}` : 'Add New Veterinary Service', `
    <form id="srv-crud-form" class="flex flex-col gap-3.5">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label class="block font-label text-label-sm mb-1">Service Name</label><input name="name" required value="${API.esc(s.name)}" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Category</label><input name="category" value="${API.esc(s.category)}" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Service Fee (₹)</label><input name="price" type="number" min="0" required value="${s.price}" class="w-full rounded-lg border-light-outline-variant font-mono text-body-sm" /></div>
        <div><label class="block font-label text-label-sm mb-1">Duration</label><input name="duration" value="${API.esc(s.duration)}" placeholder="e.g. 40 mins" class="w-full rounded-lg border-light-outline-variant text-body-sm" /></div>
      </div>
      <label class="inline-flex items-center gap-2 text-body-sm"><input name="homeVisit" type="checkbox" ${s.homeVisit ? 'checked' : ''} class="rounded text-light-secondary" /> Available as Home Visit (within ${db.settings.serviceRadiusKm} km)</label>
      <div>
        <label class="block font-label text-label-sm mb-1">Photo (URL or Upload)</label>
        <div class="flex gap-2">
          <input id="srv-img-url" name="image" value="${API.esc(s.image)}" class="flex-1 rounded-lg border-light-outline-variant text-body-sm" />
          <label class="px-3.5 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-label-sm cursor-pointer shrink-0 hover:bg-light-surface-container">
            Upload
            <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" onchange="handleImageFileUpload(this, 'srv-img-url')" />
          </label>
        </div>
      </div>
      <div><label class="block font-label text-label-sm mb-1">Description</label><textarea name="description" rows="2" class="w-full rounded-lg border-light-outline-variant text-body-sm">${API.esc(s.description)}</textarea></div>
      <button type="submit" class="w-full py-2.5 rounded-full bg-light-secondary text-white font-label text-label-md hover:opacity-90">${id ? 'Save Changes' : 'Add Service'}</button>
    </form>
  `);
  document.getElementById('srv-crud-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = {
      name: f.name.value, category: f.category.value, price: Number(f.price.value),
      duration: f.duration.value, homeVisit: f.homeVisit.checked, image: f.image.value, description: f.description.value
    };
    try {
      await API.request(id ? `/api/admin/services/${encodeURIComponent(id)}` : '/api/admin/services', { method: id ? 'PATCH' : 'POST', body });
      closeCrudModal();
      API.toast(id ? 'Service updated!' : 'Service added!', 'success');
      loadAdminData();
    } catch (err) {
      API.toast(err.message, 'error');
    }
  });
};

// Wire navigation
document.querySelectorAll('.admin-nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchAdminTab(btn.getAttribute('data-tab')));
});

document.getElementById('admin-logout-btn').addEventListener('click', async () => {
  await API.request('/api/auth/logout', { method: 'POST' });
  window.location.href = '/admin-login';
});

loadAdminData();
