const form = document.getElementById('onboarding-form');
const nidInput = document.getElementById('nid-input');
const submitButton = document.getElementById('submit-button');
const loadingMessage = document.getElementById('loading-message');
const errorMessage = document.getElementById('error-message');
const resultSection = document.getElementById('result-section');
const qrImage = document.getElementById('qr-image');
const secretKeyElement = document.getElementById('secret-key');
const API_URL = 'http://localhost:3000/admin/users';

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const nid = nidInput.value.trim();
  if (!nid) {
    displayError("National ID cannot be empty.");
    return;
  }

  resetUI();

  submitButton.disabled = true;
  loadingMessage.style.display = 'block';
  
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nid: nid }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `HTTP error! Status: ${response.status}`);
    }
    displaySuccess(data);
  } catch (error) {
    console.error('Onboarding failed:', error);
    displayError(error.message);
  } finally {
    loadingMessage.style.display = 'none';
    submitButton.disabled = false;
  }
});

function displaySuccess(data) {
  qrImage.src = data.totpQrCodeDataUrl;
  resultSection.style.display = 'block';
}

function displayError(message) {
  errorMessage.textContent = message;
  errorMessage.style.display = 'block';
}

function resetUI() {
  errorMessage.style.display = 'none';
  resultSection.style.display = 'none';
  loadingMessage.style.display = 'none';
}