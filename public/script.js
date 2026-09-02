document.addEventListener('DOMContentLoaded', () => {
  Auth.renderNavbar('submit');

  const form = document.getElementById('feedbackForm');
  const statusAlert = document.getElementById('statusAlert');
  const statusLegacy = document.getElementById('status');
  const submitBtn = document.getElementById('submitBtn');
  const btnText = document.getElementById('btnText');
  const userNotice = document.getElementById('userNotice');
  const userNoticeText = document.getElementById('userNoticeText');
  const dashboardLinkContainer = document.getElementById('dashboardLinkContainer');

  const user = Auth.getUser();

  if (user) {
    if (form.name && !form.name.value) form.name.value = user.name;
    if (form.email && !form.email.value) form.email.value = user.email;

    if (userNotice && userNoticeText) {
      userNoticeText.textContent = `Submitting as ${user.name} (${user.email}). Feedback will be linked to your account.`;
      userNotice.style.display = 'flex';
    }

    if (dashboardLinkContainer) {
      dashboardLinkContainer.style.display = 'block';
    }
  }

  function showStatus(message, isError = false) {
    if (statusAlert) {
      statusAlert.textContent = message;
      statusAlert.className = `alert ${isError ? 'alert-danger' : 'alert-success'}`;
      statusAlert.style.display = 'flex';
    }

    if (statusLegacy) {
      statusLegacy.textContent = message;
      statusLegacy.style.color = isError ? 'red' : 'green';
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (statusAlert) statusAlert.style.display = 'none';

    const data = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      feedback: form.feedback.value.trim()
    };

    if (!data.name) {
      showStatus('Please enter your name.', true);
      return;
    }

    if (!data.email) {
      showStatus('Please enter a valid email address.', true);
      return;
    }

    if (!data.feedback) {
      showStatus('Please enter your feedback comments.', true);
      return;
    }

    submitBtn.disabled = true;
    if (btnText) btnText.textContent = 'Submitting...';

    try {
      const headers = { 'Content-Type': 'application/json' };
      const token = Auth.getToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify(data)
      });

      const result = await response.json().catch(() => ({}));

      if (response.ok) {
        showStatus('Feedback submitted successfully!', false);
        form.feedback.value = '';

        // If not logged in, clear name and email as well
        if (!user) {
          form.name.value = '';
          form.email.value = '';
        }
      } else {
        showStatus(result.error || 'Error submitting feedback.', true);
      }
    } catch (error) {
      console.error('Submission error:', error);
      showStatus('Error connecting to server.', true);
    } finally {
      submitBtn.disabled = false;
      if (btnText) btnText.textContent = 'Submit Feedback';
    }
  });
});
