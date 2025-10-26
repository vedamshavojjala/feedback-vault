async function loadFeedbacks() {
  try {
    const response = await fetch('/feedbacks');
    const feedbacks = await response.json();

    const tbody = document.querySelector('#feedbackTable tbody');
    tbody.innerHTML = '';

    feedbacks.forEach(fb => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${fb.name}</td>
        <td>${fb.email}</td>
        <td>${fb.feedback}</td>
        <td>${new Date(fb.createdAt).toLocaleString()}</td>
      `;
      tbody.appendChild(row);
    });

  } catch (err) {
    console.error('Error loading feedbacks:', err);
  }
}

loadFeedbacks();
