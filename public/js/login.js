const API = window.PanwarAPI;

const params = new URLSearchParams(window.location.search);
const nextUrl = params.get('next') || '';
let signupMode = false;
let currentMethod = 'email';

function showFeedback(msg, isError = false) {
  const el = document.getElementById('client-auth-feedback');
  if (!msg) {
    el.setAttribute('hidden', '');
    return;
  }
  el.textContent = msg;
  el.className = isError
    ? 'rounded-lg px-3.5 py-2.5 font-body text-body-sm text-center bg-light-error-container text-light-on-error-container'
    : 'rounded-lg px-3.5 py-2.5 font-body text-body-sm text-center bg-light-secondary-container text-light-on-secondary-container';
  el.removeAttribute('hidden');
}

window.switchClientTab = function (mode) {
  currentMethod = mode;
  signupMode = false;
  showFeedback('');

  const tabEmail = document.getElementById('tab-email');
  const tabPhone = document.getElementById('tab-phone');
  const activeCls = 'py-2 px-4 rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors';
  const idleCls = 'py-2 px-4 rounded-full text-light-on-surface-variant font-label text-label-md transition-colors hover:text-light-on-surface';

  tabEmail.setAttribute('aria-selected', String(mode === 'email'));
  tabPhone.setAttribute('aria-selected', String(mode === 'phone'));
  tabEmail.className = mode === 'email' ? activeCls : idleCls;
  tabPhone.className = mode === 'phone' ? activeCls : idleCls;

  document.getElementById('method-switcher').removeAttribute('hidden');
  document.getElementById('demo-client-hint').removeAttribute('hidden');
  document.getElementById('form-email').hidden = mode !== 'email';
  document.getElementById('form-phone').hidden = mode !== 'phone';
  document.getElementById('form-signup').hidden = true;
  document.getElementById('auth-heading').textContent = 'Welcome back';
  document.getElementById('auth-subheading').textContent = 'Sign in to track your pet inquiries, saved accessories bag, and vet bookings.';
  document.getElementById('footer-prompt').textContent = 'New to PetShopAP?';
  document.getElementById('footer-toggle-btn').textContent = 'Create Account';
};

window.toggleSignupMode = function () {
  if (signupMode) {
    switchClientTab(currentMethod);
    return;
  }
  signupMode = true;
  showFeedback('');
  document.getElementById('method-switcher').setAttribute('hidden', '');
  document.getElementById('demo-client-hint').setAttribute('hidden', '');
  document.getElementById('form-email').hidden = true;
  document.getElementById('form-phone').hidden = true;
  document.getElementById('form-signup').hidden = false;
  document.getElementById('auth-heading').textContent = 'Create account';
  document.getElementById('auth-subheading').textContent = 'Join PetShopAP for all-India pet & accessory delivery and local vet care.';
  document.getElementById('footer-prompt').textContent = 'Already have an account?';
  document.getElementById('footer-toggle-btn').textContent = 'Sign In';
};

window.togglePassword = function (inputId, btn) {
  const input = document.getElementById(inputId);
  const icon = btn.querySelector('.material-symbols-outlined');
  if (!input || !icon) return;
  if (input.type === 'password') {
    input.type = 'text';
    icon.textContent = 'visibility_off';
  } else {
    input.type = 'password';
    icon.textContent = 'visibility';
  }
};

window.showForgotNote = function (event) {
  event.preventDefault();
  showFeedback('Please call or WhatsApp Dr. Ashok Panwar at +91 9837282800 for account recovery.', false);
};

window.fillDemoClient = function () {
  switchClientTab('email');
  document.getElementById('client-email').value = 'ananya@example.com';
  document.getElementById('client-password').value = 'client123';
};

async function init() {
  if (params.get('tab') === 'signup') toggleSignupMode();
  try {
    const boot = await API.request('/api/bootstrap');
    const dl = document.getElementById('login-cities');
    if (dl) {
      dl.innerHTML = (boot.cities || []).map(c => `<option value="${API.esc(c.name)}">${API.esc(c.state)}</option>`).join('');
    }
    if (boot.user && !params.get('force')) {
      window.location.href = boot.user.role === 'admin' ? '/admin' : (nextUrl || '/account');
    }
  } catch {
    // ignore
  }
}

document.getElementById('form-email').addEventListener('submit', async (e) => {
  e.preventDefault();
  showFeedback('');
  try {
    const res = await API.request('/api/auth/login', {
      method: 'POST',
      body: {
        identifier: document.getElementById('client-email').value.trim(),
        password: document.getElementById('client-password').value
      }
    });
    showFeedback(`Signed in! Redirecting to your PetShopAP profile...`, false);
    setTimeout(() => {
      if (nextUrl) window.location.href = nextUrl;
      else window.location.href = res.user.role === 'admin' ? '/admin' : '/';
    }, 350);
  } catch (err) {
    showFeedback(err.message, true);
  }
});

document.getElementById('form-phone').addEventListener('submit', async (e) => {
  e.preventDefault();
  showFeedback('');
  try {
    const res = await API.request('/api/auth/login', {
      method: 'POST',
      body: {
        identifier: document.getElementById('client-phone').value.replace(/\s+/g, ''),
        password: document.getElementById('client-phone-password').value
      }
    });
    showFeedback(`Signed in! Redirecting to your PetShopAP profile...`, false);
    setTimeout(() => {
      if (nextUrl) window.location.href = nextUrl;
      else window.location.href = res.user.role === 'admin' ? '/admin' : '/';
    }, 350);
  } catch (err) {
    showFeedback(err.message, true);
  }
});

document.getElementById('form-signup').addEventListener('submit', async (e) => {
  e.preventDefault();
  showFeedback('');
  try {
    await API.request('/api/auth/register', {
      method: 'POST',
      body: {
        name: document.getElementById('su-name').value.trim(),
        phone: document.getElementById('su-phone').value.trim(),
        email: document.getElementById('su-email').value.trim(),
        city: document.getElementById('su-city').value.trim(),
        pincode: document.getElementById('su-pincode').value.trim(),
        password: document.getElementById('su-password').value
      }
    });
    showFeedback('Account created! Redirecting to PetShopAP...', false);
    setTimeout(() => {
      window.location.href = nextUrl || '/';
    }, 350);
  } catch (err) {
    showFeedback(err.message, true);
  }
});

init();
