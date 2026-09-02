document.addEventListener('DOMContentLoaded', () => {
  Auth.renderNavbar('register');

  // If already logged in, redirect
  if (Auth.isAuthenticated()) {
    window.location.href = '/dashboard.html';
    return;
  }

  const form = document.getElementById('registerForm');
  const alertBox = document.getElementById('alertBox');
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

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;

    if (!name || name.length < 2) {
      showAlert('Name must be at least 2 characters long.');
      return;
    }

    if (!email) {
      showAlert('Please enter a valid email address.');
      return;
    }

    if (!password || password.length < 6) {
      showAlert('Password must be at least 6 characters long.');
      return;
    }

    submitBtn.disabled = true;
    btnText.textContent = 'Creating account...';

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await response.json();

      if (response.ok && data.token) {
        Auth.setAuth(data.token, data.user);
        window.location.href = '/dashboard.html';
      } else {
        showAlert(data.error || 'Registration failed. Please check your information.');
      }
    } catch (err) {
      console.error('Registration request error:', err);
      showAlert('Unable to connect to the server. Please try again.');
    } finally {
      submitBtn.disabled = false;
      btnText.textContent = 'Create Account';
    }
  });
});
