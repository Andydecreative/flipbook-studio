# Flipbook Studio Engine

An initial branded API layer for Flipbook Studio's PDF reader, isolated on the `flipbook-studio-engine` branch.

## Status
This is an engine wrapper/prototype—not yet a standalone replacement for the upstream rendering core. It exposes a stable Flipbook Studio API while we validate the page renderer and flip interactions, then progressively replace upstream components with our own implementations.

## Setup (Vite or another ESM bundler)
Install dependencies in the host app:

```bash
npm install flipbookengine pdfjs-dist
```

Import the engine and CSS:

```js
import FlipbookStudioEngine from './engine/flipbook-studio-engine.js';
import 'flipbookengine/styles.css';
import pdfWorkerSrc from 'pdfjs-dist/build/pdf.worker.mjs?url';

const reader = new FlipbookStudioEngine('#reader', {
  pdfWorkerSrc,
  theme: 'dark',
  primaryColor: '#b8a6ff',
  whiteLabel: true,
  showThumbs: true,
  allowDownload: false,
});

reader.on('pageChange', ({ currentPage, totalPages }) => {
  console.log(currentPage + 1, '/', totalPages);
});

await reader.init('/sample.pdf');
```

## Initial API
- `init(pdfUrl, optionalPageAssets)`
- `on(event, listener)`
- `goToPage(index)`
- `getCurrentPage()`, `getTotalPages()`
- `getZoom()`, `setZoom(level)`
- `setSingleMode(isSingle)`, `toggleFullscreen()`
- `updateOptions(options)`, `setLocale(locale, messages)`
- `getPageUrl(index)`, `sharePage(index)`
- bookmark and note APIs
- `destroy()`

## Next build stages
1. Own branded toolbar and UI, remove upstream UI dependence.
2. Engine adapter lifecycle, PDF loading, and error states.
3. Page-turn UX tuning (desktop, touch, reduced motion, accessibility).
4. Reader controls: thumbnails, search, zoom, fullscreen, single/spread mode.
5. Reading persistence, bookmarks, notes, deep links.
6. Replace core dependency with licensed source integration when the commercial rights and terms are finalized.

## License checkpoint
The upstream core is currently a dependency. Before packaging, distributing, or deploying a proprietary SaaS build, confirm that the commercial license is in place and covers the intended usage. Preserve any required notices.
