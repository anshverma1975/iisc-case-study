// Shared state, the Axios client and small helpers.
const SCHOOLS = ['A', 'B', 'C'];
const Pages = {};

const store = Vue.reactive({ user: null, flashes: [], pending: [] });

// Messages are shown on the next page after a redirect, like Flask's flash().
function flash(message, category = 'success') {
  store.pending.push({ message, category });
}
function showFlash(message, category = 'danger') {
  store.flashes = [{ message, category }];
  window.scrollTo(0, 0);
}

const api = axios.create({ baseURL: '/api' });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers['Authentication-Token'] = token;
  return config;
});

function signOut() {
  localStorage.removeItem('token');
  store.user = null;
}

// Runs a request and turns a failure into an on-screen message. Returns true on success.
async function attempt(action) {
  try {
    await action();
    return true;
  } catch (e) {
    const response = e.response;
    if (response && response.status === 401 && store.user) {
      signOut();
      flash('Please log in to continue.', 'warning');
      router.push('/login');
    } else {
      showFlash((response && response.data && response.data.error) || 'Something went wrong. Please try again.');
    }
    return false;
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parts(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, month: MONTHS[m - 1], d: String(d).padStart(2, '0'), day: DAYS[new Date(y, m - 1, d).getDay()] };
}
const fmt = {
  date(iso) { const p = parts(iso); return `${p.d} ${p.month} ${p.y}`; },      // 05 Aug 2026
  short(iso) { const p = parts(iso); return `${p.day}, ${p.d} ${p.month}`; },  // Wed, 05 Aug
  long(iso) { const p = parts(iso); return `${p.day}, ${p.d} ${p.month} ${p.y}`; }
};

function todayStr() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function closeModal(id) {
  const element = document.getElementById(id);
  if (element) bootstrap.Modal.getOrCreateInstance(element).hide();
}
