// ============================================================================
// Shared helpers: API calls, auth guard, toast notifications, formatting
// ============================================================================

const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('bb_token');
}

function requireAuth() {
  if (!getToken()) {
    window.location.href = 'index.html';
  }
}

async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 || res.status === 403) {
    localStorage.removeItem('bb_token');
    localStorage.removeItem('bb_admin');
    window.location.href = 'index.html';
    return null;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Something went wrong.');
  }
  return data;
}

function logout() {
  localStorage.removeItem('bb_token');
  localStorage.removeItem('bb_admin');
  window.location.href = 'index.html';
}

function showToast(message, type = 'default') {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.className = 'show' + (type !== 'default' ? ' ' + type : '');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.className = ''; }, 3200);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function bloodGroupBadge(group, extraClass = '') {
  return `<span class="drop-badge ${extraClass}">${group}</span>`;
}

function statusBadge(status) {
  const cls = status.toLowerCase();
  return `<span class="badge ${cls}">${status}</span>`;
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function initAdminName() {
  const admin = JSON.parse(localStorage.getItem('bb_admin') || '{}');
  const el = document.getElementById('adminName');
  if (el && admin.fullName) el.textContent = admin.fullName;
}

function initMobileMenu() {
  const toggle = document.getElementById('menuToggle');
  const sidebar = document.querySelector('.sidebar');
  if (toggle && sidebar) {
    toggle.addEventListener('click', () => sidebar.classList.toggle('open'));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initAdminName();
  initMobileMenu();
});
