const form = document.getElementById('signin-form');
const nidInput = document.getElementById('nid-input');
const totpInput = document.getElementById('totp-input');
const submitButton = document.getElementById('submit-button');

const errorMessage = document.getElementById('error-message');
const successMessage = document.getElementById('success-message');
const jwtTokenElement = document.getElementById('jwt-token');

const API_URL = 'http://localhost:3000/auth/token';

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const nid = nidInput.value.trim();
  const totpCode = totpInput.value.trim();

  if (!nid || !totpCode) {
    displayError("All fields are required.");
    return;
  }

  resetUI();
  submitButton.disabled = true;
  submitButton.textContent = 'Verifying...';
  
  let isRateLimited = false;

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nid, totpCode }),
    });

    const data = await response.json();

    if (!response.ok) {
      // Special handling for 429 Too Many Requests
      if (response.status === 429) {
        isRateLimited = true;
        displayError(`Sign-in failed: Error: ${data.error || 'Too many requests, please try again later.'}`);
        // Disable the form completely to prevent further attempts
        nidInput.disabled = true;
        totpInput.disabled = true;
        // The submit button is already disabled and will not be re-enabled.
      } else {
        // For other errors (401, 403, 400), display a generic message for security.
        displayError("Invalid NID or authenticator code.");
      }
    } else {
      displaySuccess(data.accessToken);
    }
  } catch (error) {
    console.error('Sign-in failed:', error);
    // This catch block handles network errors or JSON parsing errors.
    displayError("An unexpected error occurred. Please check your connection and try again.");
  } finally {
    // Only re-enable the button if the user is NOT rate-limited.
    if (!isRateLimited) {
      submitButton.disabled = false;
      submitButton.textContent = 'Sign In';
    }
  }
});

function displaySuccess(token) {
  jwtTokenElement.textContent = token;
  successMessage.style.display = 'block';
}

function displayError(message) {
  errorMessage.textContent = message;
  errorMessage.style.display = 'block';
}

function resetUI() {
  errorMessage.style.display = 'none';
  successMessage.style.display = 'none';
  jwtTokenElement.textContent = '';
}