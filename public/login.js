document.addEventListener('DOMContentLoaded', () => {
  Auth.renderNavbar('login');

  // If already logged in, redirect
  if (Auth.isAuthenticated()) {
    if (Auth.isAdmin()) {
      window.location.href = '/admin.html';
    } else {
      window.location.href = '/dashboard.html';
    }
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const alertBox = document.getElementById('alertBox');
  if (params.get('expired')) {
    showAlert('Your session has expired. Please log in again.', 'info');
  }

  const form = document.getElementById('loginForm');
  const submitBtn = document.getElementById('submitBtn');
  const btnText = document.getElementById('btnText');

  function showAlert(message, type = 'danger') {
    alertBox.textContent = message;
    alertBox.className = `alert alert-${type}`;
    alertBox.style.display = 'flex';
  }

  function hideAlert() {
    alertBox.style.display = 'none';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();

    const email = form.email.value.trim();
    const password = form.password.value;

    if (!email || !password) {
      showAlert('Please enter both email and password.');
      return;
    }

    submitBtn.disabled = true;
    btnText.textContent = 'Logging in...';

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (response.ok && data.token) {
        Auth.setAuth(data.token, data.user);

        // Redirect based on role or explicit redirect param
        const redirectParam = params.get('redirect');
        if (redirectParam) {
          window.location.href = decodeURIComponent(redirectParam);
        } else if (data.user.role === 'admin') {
          window.location.href = '/admin.html';
        } else {
          window.location.href = '/dashboard.html';
        }
      } else {
        showAlert(data.error || 'Invalid email or password.');
      }
    } catch (err) {
      console.error('Login request error:', err);
      showAlert('Unable to connect to the server. Please try again.');
    } finally {
      submitBtn.disabled = false;
      btnText.textContent = 'Log In';
    }
  });
});
