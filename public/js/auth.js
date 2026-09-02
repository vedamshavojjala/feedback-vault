/**
 * Shared Authentication and Navigation Helpers for Feedback Vault
 */

const AUTH_CONFIG = {
  TOKEN_KEY: 'fv_token',
  USER_KEY: 'fv_user'
};

const Auth = {
  getToken() {
    return localStorage.getItem(AUTH_CONFIG.TOKEN_KEY);
  },

  getUser() {
    try {
      const userStr = localStorage.getItem(AUTH_CONFIG.USER_KEY);
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  setAuth(token, user) {
    localStorage.setItem(AUTH_CONFIG.TOKEN_KEY, token);
    localStorage.setItem(AUTH_CONFIG.USER_KEY, JSON.stringify(user));
  },

  clearAuth() {
    localStorage.removeItem(AUTH_CONFIG.TOKEN_KEY);
    localStorage.removeItem(AUTH_CONFIG.USER_KEY);
  },

  isAuthenticated() {
    return !!this.getToken();
  },

  isAdmin() {
    const user = this.getUser();
    return user && user.role === 'admin';
  },

  logout() {
    this.clearAuth();
    window.location.href = '/login.html';
  },

  /**
   * Wrapper for fetch that injects Authorization header
   * and handles 401 unauthorized responses
   */
  async fetchWithAuth(url, options = {}) {
    const token = this.getToken();
    const headers = {
      ...(options.headers || {})
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
      // Session expired or invalid token
      this.clearAuth();
      const currentPath = encodeURIComponent(window.location.pathname);
      window.location.href = `/login.html?expired=1&redirect=${currentPath}`;
    }

    return response;
  },

  /**
   * Guards protected pages
   */
  guardRoute(adminOnly = false) {
    if (!this.isAuthenticated()) {
      const currentPath = encodeURIComponent(window.location.pathname);
      window.location.href = `/login.html?redirect=${currentPath}`;
      return false;
    }

    if (adminOnly && !this.isAdmin()) {
      alert('Access forbidden. You do not have administrator permissions.');
      window.location.href = '/dashboard.html';
      return false;
    }

    return true;
  },

  /**
   * Injects modern, responsive navigation header
   */
  renderNavbar(activePage = '') {
    const navContainer = document.getElementById('navbar');
    if (!navContainer) return;

    const user = this.getUser();
    const loggedIn = this.isAuthenticated();
    const admin = this.isAdmin();

    navContainer.className = 'site-header';
    navContainer.innerHTML = `
      <div class="nav-inner">
        <a href="/index.html" class="nav-brand">
          <svg class="brand-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
          <span class="brand-text">Feedback<span class="brand-accent">Vault</span></span>
        </a>

        <nav class="nav-links" id="navLinks">
          <a href="/index.html" class="nav-link ${activePage === 'submit' ? 'active' : ''}">Submit Feedback</a>
          ${loggedIn ? `<a href="/dashboard.html" class="nav-link ${activePage === 'dashboard' ? 'active' : ''}">My Dashboard</a>` : ''}
          ${admin ? `<a href="/admin.html" class="nav-link ${activePage === 'admin' ? 'active' : ''}"><span class="badge badge-admin-nav">Admin Portal</span></a>` : ''}
        </nav>

        <div class="nav-auth">
          ${loggedIn ? `
            <div class="user-profile-badge">
              <div class="avatar">${escapeHtml(user.name.charAt(0).toUpperCase())}</div>
              <div class="user-info">
                <span class="user-name">${escapeHtml(user.name)}</span>
                <span class="user-role-tag ${admin ? 'role-admin' : 'role-user'}">${admin ? 'Admin' : 'User'}</span>
              </div>
            </div>
            <button id="logoutBtn" class="btn btn-secondary btn-sm" title="Log out">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              <span>Logout</span>
            </button>
          ` : `
            <a href="/login.html" class="btn btn-secondary btn-sm ${activePage === 'login' ? 'active' : ''}">Log In</a>
            <a href="/register.html" class="btn btn-primary btn-sm ${activePage === 'register' ? 'active' : ''}">Register</a>
          `}
        </div>
      </div>
    `;

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        Auth.logout();
      });
    }
  }
};

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

window.Auth = Auth;
window.escapeHtml = escapeHtml;
