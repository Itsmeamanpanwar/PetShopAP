// Shared helper utilities for PetShopAP frontend
window.PanwarAPI = {
  async request(path, options = {}) {
    const opts = {
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Original-Path': path,
        ...(options.headers || {})
      },
      ...options
    };
    if (opts.body && typeof opts.body !== 'string') {
      opts.body = JSON.stringify(opts.body);
    }
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  },

  esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  formatINR(amount) {
    const n = Number(amount) || 0;
    const hasFraction = Math.abs(n - Math.round(n)) > 0.001;
    return '₹' + n.toLocaleString('en-IN', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0
    });
  },

  timeAgo(iso) {
    if (!iso) return '—';
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  },

  formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  },

  telHref(phone) {
    return 'tel:' + String(phone || '').replace(/[^+\d]/g, '');
  },

  whatsappHref(phone, text = '') {
    const digits = String(phone || '').replace(/\D/g, '');
    const full = digits.length === 10 ? '91' + digits : digits;
    return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
  },

  statusLabel(s) {
    if (!s) return '';
    return String(s).charAt(0).toUpperCase() + String(s).slice(1);
  },

  toast(message, type = 'info') {
    let container = document.getElementById('pp-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'pp-toast-container';
      container.className = 'fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none';
      document.body.appendChild(container);
    }
    const colors = type === 'error'
      ? 'bg-light-error text-white'
      : type === 'success'
        ? 'bg-light-secondary text-white'
        : 'bg-light-primary text-white';
    const icon = type === 'error' ? 'error' : type === 'success' ? 'check_circle' : 'pets';
    const el = document.createElement('div');
    el.className = `toast-enter pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-body-sm font-label ${colors}`;
    el.innerHTML = `<span class="material-symbols-outlined text-[18px] shrink-0">${icon}</span><span class="leading-snug">${this.esc(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 3600);
  }
};
