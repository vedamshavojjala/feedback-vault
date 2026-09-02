document.addEventListener('DOMContentLoaded', () => {
  // Ensure only authenticated admins can view page
  if (!Auth.guardRoute(true)) return;

  Auth.renderNavbar('admin');

  // DOM Elements
  const totalCountEl = document.getElementById('totalCount');
  const userCountEl = document.getElementById('userCount');
  const guestCountEl = document.getElementById('guestCount');
  const recordsSummaryEl = document.getElementById('recordsSummary');

  const searchInput = document.getElementById('searchInput');
  const filterSelect = document.getElementById('filterSelect');
  const sortSelect = document.getElementById('sortSelect');
  const refreshBtn = document.getElementById('refreshBtn');
  const resetFiltersBtn = document.getElementById('resetFiltersBtn');

  const loadingState = document.getElementById('loadingState');
  const emptyState = document.getElementById('emptyState');
  const tableContainer = document.getElementById('tableContainer');
  const feedbackTbody = document.getElementById('feedbackTbody');
  const alertBox = document.getElementById('alertBox');

  // Detail Modal Elements
  const detailModal = document.getElementById('adminDetailModal');
  const detailAuthor = document.getElementById('detailAuthor');
  const detailEmail = document.getElementById('detailEmail');
  const detailTypeBadge = document.getElementById('detailTypeBadge');
  const detailDate = document.getElementById('detailDate');
  const detailId = document.getElementById('detailId');
  const detailText = document.getElementById('detailText');
  const closeDetailModal = document.getElementById('closeDetailModal');
  const closeDetailBtn = document.getElementById('closeDetailBtn');

  // Delete Modal Elements
  const deleteConfirmModal = document.getElementById('deleteConfirmModal');
  const deleteTargetInfo = document.getElementById('deleteTargetInfo');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const cancelDeleteBtnIcon = document.getElementById('cancelDeleteBtnIcon');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

  let currentFeedbacks = [];
  let pendingDeleteId = null;
  let searchDebounceTimeout = null;

  function showAlert(message, type = 'danger') {
    if (!alertBox) return;
    alertBox.textContent = message;
    alertBox.className = `alert alert-${type}`;
    alertBox.style.display = 'flex';
    setTimeout(() => {
      alertBox.style.display = 'none';
    }, 5000);
  }

  // Load Feedbacks from Backend
  async function loadFeedbacks() {
    loadingState.style.display = 'flex';
    emptyState.style.display = 'none';
    tableContainer.style.display = 'none';

    const search = searchInput.value.trim();
    const filter = filterSelect.value;
    const sort = sortSelect.value;

    const queryParams = new URLSearchParams();
    if (search) queryParams.append('search', search);
    if (filter && filter !== 'all') queryParams.append('filter', filter);
    if (sort) queryParams.append('sort', sort);

    try {
      const response = await Auth.fetchWithAuth(`/api/feedback/admin?${queryParams.toString()}`);
      const data = await response.json();

      if (response.ok) {
        currentFeedbacks = data.feedbacks || [];

        // Update stats
        totalCountEl.textContent = data.totalCount ?? 0;
        userCountEl.textContent = data.userCount ?? 0;
        guestCountEl.textContent = data.guestCount ?? 0;

        recordsSummaryEl.textContent = `Showing ${currentFeedbacks.length} of ${data.totalCount ?? currentFeedbacks.length} feedback submissions`;

        if (currentFeedbacks.length === 0) {
          emptyState.style.display = 'block';
        } else {
          renderTable(currentFeedbacks);
          tableContainer.style.display = 'block';
        }
      } else {
        showAlert(data.error || 'Failed to retrieve feedback records.');
      }
    } catch (err) {
      console.error('Error fetching admin feedbacks:', err);
      showAlert('Connection error while communicating with the server.');
    } finally {
      loadingState.style.display = 'none';
    }
  }

  function renderTable(feedbacks) {
    feedbackTbody.innerHTML = '';

    feedbacks.forEach((fb, index) => {
      const isUser = !!fb.userId;
      const dateFormatted = new Date(fb.createdAt).toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      const snippet = fb.feedback.length > 70 ? fb.feedback.substring(0, 70) + '...' : fb.feedback;

      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${escapeHtml(fb.name)}</strong></td>
        <td><a href="mailto:${escapeHtml(fb.email)}" style="color: var(--primary); text-decoration: none;">${escapeHtml(fb.email)}</a></td>
        <td>
          <span class="badge ${isUser ? 'badge-verified-user' : 'badge-guest'}">
            ${isUser ? 'Registered User' : 'Guest'}
          </span>
        </td>
        <td class="feedback-text-cell" title="${escapeHtml(fb.feedback)}">${escapeHtml(snippet)}</td>
        <td style="white-space: nowrap; font-size: 0.8125rem; color: var(--text-muted);">${dateFormatted}</td>
        <td style="text-align: right; white-space: nowrap;">
          <button type="button" class="btn btn-secondary btn-sm action-view" data-index="${index}" title="View Details">
            View
          </button>
          <button type="button" class="btn btn-danger-outline btn-sm action-delete" data-id="${fb._id}" data-author="${escapeHtml(fb.name)}" title="Delete Submission">
            Delete
          </button>
        </td>
      `;

      feedbackTbody.appendChild(row);
    });

    // View Details Click Listeners
    feedbackTbody.querySelectorAll('.action-view').forEach(btn => {
      btn.addEventListener('click', () => {
        const index = btn.getAttribute('data-index');
        const fb = feedbacks[index];
        if (fb) openDetailModal(fb);
      });
    });

    // Delete Click Listeners
    feedbackTbody.querySelectorAll('.action-delete').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const author = btn.getAttribute('data-author');
        openDeleteModal(id, author);
      });
    });
  }

  // Detail Modal
  function openDetailModal(fb) {
    detailAuthor.textContent = fb.name;
    detailEmail.textContent = fb.email;
    detailDate.textContent = new Date(fb.createdAt).toLocaleString();
    detailId.textContent = fb._id;
    detailText.textContent = fb.feedback;

    const isUser = !!fb.userId;
    detailTypeBadge.textContent = isUser ? 'Registered User' : 'Guest Submission';
    detailTypeBadge.className = `badge ${isUser ? 'badge-verified-user' : 'badge-guest'}`;

    detailModal.showModal();
  }

  function closeDetails() {
    if (detailModal) detailModal.close();
  }

  if (closeDetailModal) closeDetailModal.addEventListener('click', closeDetails);
  if (closeDetailBtn) closeDetailBtn.addEventListener('click', closeDetails);

  // Delete Modal
  function openDeleteModal(id, author) {
    pendingDeleteId = id;
    deleteTargetInfo.innerHTML = `<strong>Submitter:</strong> ${author}<br><strong>ID:</strong> ${id}`;
    confirmDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = 'Delete Permanently';
    deleteConfirmModal.showModal();
  }

  function closeDelete() {
    pendingDeleteId = null;
    if (deleteConfirmModal) deleteConfirmModal.close();
  }

  if (cancelDeleteBtn) cancelDeleteBtn.addEventListener('click', closeDelete);
  if (cancelDeleteBtnIcon) cancelDeleteBtnIcon.addEventListener('click', closeDelete);

  // Confirm Delete Action
  confirmDeleteBtn.addEventListener('click', async () => {
    if (!pendingDeleteId) return;

    confirmDeleteBtn.disabled = true;
    confirmDeleteBtn.textContent = 'Deleting...';

    try {
      const response = await Auth.fetchWithAuth(`/api/feedback/admin/${pendingDeleteId}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (response.ok) {
        closeDelete();
        showAlert('Feedback submission deleted successfully.', 'success');
        loadFeedbacks();
      } else {
        showAlert(data.error || 'Failed to delete feedback submission.');
        confirmDeleteBtn.disabled = false;
        confirmDeleteBtn.textContent = 'Delete Permanently';
      }
    } catch (err) {
      console.error('Delete error:', err);
      showAlert('Network error while attempting to delete.');
      confirmDeleteBtn.disabled = false;
      confirmDeleteBtn.textContent = 'Delete Permanently';
    }
  });

  // Search Debouncing
  searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounceTimeout);
    searchDebounceTimeout = setTimeout(() => {
      loadFeedbacks();
    }, 300);
  });

  // Filter & Sort Events
  filterSelect.addEventListener('change', () => loadFeedbacks());
  sortSelect.addEventListener('change', () => loadFeedbacks());
  refreshBtn.addEventListener('click', () => loadFeedbacks());

  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', () => {
      searchInput.value = '';
      filterSelect.value = 'all';
      sortSelect.value = 'newest';
      loadFeedbacks();
    });
  }

  // Initial Load
  loadFeedbacks();
});
