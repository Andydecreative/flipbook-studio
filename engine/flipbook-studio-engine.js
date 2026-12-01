/**
 * Flipbook Studio Reader Engine
 * Branded adapter layer over the licensed FlipbookEngine core.
 *
 * Keep upstream attribution/license notices in the dependency and package distribution.
 * Replace the upstream dependency only after licensing and architecture review.
 */
import { FlipbookEngine as CoreFlipbookEngine } from 'flipbookengine';

const DEFAULTS = Object.freeze({
  allowDownload: false,
  showThumbs: true,
  showArrows: true,
  whiteLabel: true,
  primaryColor: '#b8a6ff',
  theme: 'dark',
  locale: 'en',
  pdfRenderCacheSize: 24,
  pdfRenderConcurrency: 3,
  pdfPageMode: 'auto',
  flippingTime: 850,
  maxShadowOpacity: 0.45,
});

export class FlipbookStudioEngine {
  constructor(target, options = {}) {
    if (!target) throw new TypeError('Flipbook Studio Engine requires a viewer target.');
    this.target = target;
    this.options = { ...DEFAULTS, ...options };
    this.core = null;
    this.destroyed = false;
    this.listeners = new Map();
    this.unsubscribers = [];
  }

  on(eventName, listener) {
    if (typeof listener !== 'function') throw new TypeError('Listener must be a function.');
    const set = this.listeners.get(eventName) || new Set();
    set.add(listener);
    this.listeners.set(eventName, set);
    return () => set.delete(listener);
  }

  emit(eventName, payload) {
    for (const listener of this.listeners.get(eventName) || []) {
      try { listener(payload); } catch (error) { console.error('[Flipbook Studio Engine] Listener error', error); }
    }
  }

  async init(pdfUrl, pageAssets) {
    if (this.destroyed) throw new Error('This engine instance has been destroyed.');
    if (!pdfUrl) throw new TypeError('A PDF URL is required to initialize the reader.');
    this.destroyCore();

    const config = { ...this.options };
    delete config.onReady;
    delete config.onError;
    delete config.containerClass;

    this.core = new CoreFlipbookEngine(this.target, config);
    const events = ['init', 'progress', 'pageChange', 'zoomChange', 'singlePageModeChange',
      'thumbsToggle', 'tocToggle', 'orientationChange', 'deepLinkChange', 'bookmarkChange',
      'noteChange', 'searchChange', 'hotspotActivate', 'annotationActivate', 'error', 'destroy'];

    for (const name of events) {
      const off = this.core.on?.(name, payload => this.emit(name, payload));
      if (typeof off === 'function') this.unsubscribers.push(off);
    }

    try {
      await this.core.init(pdfUrl, pageAssets);
      this.emit('ready', { pageCount: this.core.getTotalPages?.() ?? 0 });
      return this;
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  goToPage(index) { this.assertReady(); return this.core.goToPage(index); }
  getCurrentPage() { this.assertReady(); return this.core.getCurrentPage(); }
  getTotalPages() { this.assertReady(); return this.core.getTotalPages(); }
  getZoom() { this.assertReady(); return this.core.getZoom(); }
  setZoom(level) { this.assertReady(); return this.core.setZoom(level); }
  setSingleMode(single) { this.assertReady(); return this.core.setSingleMode(single); }
  toggleFullscreen() { this.assertReady(); return this.core.toggleFullscreen(); }
  updateOptions(options) { this.assertReady(); Object.assign(this.options, options); return this.core.updateOptions(options); }
  setLocale(locale, messages) { this.assertReady(); return this.core.setLocale(locale, messages); }
  getPageUrl(index) { this.assertReady(); return this.core.getPageUrl(index); }
  sharePage(index) { this.assertReady(); return this.core.sharePage(index); }
  getBookmarkedPages() { this.assertReady(); return this.core.getBookmarkedPages(); }
  isBookmarked(index) { this.assertReady(); return this.core.isBookmarked(index); }
  setBookmark(index, enabled) { this.assertReady(); return this.core.setBookmark(index, enabled); }
  toggleBookmark(index) { this.assertReady(); return this.core.toggleBookmark(index); }
  getNotes() { this.assertReady(); return this.core.getNotes(); }
  getNote(index) { this.assertReady(); return this.core.getNote(index); }
  setNote(index, note) { this.assertReady(); return this.core.setNote(index, note); }
  clearNote(index) { this.assertReady(); return this.core.clearNote(index); }

  assertReady() {
    if (!this.core || this.destroyed) throw new Error('Initialize the reader before calling this method.');
  }

  destroyCore() {
    for (const off of this.unsubscribers.splice(0)) {
      try { off(); } catch {}
    }
    if (this.core) {
      try { this.core.destroy(true); } catch (error) { console.warn('[Flipbook Studio Engine] Cleanup issue', error); }
      this.core = null;
    }
  }

  destroy() {
    this.destroyCore();
    this.destroyed = true;
    this.listeners.clear();
  }
}

export default FlipbookStudioEngine;
