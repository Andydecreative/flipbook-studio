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

    const sharedTitle = response.headers.get('X-Flipbook-Title');
    if (sharedTitle) titleNode.textContent = sharedTitle;

    const pdfBlob = await response.blob();
    if (!pdfBlob.size) {
      showError('Empty PDF', 'The hosted PDF appears to be empty.');
      return;
    }

    const filename = response.headers.get('Content-Disposition')
      ?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    const safeName = filename ? decodeURIComponent(filename) : 'flipbook.pdf';
    const pdfFile = new File([pdfBlob], safeName, { type: 'application/pdf' });

    if (!sharedTitle) titleNode.textContent = safeName.replace(/\.pdf$/i, '');
    messageNode.textContent = 'Preparing your flipbook…';
    await openEngineReader(pdfFile);
    addEmbedShareControl();
    messageNode.textContent = '';
    startControlAutoHide();
  } catch (error) {
    console.error('Embedded flipbook error:', error);
    showError('Unable to load flipbook', 'Please check your connection and try again.');
  }
}

function addEmbedShareControl() {
  const toolbar = document.querySelector('#engine-reader .bk-toolbar');
  if (!toolbar || toolbar.querySelector('.studio-share-control')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'bk-btn studio-share-control';
  button.setAttribute('aria-label', 'Share flipbook');
  button.title = 'Share flipbook';
  button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"/></svg>';
  button.addEventListener('click', async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: titleNode.textContent || 'Flipbook', url: shareUrl });
      else { await navigator.clipboard.writeText(shareUrl); messageNode.textContent = 'Flipbook link copied'; setTimeout(() => { messageNode.textContent = ''; }, 2200); }
    } catch (error) {
      if (error?.name !== 'AbortError') { try { await navigator.clipboard.writeText(shareUrl); messageNode.textContent = 'Flipbook link copied'; setTimeout(() => { messageNode.textContent = ''; }, 2200); } catch {} }
    }
  });
  toolbar.appendChild(button);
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
