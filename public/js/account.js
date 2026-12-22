const API = window.PanwarAPI;

async function loadAccount() {
  try {
    const data = await API.request('/api/my-account');
    const u = data.user;
    document.getElementById('acc-greeting').textContent = `Welcome, ${u.name}`;
    if (u.role === 'admin') {
      document.getElementById('acc-admin-btn').removeAttribute('hidden');
    }

    document.getElementById('stat-orders').textContent = String(data.orders.length);
    document.getElementById('stat-inquiries').textContent = String(data.inquiries.length);
    document.getElementById('stat-bookings').textContent = String(data.bookings.length);
    document.getElementById('stat-cart').textContent = String((data.cart.items || []).reduce((s, i) => s + i.qty, 0));

    document.getElementById('pf-name').value = u.name || '';
    document.getElementById('pf-phone').value = u.phone || '';
    document.getElementById('pf-city').value = u.city || '';
    document.getElementById('pf-pincode').value = u.pincode || '';
    document.getElementById('pf-address').value = u.address || '';

    // Orders
    const ordEl = document.getElementById('my-orders-list');
    ordEl.innerHTML = data.orders.length
      ? data.orders.map(o => `
        <div class="p-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-mono text-mono-sm font-bold">${API.esc(o.id)}</span>
              <span class="text-body-sm text-light-on-surface-variant ml-2">${API.formatDate(o.createdAt)} • ${API.esc(o.city)} (${API.esc(o.pincode)})</span>
            </div>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold status-${API.esc(o.status)}">${API.statusLabel(o.status)}</span>
          </div>
          <p class="text-body-sm text-light-on-surface">${o.items.map(i => `${i.qty}× ${API.esc(i.name)}`).join(', ')}</p>
          <div class="flex flex-wrap items-center justify-between gap-2 text-body-sm pt-2 border-t border-light-outline-variant">
            <span class="text-light-on-surface-variant">${API.esc(o.paymentMethod)}${o.paymentRef ? ` • <span class="font-mono text-[11px]">${API.esc(o.paymentRef)}</span>` : ''}${o.gstAmount ? ` • GST ${API.formatINR(o.gstAmount)}` : ''}${o.codCharge > 0 ? ` • COD +${API.formatINR(o.codCharge)}` : ''}</span>
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full text-[11px] font-label status-${API.esc(o.paymentStatus || 'unpaid')}">${API.esc((o.paymentStatus || 'unpaid').replace('_', ' '))}</span>
              <span class="font-mono font-bold text-light-primary">${API.formatINR(o.total)}</span>
            </div>
          </div>
        </div>
      `).join('')
      : `<p class="text-body-sm text-light-on-surface-variant">No orders placed yet. <a href="/#accessories" class="text-light-secondary underline">Browse accessories</a>.</p>`;

    // Inquiries
    const inqEl = document.getElementById('my-inquiries-list');
    inqEl.innerHTML = data.inquiries.length
      ? data.inquiries.map(i => `
        <div class="p-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-label text-label-lg">${API.esc(i.petName)} — ${API.esc(i.petBreed)} <span class="text-light-on-surface-variant font-normal">(${i.listingType === 'adopt' ? 'Adoption' : 'Buy'})</span></span>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold status-${API.esc(i.status)}">${API.statusLabel(i.status)}</span>
          </div>
          <p class="text-body-sm text-light-on-surface-variant">${API.esc(i.id)} • ${API.esc(i.deliveryType)} • ${API.esc(i.clientCity)} • ${API.formatDate(i.createdAt)}</p>
          ${i.notes ? `<p class="text-body-sm text-light-on-surface mt-1">"${API.esc(i.notes)}"</p>` : ''}
        </div>
      `).join('')
      : `<p class="text-body-sm text-light-on-surface-variant">No pet requests yet. <a href="/#pets" class="text-light-secondary underline">Meet available pets</a>.</p>`;

    // Bookings
    const bkEl = document.getElementById('my-bookings-list');
    bkEl.innerHTML = data.bookings.length
      ? data.bookings.map(b => `
        <div class="p-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-label text-label-lg">${API.esc(b.serviceName)}</span>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold status-${API.esc(b.status)}">${API.statusLabel(b.status)}</span>
          </div>
          <p class="text-body-sm text-light-on-surface-variant">${API.esc(b.preferredDate)} • ${API.esc(b.preferredSlot)} • ${API.esc(b.clientCity)} (~${b.distanceKm} km)</p>
          <div class="flex justify-between text-body-sm pt-1">
            <span class="text-light-on-surface">${API.esc(b.petDetails)}</span>
            <span class="font-mono font-bold">${API.formatINR(b.price)}</span>
          </div>
        </div>
      `).join('')
      : `<p class="text-body-sm text-light-on-surface-variant">No vet services booked yet. <a href="/#services" class="text-light-secondary underline">View services</a>.</p>`;

    // Cart
    const cartEl = document.getElementById('my-cart-list');
    const items = data.cart.items || [];
    cartEl.innerHTML = items.length
      ? items.map(it => `
        <div class="flex items-center gap-3 p-2.5 rounded-lg bg-light-surface-container-low">
          <img src="${API.esc(it.image)}" alt="${API.esc(it.name)}" class="w-12 h-12 rounded-md object-cover bg-white shrink-0" />
          <div class="flex-1 min-w-0">
            <p class="font-label text-label-sm truncate">${API.esc(it.name)}</p>
            <p class="text-[12px] text-light-on-surface-variant">${it.qty} × ${API.formatINR(it.price)}</p>
          </div>
          <span class="font-mono text-mono-sm font-bold">${API.formatINR(it.lineTotal)}</span>
        </div>
      `).join('') + `<a href="/" class="mt-2 w-full text-center py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container">Checkout on Storefront</a>`
      : `<p class="text-body-sm text-light-on-surface-variant">Your cart is empty.</p>`;
  } catch (err) {
    if (err.status === 401) {
      window.location.href = '/login?next=/account';
      return;
    }
    API.toast(err.message, 'error');
  }
}

document.getElementById('profile-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await API.request('/api/auth/profile', {
      method: 'PATCH',
      body: {
        name: document.getElementById('pf-name').value.trim(),
        phone: document.getElementById('pf-phone').value.trim(),
        city: document.getElementById('pf-city').value.trim(),
        pincode: document.getElementById('pf-pincode').value.trim(),
        address: document.getElementById('pf-address').value.trim()
      }
    });
    API.toast('Profile updated!', 'success');
    loadAccount();
  } catch (err) {
    API.toast(err.message, 'error');
  }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await API.request('/api/auth/logout', { method: 'POST' });
  window.location.href = '/';
});

loadAccount();
