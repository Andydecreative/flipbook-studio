import { openEngineReader, closeEngineReader } from './engine/reader-integration.js';

const API_BASE = 'https://flipbook-studio-api.studio-andydecreative.workers.dev';
const params = new URLSearchParams(window.location.search);
const publicationId = params.get('id');

const overlay = document.getElementById('reader-overlay');
const titleNode = document.getElementById('reader-title');
const messageNode = document.getElementById('reader-message');
const errorPanel = document.getElementById('embed-error');
const errorTitle = document.getElementById('error-title');
const errorMessage = document.getElementById('error-message');

function showError(title, message) {
  closeEngineReader();
  overlay.hidden = true;
  overlay.classList.add('hidden');
  errorTitle.textContent = title;
  errorMessage.textContent = message;
  errorPanel.hidden = false;
}

async function loadFlipbook() {
  if (!publicationId || !/^[0-9a-f-]{36}$/i.test(publicationId)) {
    showError('Invalid flipbook link', 'The embed link is missing a valid publication ID.');
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE}/api/publications/${encodeURIComponent(publicationId)}/pdf`
    );

    if (!response.ok) {
      let message = 'This flipbook could not be loaded.';
      try {
        const payload = await response.json();
        if (payload.error) message = payload.error;
      } catch {}
      showError(response.status === 410 ? 'Hosting period ended' : 'Flipbook unavailable', message);
      return;
    }

    const pdfBlob = await response.blob();
    if (!pdfBlob.size) {
      showError('Empty PDF', 'The hosted PDF appears to be empty.');
      return;
    }

    const filename = response.headers.get('Content-Disposition')
      ?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    const safeName = filename ? decodeURIComponent(filename) : 'flipbook.pdf';
    const pdfFile = new File([pdfBlob], safeName, { type: 'application/pdf' });

    titleNode.textContent = safeName.replace(/\.pdf$/i, '');
    messageNode.textContent = 'Preparing your flipbook…';
    await openEngineReader(pdfFile);
    messageNode.textContent = '';
    startControlAutoHide();
  } catch (error) {
    console.error('Embedded flipbook error:', error);
    showError('Unable to load flipbook', 'Please check your connection and try again.');
  }
}

let hideTimer = null;
function revealControls() {
  overlay.classList.remove('controls-hidden');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => overlay.classList.add('controls-hidden'), 2600);
}
function startControlAutoHide() {
  ['pointermove', 'pointerdown', 'touchstart', 'keydown'].forEach(type => {
    overlay.addEventListener(type, revealControls, { passive: type !== 'keydown' });
  });
  overlay.addEventListener('focusin', () => {
    clearTimeout(hideTimer);
    overlay.classList.remove('controls-hidden');
  });
  revealControls();
}

window.addEventListener('beforeunload', () => {
  clearTimeout(hideTimer);
  closeEngineReader();
});

loadFlipbook();
