document.addEventListener('DOMContentLoaded', () => {
  // Enforce authentication
  if (!Auth.guardRoute()) return;

  Auth.renderNavbar('dashboard');

  const user = Auth.getUser();
  if (user) {
    const welcomeTitle = document.getElementById('welcomeTitle');
    const userSubtitle = document.getElementById('userSubtitle');
    const userRoleBadge = document.getElementById('userRoleBadge');

    if (welcomeTitle) welcomeTitle.textContent = `Welcome, ${user.name}!`;
    if (userSubtitle) userSubtitle.textContent = `Logged in as ${user.email}. Here are your submitted feedbacks:`;
    if (userRoleBadge) {
      userRoleBadge.textContent = user.role === 'admin' ? 'Administrator' : 'Standard User';
      userRoleBadge.className = `stat-value ${user.role === 'admin' ? 'role-admin' : 'role-user'}`;
    }
  }

  const feedbackCount = document.getElementById('feedbackCount');
  const loadingState = document.getElementById('loadingState');
  const emptyState = document.getElementById('emptyState');
  const feedbackGrid = document.getElementById('feedbackGrid');
  const alertBox = document.getElementById('alertBox');

  const detailModal = document.getElementById('detailModal');
  const modalFeedbackText = document.getElementById('modalFeedbackText');
  const modalDate = document.getElementById('modalDate');
  const closeDetailModal = document.getElementById('closeDetailModal');
  const closeDetailBtn = document.getElementById('closeDetailBtn');

  function closeModal() {
    if (detailModal) detailModal.close();
  }

  if (closeDetailModal) closeDetailModal.addEventListener('click', closeModal);
  if (closeDetailBtn) closeDetailBtn.addEventListener('click', closeModal);

  // Close modal when clicking outside
  if (detailModal) {
    detailModal.addEventListener('click', (e) => {
      const rect = detailModal.getBoundingClientRect();
      const isInDialog = (
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width
      );
      if (!isInDialog) detailModal.close();
    });
  }

  function showAlert(message, type = 'danger') {
    if (!alertBox) return;
    alertBox.textContent = message;
    alertBox.className = `alert alert-${type}`;
    alertBox.style.display = 'flex';
  }

  let userFeedbacks = [];

  async function loadUserFeedback() {
    loadingState.style.display = 'flex';
    emptyState.style.display = 'none';
    feedbackGrid.style.display = 'none';

    try {
      const response = await Auth.fetchWithAuth('/api/feedback/user');
      const data = await response.json();

      if (response.ok) {
        userFeedbacks = data.feedbacks || [];
        feedbackCount.textContent = userFeedbacks.length;

        if (userFeedbacks.length === 0) {
          emptyState.style.display = 'block';
        } else {
          renderFeedbacks(userFeedbacks);
          feedbackGrid.style.display = 'grid';
        }
      } else {
        showAlert(data.error || 'Failed to load your feedback records.');
      }
    } catch (err) {
      console.error('Error fetching user feedbacks:', err);
      showAlert('Connection error while fetching your feedback.');
    } finally {
      loadingState.style.display = 'none';
    }
  }

  function renderFeedbacks(feedbacks) {
    feedbackGrid.innerHTML = '';

    feedbacks.forEach((fb, index) => {
      const card = document.createElement('div');
      card.className = 'feedback-card';

      const dateStr = new Date(fb.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      // Snippet of feedback text
      const isLong = fb.feedback.length > 180;
      const snippet = isLong ? fb.feedback.substring(0, 180) + '...' : fb.feedback;

      card.innerHTML = `
        <div>
          <div class="feedback-card-header">
            <span class="badge badge-verified-user">My Submission</span>
            <time title="${new Date(fb.createdAt).toISOString()}">${dateStr}</time>
          </div>
          <div class="feedback-card-body">${escapeHtml(snippet)}</div>
        </div>
        <div class="feedback-card-footer">
          <span>Submitted by: <strong>${escapeHtml(fb.name)}</strong></span>
          ${isLong ? `<button type="button" class="btn btn-secondary btn-sm view-details-btn" data-index="${index}">View Full</button>` : ''}
        </div>
      `;

      feedbackGrid.appendChild(card);
    });

    // Attach click listeners for View Details
    document.querySelectorAll('.view-details-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const index = btn.getAttribute('data-index');
        const fb = feedbacks[index];
        if (fb && detailModal) {
          modalFeedbackText.textContent = fb.feedback;
          modalDate.textContent = `Submitted on ${new Date(fb.createdAt).toLocaleString()}`;
          detailModal.showModal();
        }
      });
    });
  }

  loadUserFeedback();
});
