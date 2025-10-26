const form = document.getElementById('feedbackForm');
const status = document.getElementById('status');

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = {
    name: form.name.value,
    email: form.email.value,
    feedback: form.feedback.value
  };

  try {
    const response = await fetch('/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    if (response.ok) {
      status.textContent = 'Feedback submitted successfully!';
      status.style.color = 'green';
      form.reset();
    } else {
      status.textContent = 'Error submitting feedback.';
      status.style.color = 'red';
    }
  } catch (error) {
    console.error(error);
    status.textContent = 'Error connecting to server.';
    status.style.color = 'red';
  }
});

